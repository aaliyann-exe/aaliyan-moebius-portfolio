// All facts and copy come from content.md.

export interface Link { label: string; href: string }

export const PROFILE = {
  fullName: 'Aaliyan Amjad',
  shortName: 'Aaliyan',
  headline: 'I build web pages that stay readable.',
  summary: 'I build web pages that stay readable. First-semester CS student at Air University.',
  pitch: 'I build online stores, school websites and interactive pages like this one.',
  standing: 'First-semester CS student at Air University.',
  role: 'Software Engineer, Sideline Technologies (PVT) LTD',
  availability: 'Open to full-time roles, internships and freelance work.',
  location: 'Islamabad, Pakistan (on-site and remote)',
  timeZone: 'Asia/Karachi',
  timeZoneLabel: 'Asia/Karachi (PKT, UTC+5)',
  email: 'aaliyanamjad6663@gmail.com',
  website: 'https://aaliyan.vercel.app/',
  resumeWeb: '/resume',
  resumePdf: '/resume.pdf',
  github: 'https://github.com/aaliyann-exe',
  linkedin: 'https://www.linkedin.com/in/aaliyan-amjad/',
} as const

export interface ContactNote { id: 'email' | 'github' | 'linkedin'; label: string; href: string; note: string }

export const CONTACT_NOTES: readonly ContactNote[] = [
  { id: 'email', label: 'Email', href: `mailto:${PROFILE.email}`, note: 'I reply to email within a day.' },
  { id: 'github', label: 'GitHub', href: PROFILE.github, note: 'Everything I have built, including what did not work out.' },
  { id: 'linkedin', label: 'LinkedIn', href: PROFILE.linkedin, note: 'Message me here about a role.' },
]

export const BIO_PARAGRAPHS: readonly string[] = [
  'I started programming for fun in September 2022. I learned most of what I know by rewriting early versions of things I wanted to use.',
  'The coding roadmaps and crochet storefront are personal projects, as is this portfolio. I worked on the three client sites with the team at Sideline Technologies. I interned there from December 2025 to September 2026, when I became a software engineer. I work there during the day. I started my BS in Computer Science at Air University in August 2026 and attend first-semester classes in the evenings.',
  'I spend most of my time on layout and type. Even over a 3D scene, you can select a word on this page. Browser search and translation work on it too.',
]

export const PRINCIPLES: readonly string[] = [
  'I usually understand a project better once I have rewritten it.',
  'I pay close attention to how a page reads.',
  'I test keyboard navigation and check the contrast. I also check that the markup describes each control.',
  'I write the labels before laying out a page for someone else.',
]

export const EXPERIENCE = [
  {
    title: 'Software Engineer',
    organisation: 'Sideline Technologies (PVT) LTD',
    type: 'Islamabad, on-site',
    dates: 'September 2026 to Present',
    note: 'Daytime engineering at Sideline Technologies, in parallel with evening classes at Air University.',
  },
  {
    title: 'Software Engineering Intern',
    organisation: 'Sideline Technologies (PVT) LTD',
    type: 'Internship, Islamabad, on-site',
    dates: 'December 2025 to September 2026',
    note: 'Front-end work on client websites, as part of the team. Three of them are projects 04 to 06 (Ruggedyann, Alluring Rugs, World Life Education Centre).',
  },
] as const

export const EDUCATION = [
  { title: 'BS Computer Science', organisation: 'Air University', dates: 'August 2026 to Present', note: 'First semester, evening programme.' },
] as const

export type TrackId = 'origin' | 'engineering' | 'academia'
export type MilestoneId = 'hobby' | 'sideline-intern' | 'air-university' | 'sideline-engineer'

export interface TimelineEntry {
  id: MilestoneId
  track: TrackId
  /** YYYY-MM */
  start: string
  /** YYYY-MM, null while ongoing */
  end: string | null
  date: string
  dateShort: string
  title: string
  organisation: string
  detail: string
  /** client work shipped during this milestone */
  projectSlugs: readonly ClientProject['slug'][]
  /** the concurrent milestone on the other track */
  companion?: MilestoneId
}

const SIDELINE_PROJECTS = ['ruggedyann', 'alluring-rugs', 'world-life-education-centre'] as const

export const TIMELINE: readonly TimelineEntry[] = [
  {
    id: 'hobby', track: 'origin', start: '2022-09', end: null,
    date: 'September 2022 to Present', dateShort: 'Sep 2022',
    title: 'Programming as a hobby', organisation: 'Self-taught',
    detail: 'I learned by reworking early versions of my own projects.',
    projectSlugs: [],
  },
  {
    id: 'sideline-intern', track: 'engineering', start: '2025-12', end: '2026-09',
    date: EXPERIENCE[1].dates, dateShort: 'Dec 2025',
    title: EXPERIENCE[1].title, organisation: EXPERIENCE[1].organisation,
    detail: 'Front-end work on client websites, as part of the team, on site in Islamabad.',
    projectSlugs: SIDELINE_PROJECTS,
  },
  {
    id: 'air-university', track: 'academia', start: '2026-08', end: null,
    date: EDUCATION[0].dates, dateShort: 'Aug 2026',
    title: EDUCATION[0].title, organisation: EDUCATION[0].organisation,
    detail: 'Evening programme, taken in parallel with daytime engineering at Sideline Technologies.',
    projectSlugs: [], companion: 'sideline-engineer',
  },
  {
    id: 'sideline-engineer', track: 'engineering', start: '2026-09', end: null,
    date: EXPERIENCE[0].dates, dateShort: 'Sep 2026',
    title: EXPERIENCE[0].title, organisation: EXPERIENCE[0].organisation,
    detail: 'Moved from intern to software engineer. Daytime engineering on site in Islamabad, evenings at Air University.',
    projectSlugs: SIDELINE_PROJECTS, companion: 'air-university',
  },
]

export interface HeroMetric { value: string; label: string }

export const HERO_METRICS: readonly HeroMetric[] = [
  { value: '6', label: 'projects shipped, three of them for clients' },
  { value: '10,000+', label: 'products in the Ruggedyann store' },
  { value: 'Sept 2022', label: 'programming since' },
  { value: 'Dec 2025', label: 'at Sideline Technologies since' },
]

export interface CaseStudy {
  problem: string
  part: string
  decisions: readonly string[]
  result: string
}

export interface FlagshipProject {
  number: '01' | '02' | '03'
  slug: string
  title: string
  year: string
  role: string
  blurb: string
  caseStudy: CaseStudy
  whatIDoDifferently: string
  tech: readonly string[]
  links: readonly Link[]
}

export const FLAGSHIP_PROJECTS: readonly FlagshipProject[] = [
  {
    number: '01',
    slug: 'coding-survival-roadmap',
    title: 'Coding Survival Roadmap',
    year: '2025',
    role: 'Solo',
    blurb: 'Structured learning roadmaps for people starting out, written by someone who was recently stuck on all of it.',
    caseStudy: {
      problem: 'When I was learning, the roadmaps I found connected technologies with arrows. I wanted to know whether four days on a supposedly hour-long step was normal. I also wanted to know what I could skip.',
      part: 'I worked alone, on both the lessons and the code.',
      decisions: [
        'The content is structured data rather than pages of prose, so a path can be reordered or extended without opening a component.',
        'Choosing what to leave out took the most time. A beginner should be able to pick the next lesson without researching every option first.',
      ],
      result: 'You pick roughly where you are, and it gives you the next thing to learn along with a reason that thing comes next. The site is live and the source is public.',
    },
    whatIDoDifferently: 'I built the whole path structure before I had written a single step of content, so the shape came from what was easy to model rather than from what a beginner actually needs next. If I started again I would write six real steps first and let the data structure be whatever those six turned out to need.',
    tech: ['Vue 3', 'HTML', 'CSS', 'JavaScript', 'Vite', 'Tailwind CSS', 'Vercel'],
    links: [
      { label: 'Live site', href: 'https://coding-survival-roadmap.vercel.app' },
      { label: 'Source', href: 'https://github.com/aaliyann-exe/coding-survival-roadmap' },
    ],
  },
  {
    number: '02',
    slug: 'zeen-crochet',
    title: 'Zeen Crochet',
    year: '2025',
    role: 'Solo, built for a client',
    blurb: 'A photo catalogue where customers can ask Zeen for a custom crochet piece.',
    caseStudy: {
      problem: 'Zeen makes crochet pieces to order. Customers used to get a folder of photos and a series of messages explaining what was available.',
      part: 'I worked alone. This was my first project for someone else.',
      decisions: [
        'The pieces live in one catalogue file, so adding one takes a single edit.',
        'Labels I thought were obvious needed another pass, so now I write them before I lay out the page.',
      ],
      result: 'Customers can browse the photos and ask about a piece on the storefront.',
    },
    whatIDoDifferently: 'Most customers browse on phones with a weak signal. CSS shrinks the photos on screen, but each phone still downloads the full-size file. I would resize the photos first and test on a phone away from my desk.',
    tech: ['Vue 3', 'HTML', 'CSS', 'JavaScript', 'Vite', 'Tailwind CSS', 'Vercel'],
    links: [{ label: 'Live site', href: 'https://zeen-crochet.vercel.app' }],
  },
  {
    number: '03',
    slug: 'this-site',
    title: 'This Site',
    year: '2026',
    role: 'Solo, directing an AI coding agent',
    blurb: 'This portfolio uses WebGL for the scenery. The text sits in the page so you can select it.',
    caseStudy: {
      problem: 'I wanted a portfolio that felt like a place, and I wanted the 3D to be the kind you could take away without losing anything.',
      part: 'I wrote a long brief and directed an AI coding agent through it one phase at a time. Most of my job turned out to be deciding what counted as finished.',
      decisions: [
        'The words are ordinary page content, and the landscapes are layers moving around them. With reduced motion switched on, the layers hold still and the page reads like any other.',
        'Every phase had to leave a site someone could be sent.',
        'Every claim in the build notes had to come from a real browser rather than from reading the code.',
      ],
      result: 'The browser rule came from a bug. For four phases, fourteen of the fifteen section links on the 3D version moved the page zero pixels, and every test passed. The tests checked that the links existed and pointed at the right place. None of them pressed one.',
    },
    whatIDoDifferently: "I trusted one browser engine for too long. The 3D stage was blank in WebKit for most of a phase while every check that read the page's structure stayed green, and it was a screenshot that caught it. I would look at the page in a second browser on the first day, before trusting any number about it.",
    tech: ['Vue 3', 'TypeScript', 'HTML', 'CSS', 'Three.js', 'Tailwind CSS', 'Playwright', 'Python', 'Vercel'],
    links: [],
  },
]

export interface ClientProject {
  number: '04' | '05' | '06'
  slug: string
  title: string
  year: string
  role: string
  blurb: string
  hisPart: string
  tech: readonly string[]
  links: readonly Link[]
}

export const CLIENT_PROJECTS: readonly ClientProject[] = [
  {
    number: '04',
    slug: 'ruggedyann',
    title: 'Ruggedyann',
    year: '2026',
    role: 'Part of the team at Sideline Technologies',
    blurb: 'A storefront for designer area rugs from Calvin Klein, DKNY and Nourison, with more than ten thousand of them in every size.',
    hisPart: 'I worked on its pages, the product export, form logic, variable products, SEO and optimisation.',
    tech: ['WordPress', 'WooCommerce', 'Elementor'],
    links: [{ label: 'Live site', href: 'https://ruggedyann.com/' }],
  },
  {
    number: '05',
    slug: 'alluring-rugs',
    title: 'Alluring Rugs',
    year: '2026',
    role: 'Part of the team at Sideline Technologies',
    blurb: 'A storefront for made-to-measure rugs: pick a shape, enter the size to the inch, and the price updates as you type.',
    hisPart: 'I worked on its pages, the product export, form logic, two custom plugins, SEO and optimisation.',
    tech: ['WordPress', 'WooCommerce', 'Elementor'],
    links: [{ label: 'Live site', href: 'https://alluringrugs.com/' }],
  },
  {
    number: '06',
    slug: 'world-life-education-centre',
    title: 'World Life Education Centre',
    year: '2026',
    role: 'Part of the team at Sideline Technologies',
    blurb: 'Families can explore the programs at this accredited Ontario private high school. The site also covers admissions and school life.',
    hisPart: 'I built its home, open house, programs, contact and extracurricular activities pages.',
    tech: ['Vue', 'HTML', 'CSS', 'JavaScript', 'Vite'],
    links: [{ label: 'Live site', href: 'https://www.worldlifeedu.ca/' }],
  },
]

export interface UnifiedProject {
  number: FlagshipProject['number'] | ClientProject['number']
  slug: string
  title: string
  year: string
  role: string
  blurb: string
  tech: readonly string[]
  links: readonly Link[]
  kind: 'personal' | 'client'
  tagline: string
  accentTag: string
  /** personal only */
  caseStudy?: CaseStudy
  /** personal only */
  whatIDoDifferently?: string
  /** client only */
  hisPart?: string
}

const PROJECT_TAGS: Record<string, { tagline: string; accentTag: string }> = {
  'coding-survival-roadmap': { tagline: 'The next step, and why it comes next.', accentTag: 'Learning paths' },
  'zeen-crochet': { tagline: 'How to order a custom piece.', accentTag: 'Made to order' },
  'this-site': { tagline: 'Every word is still real text.', accentTag: 'WebGL and type' },
  ruggedyann: { tagline: 'Designer area rugs in every size.', accentTag: 'Catalogue' },
  'alluring-rugs': { tagline: 'The price updates as you type.', accentTag: 'Made to measure' },
  'world-life-education-centre': { tagline: 'Applying to the school.', accentTag: 'Private high school' },
}

/** Projects whose home-page shot follows the site theme: `<slug>-fire.webp` / `<slug>-ice.webp`. */
const THEMED_SHOTS: ReadonlySet<string> = new Set(['this-site'])

/** Home-page screenshot for a project; Fire = dark theme, Ice = light theme. */
export function projectShot(slug: string, theme: 'dark' | 'light'): string {
  if (!THEMED_SHOTS.has(slug)) return `/projects/${slug}.webp`
  return `/projects/${slug}-${theme === 'light' ? 'ice' : 'fire'}.webp`
}

/** Untinted shot used when a themed file has not been generated yet. */
export function projectShotFallback(slug: string): string {
  return `/projects/${slug}.webp`
}

/** `<img @error>` handler: drop to the untinted shot once, never loop. */
export function onProjectShotError(event: Event, slug: string) {
  const img = event.currentTarget as HTMLImageElement | null
  const fallback = projectShotFallback(slug)
  if (img && !img.src.endsWith(fallback)) img.src = fallback
}

export const ALL_PROJECTS: readonly UnifiedProject[] = [
  ...FLAGSHIP_PROJECTS.map((p) => ({ ...p, kind: 'personal' as const, ...PROJECT_TAGS[p.slug] })),
  ...CLIENT_PROJECTS.map((p) => ({ ...p, kind: 'client' as const, ...PROJECT_TAGS[p.slug] })),
]

export type SkillLevel = 'learning' | 'working in it' | 'comfortable'
export interface Skill { name: string; level: SkillLevel; note: string }

export const SKILLS: readonly Skill[] = [
  { name: 'HTML and CSS', level: 'comfortable', note: 'Where I am steadiest. Layout, type, and grids that hold their shape from a phone to a wide desktop.' },
  { name: 'JavaScript', level: 'working in it', note: 'Fine until it goes asynchronous, at which point I slow down and read it twice.' },
  { name: 'Vue 3', level: 'working in it', note: 'All three of my own projects are built in it. Composition API and script setup throughout.' },
  { name: 'Accessibility', level: 'working in it', note: 'Keyboard order, contrast, semantics. The parts you can actually check.' },
  { name: 'Python', level: 'working in it', note: 'Coursework and small scripts that save me twenty minutes each.' },
  { name: 'Three.js', level: 'learning', note: 'Learning it on this site right now. Ask me again in a month.' },
]

export type TechCategory = 'Writing' | 'Building' | '3D & Motion' | 'Client & QA' | 'Shipping'

export interface TechItem {
  id: string
  name: string
  category: TechCategory
  /** lookup key for the icon set owned by the stack grid */
  icon: string
  skillLevel?: SkillLevel
  skillNote?: string
}

function tech(id: string, name: string, category: TechCategory, skillName = name): TechItem {
  const skill = SKILLS.find((s) => s.name === skillName)
  return { id, name, category, icon: id, ...(skill && { skillLevel: skill.level, skillNote: skill.note }) }
}

export const TECH_STACK: readonly TechItem[] = [
  tech('html', 'HTML', 'Writing', 'HTML and CSS'),
  tech('css', 'CSS', 'Writing', 'HTML and CSS'),
  tech('javascript', 'JavaScript', 'Writing'),
  tech('typescript', 'TypeScript', 'Writing'),
  tech('vue', 'Vue 3', 'Writing'),
  tech('python', 'Python', 'Writing'),
  tech('cpp', 'C++', 'Writing'),
  tech('sql', 'SQL / PostgreSQL', 'Writing'),
  tech('php', 'PHP', 'Writing'),
  tech('vite', 'Vite', 'Building'),
  tech('tailwind', 'Tailwind CSS', 'Building'),
  tech('nextjs', 'Next.js', 'Building'),
  tech('nodejs', 'Node.js', 'Building'),
  tech('rest', 'REST APIs', 'Building'),
  tech('git', 'Git', 'Building'),
  tech('threejs', 'Three.js', '3D & Motion'),
  tech('blender', 'Blender', '3D & Motion'),
  tech('glsl', 'GLSL Shaders', '3D & Motion'),
  tech('figma', 'Figma', '3D & Motion'),
  tech('wordpress', 'WordPress', 'Client & QA'),
  tech('woocommerce', 'WooCommerce', 'Client & QA'),
  tech('elementor', 'Elementor', 'Client & QA'),
  tech('playwright', 'Playwright', 'Client & QA'),
  tech('devtools', 'Chrome DevTools', 'Client & QA'),
  tech('seo', 'Core Web Vitals / SEO', 'Client & QA'),
  tech('vercel', 'Vercel', 'Shipping'),
  tech('docker', 'Docker', 'Shipping'),
  tech('linux', 'Linux / CLI', 'Shipping'),
  tech('github', 'GitHub Actions', 'Shipping'),
  tech('cloudflare', 'Cloudflare', 'Shipping'),
]

export interface PersonalWorld {
  id: 'coffee' | 'minecraft' | 'blender' | 'anime' | 'perfumes' | 'music'
  name: string
  line: string
  detail: string
}

export const PERSONAL_WORLDS: readonly PersonalWorld[] = [
  { id: 'coffee', name: 'Coffee', line: 'Pour-over coffee.', detail: 'I keep a cup by the keyboard when I am debugging.' },
  { id: 'minecraft', name: 'Minecraft', line: 'Building on flat ground.', detail: 'I like having room to tear down a build and try a different plan.' },
  { id: 'blender', name: 'Blender', line: 'Start with the default cube.', detail: 'Moving the camera changes how the same arrangement of shapes looks.' },
  { id: 'anime', name: 'Anime', line: 'One more episode.', detail: 'I like scenes that hold a shot in silence. I usually watch the opening too.' },
  { id: 'perfumes', name: 'Perfumes', line: 'After the top notes fade.', detail: 'I check my collar an hour later to see how the scent has changed.' },
  { id: 'music', name: 'Music', line: 'What I play while working.', detail: 'This card controls the same loop as the music deck.' },
]

export const CAT_AVATARS = { pfp: '/cats/cat-pfp.jpg', github: '/cats/cat-github.jpg' } as const

export type ActId = 'hero' | 'philosophy' | 'work' | 'stack' | 'worlds' | 'about' | 'contact'

export interface Act {
  id: ActId
  roman: 'I' | 'II' | 'III' | 'IV' | 'V' | 'VI' | 'VII'
  label: string
  slug: string
  heightDvh: number
  /** fraction 0..1 of the loop length (the loop clone is excluded) */
  scrollStart: number
  scrollEnd: number
}

const ACT_SOURCE: readonly Omit<Act, 'scrollStart' | 'scrollEnd'>[] = [
  { id: 'hero', roman: 'I', label: 'Hero', slug: 'hero', heightDvh: 115 },
  { id: 'work', roman: 'II', label: 'Work', slug: 'work', heightDvh: 420 },
  { id: 'philosophy', roman: 'III', label: 'Philosophy', slug: 'philosophy', heightDvh: 250 },
  { id: 'stack', roman: 'IV', label: 'Stack', slug: 'stack', heightDvh: 150 },
  { id: 'worlds', roman: 'V', label: 'Off-screen', slug: 'worlds', heightDvh: 100 },
  { id: 'about', roman: 'VI', label: 'About', slug: 'about', heightDvh: 175 },
  { id: 'contact', roman: 'VII', label: 'Contact', slug: 'contact', heightDvh: 260 },
]

const LOOP_DVH = ACT_SOURCE.reduce((sum, act) => sum + act.heightDvh, 0)

export const ACTS: readonly Act[] = ACT_SOURCE.map((act, i) => {
  const before = ACT_SOURCE.slice(0, i).reduce((sum, a) => sum + a.heightDvh, 0)
  return { ...act, scrollStart: before / LOOP_DVH, scrollEnd: (before + act.heightDvh) / LOOP_DVH }
})

export interface Portrait { color: string; webp: string; width: number; height: number; alt: string }

export const PORTRAITS: Record<'standing', Portrait> = {
  standing: { color: '/portraits/standing-cutout-color.webp', webp: '/portraits/standing-cutout.webp', width: 490, height: 1800, alt: 'Aaliyan Amjad' },
}
