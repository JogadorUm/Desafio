import { parseM3U, xtreamUrl } from './parser.js';

const $ = (id) => document.getElementById(id);
const PAGE = 100;
const state = { lists: [], current: null, shown: PAGE, hls: null, playing: null };

// Armazenamento: listas no IndexedDB (podem ser grandes), favoritos no localStorage.
const db = new Promise((ok, fail) => {
  const req = indexedDB.open('arara-play', 1);
  req.onupgradeneeded = () => req.result.createObjectStore('lists', { keyPath: 'id' });
  req.onsuccess = () => ok(req.result);
  req.onerror = () => fail(req.error);
});
async function store(mode, run) {
  const conn = await db;
  return new Promise((ok, fail) => {
    const tx = conn.transaction('lists', mode);
    const req = run(tx.objectStore('lists'));
    tx.oncomplete = () => ok(req.result);
    tx.onerror = tx.onabort = () => fail(tx.error);
  });
}
const load = (k) => { try { return JSON.parse(localStorage.getItem(k)) || []; } catch { return []; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sem espaço */ } };
let favorites = load('favorites');
let recent = load('recent');
const isFav = (item) => favorites.some((f) => f.url === item.url);

function visibleItems() {
  const group = $('group').value;
  const term = $('search').value.trim().toLocaleLowerCase('pt-BR');
  let items = group === ':fav' ? favorites : group === ':recent' ? recent : (state.current?.items || []);
  if (group && !group.startsWith(':')) items = items.filter((i) => i.group === group);
  if (term) items = items.filter((i) => i.name.toLocaleLowerCase('pt-BR').includes(term));
  return items;
}

function renderItems() {
  const items = visibleItems();
  $('items').replaceChildren(...items.slice(0, state.shown).map((item) => {
    const li = document.createElement('li');
    const play = document.createElement('button');
    play.className = 'play';
    if (item.logo) {
      const img = document.createElement('img');
      img.src = item.logo; img.alt = ''; img.loading = 'lazy'; img.referrerPolicy = 'no-referrer';
      img.onerror = () => img.remove();
      play.append(img);
    }
    const name = document.createElement('span');
    name.textContent = item.name;
    play.append(name);
    play.onclick = () => playItem(item);

    const fav = document.createElement('button');
    fav.className = 'fav';
    fav.textContent = '★';
    fav.setAttribute('aria-label', 'Favorito');
    fav.setAttribute('aria-pressed', isFav(item));
    fav.onclick = () => {
      favorites = isFav(item) ? favorites.filter((f) => f.url !== item.url) : [item, ...favorites];
      save('favorites', favorites);
      renderItems();
    };
    li.append(play, fav);
    return li;
  }));
  $('more').hidden = items.length <= state.shown;
}

function renderGroups() {
  const groups = [...new Set((state.current?.items || []).map((i) => i.group))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  $('group').replaceChildren(
    new Option('Todas as categorias', ''), new Option('★ Favoritos', ':fav'), new Option('Recentes', ':recent'),
    ...groups.map((g) => new Option(g, g)),
  );
}

function selectList(id) {
  state.current = state.lists.find((l) => l.id === id) || state.lists[0] || null;
  $('playlist').replaceChildren(...state.lists.map((l) => new Option(l.name, l.id)));
  if (state.current) $('playlist').value = state.current.id;
  state.shown = PAGE;
  renderGroups();
  renderItems();
}

// Posição salva só para vídeos com duração (filmes e episódios).
function savePosition() {
  const v = $('video');
  if (!state.playing || !Number.isFinite(v.duration) || v.currentTime < 10) return;
  const entry = recent.find((r) => r.url === state.playing.url);
  if (entry) { entry.position = v.currentTime < v.duration - 30 ? v.currentTime : 0; save('recent', recent); }
}

function playItem(item) {
  const video = $('video');
  savePosition();
  state.hls?.destroy();
  state.hls = null;
  state.playing = item;
  const old = recent.find((r) => r.url === item.url);
  const entry = { ...item, position: old?.position || 0 };
  recent = [entry, ...recent.filter((r) => r.url !== item.url)].slice(0, 30);
  save('recent', recent);

  $('now').textContent = item.name;
  $('status').textContent = location.protocol === 'https:' && item.url.startsWith('http:')
    ? 'Este link é http e o navegador pode bloquear em uma página https.' : '';
  video.onloadedmetadata = () => {
    if (entry.position && Number.isFinite(video.duration)) video.currentTime = entry.position;
  };
  const isHls = /\.m3u8($|\?)/i.test(item.url);
  if (isHls && window.Hls?.isSupported()) {
    state.hls = new window.Hls();
    state.hls.on(window.Hls.Events.ERROR, (_, data) => {
      if (data.fatal) $('status').textContent = 'Não foi possível reproduzir este canal (fora do ar ou bloqueado pelo servidor).';
    });
    state.hls.loadSource(item.url);
    state.hls.attachMedia(video);
  } else {
    video.src = item.url;
  }
  video.play().catch(() => {});
  if (window.matchMedia('(max-width:760px)').matches) $('stage').scrollIntoView();
}

async function addList(event) {
  event.preventDefault();
  const error = $('add-error');
  error.textContent = 'Carregando...';
  try {
    const file = $('f-file').files[0];
    const server = $('f-server').value.trim();
    let text, source = '';
    if (file) {
      text = await file.text();
    } else {
      source = server ? xtreamUrl(server, $('f-user').value, $('f-pass').value) : $('f-url').value.trim();
      if (!source) throw new Error('Informe um link, um arquivo ou uma conta Xtream.');
      const res = await fetch(source).catch(() => {
        throw new Error('O navegador não conseguiu baixar (CORS ou http). Baixe o .m3u e envie como arquivo.');
      });
      if (!res.ok) throw new Error(`O servidor respondeu ${res.status}.`);
      text = await res.text();
    }
    const items = parseM3U(text);
    if (!items.length) throw new Error('Nenhum canal encontrado nesse conteúdo.');
    const list = { id: String(Date.now()), name: $('f-name').value.trim() || file?.name || 'Minha lista', items };
    await store('readwrite', (s) => s.put(list));
    state.lists.push(list);
    selectList(list.id);
    $('add-form').reset();
    error.textContent = '';
    $('add').close();
  } catch (err) {
    error.textContent = err.message;
  }
}

$('open-add').onclick = () => $('add').showModal();
$('cancel').onclick = () => $('add').close();
$('add-form').onsubmit = addList;
$('playlist').onchange = (e) => selectList(e.target.value);
$('group').onchange = $('search').oninput = () => { state.shown = PAGE; renderItems(); };
$('more').onclick = () => { state.shown += PAGE; renderItems(); };
$('remove').onclick = async () => {
  if (!state.current || !confirm(`Apagar a lista "${state.current.name}"?`)) return;
  await store('readwrite', (s) => s.delete(state.current.id));
  state.lists = state.lists.filter((l) => l !== state.current);
  selectList();
};
$('video').onpause = savePosition;
addEventListener('pagehide', savePosition);
// Setas do controle remoto/teclado percorrem a lista.
$('items').onkeydown = (e) => {
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
  const li = document.activeElement.closest('li');
  const next = e.key === 'ArrowDown' ? li?.nextElementSibling : li?.previousElementSibling;
  if (next) { e.preventDefault(); next.querySelector('.play').focus(); }
};

state.lists = await store('readonly', (s) => s.getAll()).catch(() => []);
selectList();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
