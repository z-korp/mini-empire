// Serveur statique local : node serve.mjs [port]
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'

const files = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/game.js': ['game.js', 'text/javascript; charset=utf-8'],
  '/mini.wasm': ['mini.wasm', 'application/wasm'],
}
const port = Number(process.argv[2] ?? 8080)
createServer(async (req, res) => {
  const file = files[new URL(req.url, 'http://localhost').pathname]
  if (!file) return res.writeHead(404).end()
  const body = await readFile(new URL(`web/${file[0]}`, import.meta.url))
  res.writeHead(200, { 'content-type': file[1], 'cache-control': 'no-store' }).end(body)
}).listen(port, '127.0.0.1', () => console.log(`Mini Empire : http://localhost:${port}`))
