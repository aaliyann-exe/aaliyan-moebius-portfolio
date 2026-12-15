import { getSql, json, type Sql } from './_db.js'
import { hasSession } from './_auth.js'

const USER = 'aaliyann-exe'
const MAX_STATUS = 140

let table: Promise<unknown> | undefined
function ensureTable(sql: Sql) {
  table ??= sql`CREATE TABLE IF NOT EXISTS site_now (
    id SMALLINT PRIMARY KEY, status TEXT NOT NULL DEFAULT '', updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`.catch(error => { table = undefined; throw error })
  return table
}

async function github(path: string) {
  const token = process.env.GITHUB_TOKEN
  const res = await fetch('https://api.github.com' + path, {
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'portfolio-now', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    signal: AbortSignal.timeout(3000),
  })
  if (!res.ok) throw new Error('github ' + res.status)
  return res.json()
}

async function latestPush() {
  try {
    const events = await github(`/users/${USER}/events/public?per_page=30`) as any[]
    const push = events.find(e => e.type === 'PushEvent')
    if (!push) return null
    const repo = String(push.repo.name)
    let message = ''
    try {
      // the events feed carries only the head SHA, so the message needs a second call
      const commit = await github(`/repos/${repo}/commits/${encodeURIComponent(push.payload.head)}`) as any
      message = String(commit.commit.message).split('\n')[0].slice(0, 120)
    } catch { /* repo and time are still useful */ }
    return { repo: repo.split('/').pop()!, url: 'https://github.com/' + repo, message, pushedAt: String(push.created_at) }
  } catch { return null }
}

async function readStatus() {
  const sql = getSql()
  if (!sql) return null
  try {
    await ensureTable(sql)
    const [row] = await sql`SELECT status, updated_at FROM site_now WHERE id = 1`
    return row ? { text: String(row.status), updatedAt: row.updated_at as string } : null
  } catch { return null }
}

export async function GET() {
  const [push, status] = await Promise.all([latestPush(), readStatus()])
  return json({ push, status }, 200, push ? 's-maxage=300, stale-while-revalidate=600' : 's-maxage=60')
}

export async function POST(request: Request) {
  // hasSession also rejects cross-origin POSTs
  try { if (!hasSession(request)) return json({ error: 'verification_failed' }, 401) }
  catch { return json({ error: 'origin_mismatch' }, 403) }
  let body: { status?: unknown } | null = null
  try { body = JSON.parse(await request.text()) } catch { body = null }
  if (typeof body?.status !== 'string') return json({ error: 'invalid_request' }, 400)
  const status = body.status.replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, MAX_STATUS)
  const sql = getSql()
  if (!sql) return json({ error: 'database_unconfigured' }, 503)
  try {
    await ensureTable(sql)
    await sql`INSERT INTO site_now (id, status) VALUES (1, ${status})
      ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, updated_at = NOW()`
    return json({ status })
  } catch { return json({ error: 'database_unavailable' }, 503) }
}
