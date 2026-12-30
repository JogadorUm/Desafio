// Leitura de listas M3U e montagem de URL Xtream.
export function parseM3U(text) {
  const items = [];
  let meta = null;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith('#EXTINF')) {
      const attrs = {};
      const rest = line.replace(/([\w-]+)="([^"]*)"/g, (_, k, v) => { attrs[k.toLowerCase()] = v; return ''; });
      const comma = rest.indexOf(',');
      meta = {
        name: (comma >= 0 ? rest.slice(comma + 1).trim() : '') || attrs['tvg-name'] || 'Sem nome',
        group: attrs['group-title'] || 'Outros',
        logo: attrs['tvg-logo'] || '',
      };
    } else if (line.startsWith('#EXTGRP:')) {
      if (meta) meta.group = line.slice(8).trim() || meta.group;
    } else if (!line.startsWith('#')) {
      if (/^https?:\/\//i.test(line)) {
        items.push({ ...(meta || { name: line.split('/').pop(), group: 'Outros', logo: '' }), url: line });
      }
      meta = null;
    }
  }
  return items;
}

export function xtreamUrl(server, user, pass) {
  let base = server.trim().replace(/\/+$/, '');
  if (!/^https?:\/\//i.test(base)) base = 'http://' + base;
  const q = new URLSearchParams({ username: user.trim(), password: pass, type: 'm3u_plus', output: 'm3u8' });
  return `${base}/get.php?${q}`;
}
