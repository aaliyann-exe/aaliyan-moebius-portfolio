export interface GithubLanguage { name: string; color: string; size: number }
export interface GithubRepo {
  name: string
  description: string
  url: string
  stars: number
  pushedAt: string
  language: string
  languages: GithubLanguage[]
}
export interface GithubPush { repo: string; url: string; message: string; pushedAt: string }
export interface GithubDay { date: string; count: number; level: 0 | 1 | 2 | 3 | 4 }
export interface GithubData {
  login: string
  /** 53 columns of 7 days, Sunday first */
  weeks: GithubDay[][]
  totalContributions: number
  commits: number
  pullRequests: number
  issues: number
  repoCount: number
  /** contributions from private repositories, counted but not itemized */
  privateContributions: number
  longestStreak: { length: number; start: string; end: string }
  currentStreak: number
  busiestDay: GithubDay
  topRepos: GithubRepo[]
  recentPushes: GithubPush[]
  source: 'snapshot' | 'graphql' | 'rest'
}

const START = "2025-12-14"
const COUNTS = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 7, 3, 0, 3, 0, 0, 0, 0, 0, 1, 1, 2, 0, 0, 2, 2, 1, 3, 0, 0, 0, 12, 0, 0, 0, 0, 0, 0, 0, 1, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 6, 0, 0, 0, 0, 0, 0, 0, 0, 5, 0, 0, 0, 0, 3, 12, 0, 4, 0, 0, 4, 7, 2, 2, 3, 0, 0, 0, 0, 0, 4, 0, 0, 8, 29, 3, 5, 0, 0, 0, 6, 20, 4, 0, 0, 5, 0, 0, 0, 0, 5, 3, 8, 0, 0, 9, 0, 0, 1, 1, 1, 3, 1, 0, 1, 2, 1, 1, 1, 1, 1, 0, 0, 1, 0, 0, 1, 1, 1, 1, 0, 0, 0, 6, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 5, 0, 2, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 15, 10, 11, 14, 32, 0, 3, 0, 0, 0, 0, 0, 0, 7, 0, 0, 6, 0, 15, 5, 15, 32, 0, 5, 7, 0, 0, 0, 4, 0, 0, 3, 0, 1, 0, 0, 2, 23, 7, 0, 0, 0, 3, 6, 3, 17, 1, 3, 0, 0, 0, 1, 0, 7, 0, 0, 0, 0, 0, 13, 0, 0, 0, 6, 0, 9, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 15, 6, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 26, 1, 0, 0, 3, 0, 1, 40, 21, 10, 25, 7, 0, 35, 0, 45, 49, 15, 22, 31, 86, 77, 26]
const LEVELS = "0000000000000000000000000000000010000000000000000001000001101000001110011110001000000011000000000000000000000000000000000000000000000001000000001000011010011111000001001211000111001000011100100111110111111100100111100011000000000000101010000000000000000001111120100000010010111201100010010100121000111111000101000001000101000000000011000100000021001012112102033122442"

export function buildWeeks(start: string, counts: number[], levels: string): GithubDay[][] {
  const weeks: GithubDay[][] = []
  const t0 = Date.parse(start + 'T00:00:00Z')
  counts.forEach((count, i) => {
    const date = new Date(t0 + i * 86400000).toISOString().slice(0, 10)
    if (i % 7 === 0) weeks.push([])
    weeks[weeks.length - 1].push({ date, count, level: Number(levels[i] ?? 0) as GithubDay['level'] })
  })
  return weeks
}

export function deriveStats(weeks: GithubDay[][]) {
  const days = weeks.flat()
  let longest = { length: 0, start: '', end: '' }
  let run = 0
  let runStart = ''
  days.forEach(d => {
    if (d.count > 0) {
      if (run === 0) runStart = d.date
      run++
      if (run > longest.length) longest = { length: run, start: runStart, end: d.date }
    } else run = 0
  })
  let current = 0
  let i = days.length - 1
  if (days[i] && days[i].count === 0) i--
  for (; i >= 0 && days[i].count > 0; i--) current++
  const busiest = days.reduce((a, b) => (b.count > a.count ? b : a), days[0])
  return { longestStreak: longest, currentStreak: current, busiestDay: busiest, totalContributions: days.reduce((n, d) => n + d.count, 0) }
}

const weeks = buildWeeks(START, COUNTS, LEVELS)

export const GITHUB_SNAPSHOT: GithubData = {
  login: "aaliyann-exe",
  weeks,
  ...deriveStats(weeks),
  totalContributions: 1066,
  commits: 376,
  pullRequests: 0,
  issues: 0,
  repoCount: 7,
  privateContributions: 683,
  topRepos: [
  {
    "name": "aaliyan-moebius-portfolio",
    "description": "The Moebius Broadsheet: Aaliyan Amjad's developer portfolio (Vue 3.5, Three.js, Lenis infinite loop, GSAP, Tailwind v4)",
    "url": "https://github.com/aaliyann-exe/aaliyan-moebius-portfolio",
    "stars": 0,
    "pushedAt": "2026-12-15T05:39:24Z",
    "language": "Vue",
    "languages": [
      { "name": "Vue", "color": "#41b883", "size": 402097 },
      { "name": "TypeScript", "color": "#3178c6", "size": 257325 },
      { "name": "CSS", "color": "#663399", "size": 22077 },
      { "name": "Python", "color": "#3572A5", "size": 9149 },
      { "name": "HTML", "color": "#e34c26", "size": 3289 },
      { "name": "JavaScript", "color": "#f1e05a", "size": 2625 }
    ]
  },
  {
    "name": "aaliyann-exe",
    "description": "",
    "url": "https://github.com/aaliyann-exe/aaliyann-exe",
    "stars": 0,
    "pushedAt": "2026-12-13T21:06:19Z",
    "language": "",
    "languages": []
  },
  {
    "name": "programming-fundamentals-lab",
    "description": "Repo for PF lab assignments",
    "url": "https://github.com/aaliyann-exe/programming-fundamentals-lab",
    "stars": 0,
    "pushedAt": "2026-12-11T11:12:48Z",
    "language": "C++",
    "languages": [
      { "name": "C++", "color": "#f34b7d", "size": 150739 }
    ]
  },
  {
    "name": "coding-survival-roadmap",
    "description": "",
    "url": "https://github.com/aaliyann-exe/coding-survival-roadmap",
    "stars": 0,
    "pushedAt": "2026-12-11T11:11:26Z",
    "language": "TypeScript",
    "languages": [
      { "name": "TypeScript", "color": "#3178c6", "size": 372848 },
      { "name": "Vue", "color": "#41b883", "size": 194451 },
      { "name": "CSS", "color": "#663399", "size": 37420 },
      { "name": "Go", "color": "#00ADD8", "size": 32468 },
      { "name": "HTML", "color": "#e34c26", "size": 4251 },
      { "name": "Dockerfile", "color": "#384d54", "size": 644 }
    ]
  },
  {
    "name": "scoperail",
    "description": "",
    "url": "https://github.com/aaliyann-exe/scoperail",
    "stars": 0,
    "pushedAt": "2026-12-06T19:08:35Z",
    "language": "Vue",
    "languages": [
      { "name": "Vue", "color": "#41b883", "size": 124055 },
      { "name": "TypeScript", "color": "#3178c6", "size": 52211 },
      { "name": "CSS", "color": "#663399", "size": 31344 },
      { "name": "HTML", "color": "#e34c26", "size": 777 }
    ]
  },
  {
    "name": "WebLab",
    "description": "AICT Semester-1",
    "url": "https://github.com/aaliyann-exe/WebLab",
    "stars": 0,
    "pushedAt": "2026-12-04T00:48:36Z",
    "language": "CSS",
    "languages": [
      { "name": "CSS", "color": "#663399", "size": 84047 },
      { "name": "HTML", "color": "#e34c26", "size": 77312 }
    ]
  },
  {
    "name": "spotify-playlist-organizer",
    "description": "",
    "url": "https://github.com/aaliyann-exe/spotify-playlist-organizer",
    "stars": 0,
    "pushedAt": "2026-12-02T06:08:31Z",
    "language": "Python",
    "languages": [
      { "name": "Python", "color": "#3572A5", "size": 105330 }
    ]
  }
],
  recentPushes: [
  {
    "repo": "aaliyan-moebius-portfolio",
    "url": "https://github.com/aaliyann-exe/aaliyan-moebius-portfolio",
    "message": "Merge dev into main: full hero portrait reveal and grid wormhole preloader",
    "pushedAt": "2026-12-14T13:22:10Z"
  },
  {
    "repo": "aaliyan-moebius-portfolio",
    "url": "https://github.com/aaliyann-exe/aaliyan-moebius-portfolio",
    "message": "fix(vault): restore native OS cursor in Visit Analytics modal",
    "pushedAt": "2026-12-14T12:57:51Z"
  },
  {
    "repo": "aaliyan-moebius-portfolio",
    "url": "https://github.com/aaliyann-exe/aaliyan-moebius-portfolio",
    "message": "Merge dev into main: visitor telemetry & WebAuthn admin vault",
    "pushedAt": "2026-12-14T08:43:07Z"
  },
  {
    "repo": "aaliyan-moebius-portfolio",
    "url": "https://github.com/aaliyann-exe/aaliyan-moebius-portfolio",
    "message": "feat(worlds): add childhood cutout and vintage poster centerpiece",
    "pushedAt": "2026-12-13T21:12:13Z"
  },
  {
    "repo": "aaliyann-exe",
    "url": "https://github.com/aaliyann-exe/aaliyann-exe",
    "message": "",
    "pushedAt": "2026-12-13T21:06:19Z"
  },
  {
    "repo": "aaliyan-moebius-portfolio",
    "url": "https://github.com/aaliyann-exe/aaliyan-moebius-portfolio",
    "message": "Update portfolio URL to https://aaliyan.vercel.app/",
    "pushedAt": "2026-12-13T21:06:06Z"
  }
],
  source: 'snapshot',
}
