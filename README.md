# Arara Play

Player IPTV web, original, para as **suas** listas M3U ou conta Xtream. Não vem com nenhum canal, filme ou série.

## Recursos
- Lista por link, arquivo ou Xtream
- Categorias, busca, favoritos e recentes
- Retoma filmes de onde parou
- HLS (hls.js), instalável como app (PWA), navegação por setas

## Rodar
    python3 -m http.server 8000
Abra http://localhost:8000.

Para publicar: Settings > Pages > Deploy from a branch > `main` / root.

## Limitações
- Navegadores bloqueiam streams `http` em páginas `https` e alguns servidores bloqueiam por CORS.
- Formatos como `.mkv`, `.avi` ou `.ts` puro podem não tocar.
- Lista, endereço e favoritos ficam só neste navegador.
- Sem guia de programação (EPG) por enquanto.

## Testes
    npm test

Inclui [hls.js](https://github.com/video-dev/hls.js) (Apache-2.0, `vendor/hls.LICENSE`).
