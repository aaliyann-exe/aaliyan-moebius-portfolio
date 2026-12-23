import { json } from './_db.js'
import { GITHUB_SNAPSHOT, deriveStats, type GithubData, type GithubDay, type GithubPush, type GithubRepo } from '../src/data/githubSnapshot.js'

declare const process: { env: Record<string, string | undefined> }

const USER = 'aaliyann-exe'
const CACHE = 'public, s-maxage=1800, stale-while-revalidate=3600'
const LEVELS: Record<string, GithubDay['level']> = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 }

async function rest(path: string) {
  const token = process.env.GITHUB_TOKEN
  const res = await fetch('https://api.github.com' + path, {
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'portfolio-github', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    signal: AbortSignal.timeout(4000),
  })
  if (!res.ok) throw new Error('github ' + res.status)
  return res.json()
}

const QUERY = `query($login: String!) { user(login: $login) {
  contributionsCollection {
    totalCommitContributions totalPullRequestContributions totalIssueContributions restrictedContributionsCount
    contributionCalendar { totalContributions weeks { contributionDays { date contributionCount contributionLevel } } }
  }
  repositories(first: 20, ownerAffiliations: OWNER, privacy: PUBLIC, orderBy: {field: PUSHED_AT, direction: DESC}) {
    totalCount
    nodes { name description url stargazerCount pushedAt primaryLanguage { name }
      languages(first: 6, orderBy: {field: SIZE, direction: DESC}) { edges { size node { name color } } } }
  }
} }`

async function graphql(): Promise<Partial<GithubData>> {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + process.env.GITHUB_TOKEN, 'Content-Type': 'application/json', 'User-Agent': 'portfolio-github' },
    body: JSON.stringify({ query: QUERY, variables: { login: USER } }),
    signal: AbortSignal.timeout(5000),
  })
  if (!res.ok) throw new Error('graphql ' + res.status)
  const body = await res.json() as any
  const user = body?.data?.user
  if (!user) throw new Error('graphql empty')
  const cc = user.contributionsCollection
  const weeks: GithubDay[][] = cc.contributionCalendar.weeks.map((w: any) =>
    w.contributionDays.map((d: any) => ({ date: d.date, count: d.contributionCount, level: LEVELS[d.contributionLevel] ?? 0 })))
  const topRepos: GithubRepo[] = user.repositories.nodes.map((r: any) => ({
    name: r.name, description: r.description ?? '', url: r.url, stars: r.stargazerCount, pushedAt: r.pushedAt,
    language: r.primaryLanguage?.name ?? '',
    languages: r.languages.edges.map((e: any) => ({ name: e.node.name, color: e.node.color ?? '#9A989E', size: e.size })),
  }))
  return {
    weeks, ...deriveStats(weeks),
    totalContributions: cc.contributionCalendar.totalContributions,
    commits: cc.totalCommitContributions, pullRequests: cc.totalPullRequestContributions, issues: cc.totalIssueContributions,
    privateContributions: cc.restrictedContributionsCount, repoCount: user.repositories.totalCount, topRepos, source: 'graphql',
  }
}

/** Public REST path: refreshes repos and pushes, and folds today's push counts into the baseline calendar. */
async function publicRest(): Promise<Partial<GithubData>> {
  // copied because the push counts below are folded in, and the module outlives one request
  const weeks: GithubDay[][] = GITHUB_SNAPSHOT.weeks.map(week => week.map(day => ({ ...day })))
  const [profile, repos, events] = await Promise.all([
    rest(`/users/${USER}`), rest(`/users/${USER}/repos?per_page=100&sort=pushed`), rest(`/users/${USER}/events/public?per_page=100`),
  ]) as [any, any[], any[]]

  const old = new Map(GITHUB_SNAPSHOT.topRepos.map(r => [r.name, r]))
  const topRepos: GithubRepo[] = repos.filter(r => !r.fork).slice(0, 20).map(r => ({
    name: r.name, description: r.description ?? old.get(r.name)?.description ?? '', url: r.html_url, stars: r.stargazers_count,
    pushedAt: r.pushed_at, language: r.language ?? old.get(r.name)?.language ?? '',
    languages: old.get(r.name)?.languages ?? (r.language ? [{ name: r.language, color: '#9A989E', size: 1 }] : []),
  }))

  const pushEvents = events.filter(e => e.type === 'PushEvent')
  const seen = new Set<string>()
  const recentPushes: GithubPush[] = []
  for (const e of pushEvents) {
    const head = String(e.payload?.head ?? '')
    if (!head || seen.has(head) || recentPushes.length >= 6) continue
    seen.add(head)
    const known = GITHUB_SNAPSHOT.recentPushes.find(p => p.pushedAt === e.created_at)
    const commits = e.payload?.commits as Array<{ message: string }> | undefined
    recentPushes.push({
      repo: String(e.repo.name).split('/').pop()!, url: 'https://github.com/' + e.repo.name,
      message: commits?.length ? String(commits[commits.length - 1].message).split('\n')[0].slice(0, 120) : known?.message ?? '',
      pushedAt: String(e.created_at),
    })
  }

  // push events raise any day whose live count passes the baseline, so the calendar never lags the feed
  const index = new Map(weeks.flat().map(d => [d.date, d]))
  const perDay = new Map<string, number>()
  for (const e of pushEvents) {
    const day = String(e.created_at).slice(0, 10)
    perDay.set(day, (perDay.get(day) ?? 0) + (Number(e.payload?.size) || 1))
  }
  const peak = Math.max(1, ...weeks.flat().map(d => d.count))
  for (const [day, n] of perDay) {
    const cell = index.get(day)
    if (cell && n > cell.count) {
      cell.count = n
      cell.level = Math.max(cell.level, Math.min(4, Math.ceil((n / peak) * 4))) as GithubDay['level']
    }
  }
  const derived = deriveStats(weeks)
  return {
    weeks, ...derived, totalContributions: GITHUB_SNAPSHOT.totalContributions, repoCount: profile.public_repos ?? GITHUB_SNAPSHOT.repoCount,
    topRepos: topRepos.length ? topRepos : GITHUB_SNAPSHOT.topRepos, recentPushes: recentPushes.length ? recentPushes : GITHUB_SNAPSHOT.recentPushes, source: 'rest',
  }
}

export async function GET() {
  let live: Partial<GithubData> | null = null
  if (process.env.GITHUB_TOKEN) { try { live = await graphql() } catch { live = null } }
  if (!live) { try { live = await publicRest() } catch { live = null } }
  if (!live) return json({ ...GITHUB_SNAPSHOT }, 200, 'public, s-maxage=300')
  // GraphQL carries no push messages, so pushes always come from the events feed
  if (live.source === 'graphql') {
    try { live.recentPushes = (await publicRest()).recentPushes } catch { /* baseline pushes below */ }
  }
  const data: GithubData = { ...GITHUB_SNAPSHOT, ...live, recentPushes: live.recentPushes ?? GITHUB_SNAPSHOT.recentPushes }
  return json(data, 200, CACHE)
}
