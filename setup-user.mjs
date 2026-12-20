import {upsertUser, userCount} from './auth.mjs'

const email = process.env.OWNER_EMAIL
const password = process.env.OWNER_PASSWORD
if (!email || !password) {
  console.error('Set OWNER_EMAIL and OWNER_PASSWORD before creating the authorized user.')
  process.exit(1)
}
const saved = upsertUser(email, password)
console.log('Authorized user saved:', saved)
console.log('User count:', userCount())
