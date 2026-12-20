import {DatabaseSync} from 'node:sqlite'
import {randomBytes, scryptSync, timingSafeEqual} from 'node:crypto'
import {dirname, join} from 'node:path'
import {fileURLToPath} from 'node:url'

const root = dirname(fileURLToPath(import.meta.url))
const db = new DatabaseSync(join(root, 'users.db'))
const cookieName = 'bullseye_session'
const sessionMs = 30 * 24 * 60 * 60 * 1000

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  salt TEXT NOT NULL,
  hash TEXT NOT NULL,
  authorized INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
`)

function hashPassword(password, salt = randomBytes(16).toString('hex')) {
  return {salt, hash: scryptSync(password, salt, 32).toString('hex')}
}

function sameHash(left, right) {
  const a = Buffer.from(left, 'hex'), b = Buffer.from(right, 'hex')
  return a.length === b.length && timingSafeEqual(a, b)
}

function readCookie(header, name) {
  for (const part of String(header || '').split(';')) {
    const [key, ...rest] = part.trim().split('=')
    if (key === name) return decodeURIComponent(rest.join('='))
  }
  return ''
}

function cookie(token, maxAge, secure = false) {
  return `${cookieName}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? '; Secure' : ''}`
}

export function requestIsHttps(req) {
  const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase()
  return proto === 'https' || Boolean(req.socket?.encrypted)
}

export function upsertUser(email, password) {
  const clean = String(email || '').trim().toLowerCase()
  if (!clean || !password) throw Error('Email and password are required')
  const {salt, hash} = hashPassword(password)
  db.prepare(`
    INSERT INTO users (email, salt, hash, authorized, created_at)
    VALUES (?, ?, ?, 1, ?)
    ON CONFLICT(email) DO UPDATE SET salt=excluded.salt, hash=excluded.hash, authorized=1
  `).run(clean, salt, hash, new Date().toISOString())
  return clean
}

export function userCount() {
  return db.prepare('SELECT COUNT(*) AS n FROM users').get().n
}

export function currentUser(req) {
  const token = readCookie(req.headers.cookie, cookieName)
  if (!token) return null
  const row = db.prepare(`
    SELECT users.id, users.email, users.authorized, sessions.expires_at
    FROM sessions JOIN users ON users.id = sessions.user_id
    WHERE sessions.token = ?
  `).get(token)
  if (!row || row.expires_at < Date.now() || !row.authorized) {
    if (token) db.prepare('DELETE FROM sessions WHERE token = ?').run(token)
    return null
  }
  return {id: row.id, email: row.email}
}

export function login(email, password, secure = false) {
  const clean = String(email || '').trim().toLowerCase()
  const user = db.prepare('SELECT id, email, salt, hash, authorized FROM users WHERE email = ?').get(clean)
  if (!user || !user.authorized) return null
  const check = hashPassword(password, user.salt)
  if (!sameHash(check.hash, user.hash)) return null
  const token = randomBytes(32).toString('hex')
  db.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)').run(token, user.id, Date.now() + sessionMs)
  return {email: user.email, cookie: cookie(token, Math.floor(sessionMs / 1000), secure)}
}

export function logout(req, secure = false) {
  const token = readCookie(req.headers.cookie, cookieName)
  if (token) db.prepare('DELETE FROM sessions WHERE token = ?').run(token)
  return cookie('', 0, secure)
}

export function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    req.on('data', chunk => chunks.push(chunk))
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}
