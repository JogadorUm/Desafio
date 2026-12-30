import test from 'node:test';
import assert from 'node:assert/strict';
import { parseM3U, xtreamUrl } from '../parser.js';

test('lê nome, grupo e logo', () => {
  const [c] = parseM3U('#EXTM3U\r\n#EXTINF:-1 tvg-logo="http://x/l.png" group-title="Notícias, 24h",Canal A\r\nhttp://x/a.m3u8\r\n');
  assert.deepEqual(c, { name: 'Canal A', group: 'Notícias, 24h', logo: 'http://x/l.png', url: 'http://x/a.m3u8' });
});
test('ignora esquemas que não são http', () => {
  assert.equal(parseM3U('#EXTINF:-1,X\njavascript:alert(1)').length, 0);
});
test('monta URL Xtream', () => {
  assert.equal(xtreamUrl('host:80/', 'u', 'p&1'), 'http://host:80/get.php?username=u&password=p%261&type=m3u_plus&output=m3u8');
});
