// Pages written at build time from src/data/portfolio.ts: /work/<slug>, the sitemap,
// robots.txt, and the no-JavaScript version of the home page.
import { readFileSync } from 'node:fs'
import type { Plugin } from 'vite'
import {
  ALL_PROJECTS, BIO_PARAGRAPHS, CONTACT_NOTES, EXPERIENCE, PROFILE, projectShot, type UnifiedProject,
} from '../src/data/portfolio'

const SITE = PROFILE.website.replace(/\/$/, '')
const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
const esc = (text: string) => text.replace(/[&<>"']/g, (c) => ENTITIES[c])
const paragraphs = (list: readonly string[]) => list.map((p) => `<p>${esc(p)}</p>`).join('')
const links = (p: UnifiedProject) => p.links.map((l) => `<a href="${esc(l.href)}">${esc(l.label)}</a>`).join(' ')

export const workPath = (slug: string) => `/work/${slug}`

function sections(p: UnifiedProject): [string, readonly string[]][] {
  const c = p.caseStudy
  if (!c) return [['My part', [p.hisPart ?? '']]]
  return [['Problem', [c.problem]], ['My part', [c.part]], ['Decisions', c.decisions], ['Result', [c.result]],
    ['What I would do differently', [p.whatIDoDifferently ?? '']]]
}

const CSS = `
*{box-sizing:border-box;margin:0}
html{background:var(--ds-surface);color:var(--ds-text);scrollbar-color:var(--ds-border) var(--ds-surface)}
body{font:400 1.0625rem/1.62 var(--ds-font-body);padding:clamp(1rem,3vw,2rem);-webkit-font-smoothing:antialiased}
.page{max-width:70rem;margin:0 auto}
a{color:inherit;text-decoration-color:var(--ds-accent);text-underline-offset:.2em}
a:hover{color:var(--ds-accent)}
a:focus-visible{outline:2px solid var(--ds-focus);outline-offset:4px}
::selection{background:var(--ds-accent);color:var(--ds-on-accent)}
.top,.next{display:flex;flex-wrap:wrap;justify-content:space-between;gap:.25rem 2rem}
.top a,.next a{padding:.6rem 0}
h1,h2{font-family:var(--ds-font-display);text-wrap:balance}
h1{font-size:clamp(2.6rem,8vw,5.5rem);font-weight:560;line-height:1;letter-spacing:-.03em;margin-top:clamp(2rem,6vw,4.5rem)}
.lead{font-size:clamp(1.15rem,2.2vw,1.4rem);line-height:1.45;max-width:46ch;margin-top:1.25rem;text-wrap:pretty}
.go{display:flex;flex-wrap:wrap;gap:.25rem 1.5rem;margin-top:1rem}
.go a{padding:.5rem 0;font-weight:600}
img{display:block;width:100%;height:auto;margin:clamp(1.75rem,4vw,3rem) 0;border:1px solid var(--ds-border)}
.body{display:grid;grid-template-columns:minmax(0,15rem) minmax(0,1fr);gap:2.5rem clamp(2rem,6vw,6rem);align-items:start}
dl{display:grid;gap:1rem}
dt{color:var(--ds-text-muted);font-size:.9375rem}
dd{margin:0}
section+section{margin-top:2.25rem}
h2{font-size:1.6rem;font-weight:540;line-height:1.2;margin-bottom:.6rem}
section p{max-width:62ch;text-wrap:pretty}
section p+p{margin-top:.8rem}
.next{border-top:1px solid var(--ds-border);margin-top:clamp(2.5rem,6vw,4.5rem);padding-top:1rem}
@media (max-width:44rem){.body{grid-template-columns:minmax(0,1fr)}}
`

export function workPage(p: UnifiedProject, tokens: string): string {
  const i = ALL_PROJECTS.indexOf(p)
  const next = ALL_PROJECTS[(i + 1) % ALL_PROJECTS.length]
  const title = `${p.title}, a project by ${PROFILE.fullName}`
  const url = SITE + workPath(p.slug)
  const facts = [['Role', p.role], ['Year', p.year], ['Built with', p.tech.join(', ')]]
  const fonts = 'https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,540..560&amp;family=Instrument+Sans:wght@400..600&amp;display=swap'
  return `<!doctype html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark light">
<script>try{if(localStorage.getItem('aaliyan:theme')==='light')document.documentElement.dataset.theme='light'}catch(e){}document.documentElement.style.colorScheme=document.documentElement.dataset.theme</script>
<title>${esc(title)}</title>
<meta name="description" content="${esc(p.blurb)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="article">
<meta property="og:url" content="${url}">
<meta property="og:site_name" content="${esc(PROFILE.fullName)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(p.blurb)}">
<meta property="og:image" content="${SITE}${projectShot(p.slug, 'dark')}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${fonts}">
<style>${tokens}${CSS}</style>
</head>
<body>
<div class="page">
<nav class="top" aria-label="Site"><a href="/">Back to the portfolio</a><a href="/resume">Résumé</a></nav>
<main>
<h1>${esc(p.title)}</h1>
<p class="lead">${esc(p.blurb)}</p>
${p.links.length ? `<p class="go">${links(p)}</p>` : ''}
<img src="${projectShot(p.slug, 'dark')}" alt="${esc(p.title)} home page" width="960" height="600">
<div class="body">
<dl>${facts.map(([term, value]) => `<div><dt>${term}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>
<div>${sections(p).map(([h, body]) => `<section><h2>${h}</h2>${paragraphs(body)}</section>`).join('')}</div>
</div>
</main>
<nav class="next" aria-label="More"><a href="${workPath(next.slug)}">Next project: ${esc(next.title)}</a><a href="mailto:${PROFILE.email}">Email me</a></nav>
</div>
</body>
</html>
`
}

/** Everything the page says, for readers and crawlers that do not run JavaScript. */
export function plainHome(): string {
  const projects = ALL_PROJECTS.map((p) =>
    `<h3><a href="${workPath(p.slug)}">${esc(p.title)}</a></h3><p>${esc(p.blurb)} ${esc(p.caseStudy?.part ?? p.hisPart ?? '')}</p>`).join('')
  const jobs = EXPERIENCE.map((j) => `<h3>${esc(j.title)}, ${esc(j.organisation)}</h3><p>${esc(j.dates)}. ${esc(j.note)}</p>`).join('')
  const contact = CONTACT_NOTES.map((c) => `<li><a href="${esc(c.href)}">${esc(c.label)}</a>: ${esc(c.note)}</li>`).join('')
  return `<h1>${esc(PROFILE.fullName)}</h1><p>${esc(PROFILE.role)}. ${esc(PROFILE.pitch)}</p><p>${esc(PROFILE.availability)} ${esc(PROFILE.location)}.</p>`
    + `<p><a href="/resume">Résumé</a></p><h2>Work</h2>${projects}<h2>Experience</h2>${jobs}<h2>About</h2>${paragraphs(BIO_PARAGRAPHS)}<h2>Contact</h2><ul>${contact}</ul>`
}

export function sitemap(): string {
  const urls = ['/', '/resume', ...ALL_PROJECTS.map((p) => workPath(p.slug))]
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${SITE}${u}</loc></url>`).join('\n')}\n</urlset>\n`
}

export function staticPages(): Plugin {
  return {
    name: 'static-pages',
    transformIndexHtml(html) {
      if (!html.includes('<!--plain-home-->')) throw new Error('index.html lost its <!--plain-home--> marker')
      return html.replace('<!--plain-home-->', () => plainHome())
    },
    generateBundle() {
      const tokens = readFileSync('src/styles/tokens.css', 'utf8')
      const emit = (fileName: string, source: string) => this.emitFile({ type: 'asset', fileName, source })
      for (const p of ALL_PROJECTS) emit(`work/${p.slug}.html`, workPage(p, tokens))
      emit('sitemap.xml', sitemap())
      emit('robots.txt', `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${SITE}/sitemap.xml\n`)
    },
  }
}
