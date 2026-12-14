import { readFile } from 'node:fs/promises'
import { parseEnv } from 'node:util'
import { getSql, readInsights } from '../api/_db.ts'

async function loadEnv() {
  try {
    const vars = parseEnv(await readFile('.env.local', 'utf8'))
    for (const [key, value] of Object.entries(vars)) process.env[key] ??= value
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
}

async function report() {
  await loadEnv()
  const args = process.argv.slice(2)
  let data
  if (args.length) {
    if (args.length !== 2 || args[0] !== '--url') throw new Error('Usage: npm run insights -- [--url <prod-url>]')
    if (!process.env.ADMIN_SECRET) throw new Error('ADMIN_SECRET is required for --url')
    const url = new URL('/api/insights', args[1])
    if (url.protocol !== 'https:' && !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) {
      throw new Error('Use HTTPS for remote insights')
    }
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${process.env.ADMIN_SECRET}` }, redirect: 'error',
    })
    if (!response.ok) throw new Error(`Insights request failed (HTTP ${response.status})`)
    data = await response.json()
  } else {
    const sql = getSql()
    if (!sql) throw new Error('DATABASE_URL is required')
    data = await readInsights(sql)
  }
  const { summary, recentUniqueVisitors, consoleMessages } = data
  console.log(`Unique visitors (excluding owners and refreshes): ${summary.uniqueVisitorsExclOwner}`)
  console.log(`Total visits (excluding owners): ${summary.totalVisitsExclOwner}`)
  console.log(`Total visits (site counter): ${summary.totalVisitsAll}`)
  const countries = new Map()
  for (const { country, visits } of data.locations ?? []) countries.set(country || 'Unknown', (countries.get(country || 'Unknown') ?? 0) + visits)
  const top = [...countries].sort((a,b) => b[1]-a[1]).slice(0,3).map(([name,n]) => `${name} (${n})`).join(', ')
  console.log(`Avg duration ${Math.round(summary.avgDurationMs / 1000)}s | Avg scroll ${summary.avgScrollPct}% | Top countries ${top || '—'}`)
  console.log('\nRecent unique visitors')
  console.table(recentUniqueVisitors.map(({ ip, country, city, hits, last_seen }) => ({ ip, country, city, hits, last_seen })))
  console.log('\nRecorded console.log messages')
  for (const row of consoleMessages) {
    console.log(`${new Date(row.created_at).toISOString()}  ${JSON.stringify(row.ip)}  ${row.is_owner ? 'owner' : 'visitor'}  ${JSON.stringify(row.message)}`)
  }
  if (!consoleMessages.length) console.log('(none)')
}

report().catch(error => {
  console.error(error.message)
  process.exitCode = 1
})
