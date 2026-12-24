// Local static server: node serve.mjs [port]
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'

const files = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/game.js': ['game.js', 'text/javascript; charset=utf-8'],
  '/mini.wasm': ['mini.wasm', 'application/wasm'],
  '/gameplay.mp4': ['gameplay.mp4', 'video/mp4'],
  '/preview.png': ['preview.png', 'image/png'],
}
const port = Number(process.argv[2] ?? 8080)
createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost')
  // Usage counters only exist online: here they are accepted and ignored.
  if (pathname.startsWith('/api/count/')) return res.writeHead(204).end()
  const file = files[pathname]
  if (!file) return res.writeHead(404).end()
  const body = await readFile(new URL(`web/${file[0]}`, import.meta.url))
  res.writeHead(200, { 'content-type': file[1], 'cache-control': 'no-store' }).end(body)
}).listen(port, '127.0.0.1', () => console.log(`Mini Empire: http://localhost:${port}`))
