import http from 'node:http'
import {readFileSync} from 'node:fs'
import {dirname, join} from 'node:path'
import {fileURLToPath} from 'node:url'
import worker from './dist/server/index.js'
import {currentUser, login, logout, readBody, requestIsHttps} from './auth.mjs'

const root = dirname(fileURLToPath(import.meta.url))
const loginPage = readFileSync(join(root, 'login.html'))
const open = new Set(['/health', '/login', '/logo.png'])

function send(res, status, headers, body) {
  res.writeHead(status, headers)
  res.end(body)
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost')
  if (url.pathname === '/health') return send(res, 200, {'Content-Type': 'application/json'}, '{"ok":true}')
  if (url.pathname === '/login' && req.method === 'GET') {
    return send(res, 200, {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store'}, loginPage)
  }
  if (url.pathname === '/login' && req.method === 'POST') {
    const body = new URLSearchParams(await readBody(req))
    const session = login(body.get('email'), body.get('password'), requestIsHttps(req))
    if (!session) return send(res, 303, {Location: '/login?error=1'}, '')
    return send(res, 303, {Location: '/', 'Set-Cookie': session.cookie}, '')
  }
  if (url.pathname === '/logout' && req.method === 'POST') {
    return send(res, 303, {Location: '/login', 'Set-Cookie': logout(req, requestIsHttps(req))}, '')
  }
  if (!open.has(url.pathname) && !currentUser(req)) {
    if (url.pathname.startsWith('/api/')) return send(res, 401, {'Content-Type': 'application/json'}, '{"error":"Sign in required."}')
    return send(res, 303, {Location: '/login'}, '')
  }
  const r = await worker.fetch(new Request('http://localhost' + req.url))
  send(res, r.status, Object.fromEntries(r.headers), Buffer.from(await r.arrayBuffer()))
}).listen(8362, '127.0.0.1', () => console.log('http://127.0.0.1:8362/'))
