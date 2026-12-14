// All facts and copy come from content.md.

export interface Link { label: string; href: string }

export const PROFILE = {
  fullName: 'Aaliyan Amjad',
  shortName: 'Aaliyan',
  headline: 'I build web pages that stay readable.',
  summary: 'I build web pages that stay readable. First-semester CS student at Air University.',
  standing: 'First-semester CS student at Air University.',
  role: 'Software Engineer, Sideline Technologies (PVT) LTD',
  availability: 'Not actively looking, but open to work.',
  location: 'Islamabad, Pakistan (on-site work)',
  timeZone: 'Asia/Karachi',
  timeZoneLabel: 'Asia/Karachi (PKT, UTC+5)',
  email: 'aaliyanamjad6663@gmail.com',
  website: 'https://aaliyan.vercel.app/',
  resumeWeb: 'https://aaliyan.vercel.app/resume',
  resumePdf: 'https://aaliyan.vercel.app/resume.pdf',
  github: 'https://github.com/aaliyann-exe',
  linkedin: 'https://www.linkedin.com/in/aaliyan-amjad/',
} as const

export interface ContactNote { id: 'email' | 'github' | 'linkedin'; label: string; href: string; note: string }

export const CONTACT_NOTES: readonly ContactNote[] = [
  { id: 'email', label: 'Email', href: `mailto:${PROFILE.email}`, note: 'Best for anything that wants a reply. I answer within a day.' },
  { id: 'github', label: 'GitHub', href: PROFILE.github, note: 'Everything I have built, including what did not work out.' },
  { id: 'linkedin', label: 'LinkedIn', href: PROFILE.linkedin, note: 'If that is where your hiring lives.' },
]

export const BIO_PARAGRAPHS: readonly string[] = [
  'I am a first-semester computer science student, and I have been programming as a hobby since September 2022. Most of what I know arrived the same way: pick something I wanted to exist, start it badly, then rewrite it once I understood what I had actually built.',
  'Three of the projects here are my own: a set of learning roadmaps for people starting out in programming, a storefront for a custom crochet business, and this site. The other three are client sites I worked on as part of the team at Sideline Technologies, where I was a software engineering intern from December 2025 to September 2026. Since September 2026 I have been a software engineer there, working in the daytime in parallel with my evening BS Computer Science classes at Air University, which started in August 2026.',
  'The part of the web I care about is the part closest to the reader: layout, type, the moment a page stops looking like a wireframe. This site is the argument for that. Every word in this site is real text you can select, search, and translate.',
]

export const PRINCIPLES: readonly string[] = [
  'Learns by building something he wants to exist, then rewriting it once he understands it.',
  'Cares most about layout, typography, and the reader-facing end of the web.',
  'Treats accessibility as checkable work: keyboard order, contrast, semantics.',
  'Writes labels before layout when the person using the thing is not him.',
]

export const EXPERIENCE = [
  {
    title: 'Software Engineer',
    organisation: 'Sideline Technologies (PVT) LTD',
    type: 'Islamabad, on-site',
    dates: 'September 2026 – Present',
    note: 'Daytime engineering at Sideline Technologies, in parallel with evening classes at Air University.',
  },
  {
    title: 'Software Engineering Intern',
    organisation: 'Sideline Technologies (PVT) LTD',
    type: 'Internship · Islamabad, on-site',
    dates: 'December 2025 – September 2026',
    note: 'Front-end work on client websites, as part of the team. Three of them are projects 04 to 06 (Ruggedyann, Alluring Rugs, World Life Education Centre).',
  },
] as const

export const EDUCATION = [
  { title: 'BS Computer Science', organisation: 'Air University', dates: 'August 2026 – Present', note: 'First semester, evening programme.' },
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
    date: 'September 2022 – Present', dateShort: 'Sep 2022',
    title: 'Programming as a hobby', organisation: 'Self-taught',
    detail: 'Pick something I wanted to exist, start it badly, then rewrite it once I understood what I had actually built.',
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
  { value: '06', label: 'shipped projects' },
  { value: '10,000+', label: 'SKU storefront' },
  { value: 'Sept 2022', label: 'programming since' },
  { value: '100%', label: 'selectable DOM' },
]

export interface FlagshipProject {
  number: '01' | '02' | '03'
  slug: string
  title: string
  year: string
  role: string
  blurb: string
  description: readonly [string, string, string]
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
    description: [
      'Every roadmap I found while learning to code was a list of technologies with arrows between them. None of them said how long a step takes, what it feels like to be four days into something that should have taken an hour, or which parts you are allowed to skip for now. This is my attempt at the one I wanted.',
      'It is a set of ordered paths. You pick roughly where you are, and it gives you the next thing to learn along with a reason that thing comes next. The content is structured data rather than pages of prose, so a path can be reordered or extended without opening a component.',
      'The hard part was not the code. It was deciding what to leave out. A roadmap that lists everything is a search engine with extra steps, and the whole value is in the cutting.',
    ],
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
    blurb: 'A storefront for a custom crochet business, built around the photographs and one question.',
    description: [
      'Zeen makes crochet to order. The work was already good. What was missing was somewhere to send people that was not a folder of photos and a series of messages explaining what was available.',
      'So the storefront is built around two things: the photographs, at the size they deserve, and one question, which is what do you want made and how do you ask for it. The pieces are data rather than markup, so adding one is an edit to a single file.',
      'It is the first thing I built where the person using it was not me. That changed how much of it I was allowed to find obvious, and it is the reason I now write the labels before I write the layout.',
    ],
    whatIDoDifferently: 'The photographs are loaded at full size and then scaled down in CSS, which is fine on my laptop and not fine on a phone with two bars of signal — which is most of the people it is for. I would size them properly before I did anything else to it, and I would have noticed sooner if I had opened it anywhere but at my desk.',
    tech: ['Vue 3', 'HTML', 'CSS', 'JavaScript', 'Vite', 'Tailwind CSS', 'Vercel'],
    links: [{ label: 'Live site', href: 'https://zeen-crochet.vercel.app' }],
  },
  {
    number: '03',
    slug: 'this-site',
    title: 'This Site',
    year: '2026',
    role: 'Solo, directing an AI coding agent',
    blurb: 'The portfolio you are reading: an interactive dark-mode WebGL and typographic portfolio where every word is still real text.',
    description: [
      'I wanted a portfolio that felt like a place, and I wanted the 3D to be the kind you could take away without losing anything. So the words are ordinary page content, the landscapes are layers moving behind and in front of them, and the scene reads how far you have scrolled instead of taking the scroll away from you. With reduced motion switched on, the layers hold still and the page reads like any other.',
      'I built it by writing a long brief and directing an AI coding agent through it one phase at a time. Most of my job turned out to be deciding what counted as finished: every phase had to leave a site someone could be sent, and every claim in the build notes had to come from a real browser rather than from reading the code.',
      'That second rule exists because of a bug. For four phases, fourteen of the fifteen section links on the 3D version moved the page zero pixels, and every test passed. The tests checked that the links existed and pointed at the right place. None of them pressed one.',
    ],
    whatIDoDifferently: "I trusted one browser engine for too long. The 3D stage was blank in WebKit for most of a phase while every check that read the page's structure stayed green, and it was a screenshot that caught it. I would look at the page in a second browser on the first day, before trusting any number about it.",
    tech: ['Vue 3', 'TypeScript', 'HTML', 'CSS', 'Three.js', 'GSAP', 'Tailwind CSS', 'Playwright', 'Python', 'Vercel'],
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
    blurb: 'The website of an accredited private high school in Ontario: its programs, admissions and community.',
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
  description?: FlagshipProject['description']
  /** personal only */
  whatIDoDifferently?: string
  /** client only */
  hisPart?: string
}

const PROJECT_TAGS: Record<string, { tagline: string; accentTag: string }> = {
  'coding-survival-roadmap': { tagline: 'The next step, and why it comes next.', accentTag: 'Learning paths' },
  'zeen-crochet': { tagline: 'Photographs first, then one question.', accentTag: 'Made to order' },
  'this-site': { tagline: 'Every word is still real text.', accentTag: 'WebGL and type' },
  ruggedyann: { tagline: 'Designer area rugs in every size.', accentTag: 'Catalogue' },
  'alluring-rugs': { tagline: 'The price updates as you type.', accentTag: 'Made to measure' },
  'world-life-education-centre': { tagline: 'Programs, admissions and community.', accentTag: 'Private high school' },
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

export interface ToolCategory { name: string; detail: string; tools: readonly string[] }

export const TOOL_CATEGORIES: readonly ToolCategory[] = [
  { name: 'Writing', detail: 'languages & frameworks', tools: ['HTML', 'CSS', 'JavaScript', 'Vue 3', 'Python'] },
  { name: 'Building', detail: 'build & styling', tools: ['Vite', 'Tailwind CSS'] },
  { name: 'Shipping', detail: 'hosting', tools: ['Vercel'] },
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
  tech('vite', 'Vite', 'Building'),
  tech('tailwind', 'Tailwind CSS', 'Building'),
  tech('threejs', 'Three.js', '3D & Motion'),
  tech('gsap', 'GSAP', '3D & Motion'),
  tech('blender', 'Blender', '3D & Motion'),
  tech('wordpress', 'WordPress', 'Client & QA'),
  tech('woocommerce', 'WooCommerce', 'Client & QA'),
  tech('elementor', 'Elementor', 'Client & QA'),
  tech('playwright', 'Playwright', 'Client & QA'),
  tech('vercel', 'Vercel', 'Shipping'),
]

export interface PersonalWorld {
  id: 'coffee' | 'minecraft' | 'blender' | 'anime' | 'perfumes' | 'music'
  name: string
  line: string
  detail: string
}

export const PERSONAL_WORLDS: readonly PersonalWorld[] = [
  { id: 'coffee', name: 'Coffee', line: 'Slow pour, short pause.', detail: 'Something warm beside the keyboard while a stubborn bug waits its turn.' },
  { id: 'minecraft', name: 'Minecraft', line: 'One block, then the next.', detail: 'A flat patch of ground, a rough plan, and the freedom to tear it down and build it better.' },
  { id: 'blender', name: 'Blender', line: 'Start with the default cube.', detail: 'Vertices, lights and camera angles: the same patience as layout, with one more axis.' },
  { id: 'anime', name: 'Anime', line: 'One more episode.', detail: 'Bold framing, held silences and openings worth not skipping.' },
  { id: 'perfumes', name: 'Perfumes', line: 'The part a screen cannot carry.', detail: 'Top notes leave first. What stays on the collar an hour later is the real answer.' },
  { id: 'music', name: 'Music', line: 'Hit play and stay a while.', detail: 'A steady loop to work to. The control here is the same one as the deck.' },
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
  { id: 'philosophy', roman: 'II', label: 'Philosophy', slug: 'philosophy', heightDvh: 145 },
  { id: 'work', roman: 'III', label: 'Work', slug: 'work', heightDvh: 320 },
  { id: 'stack', roman: 'IV', label: 'Stack', slug: 'stack', heightDvh: 150 },
  { id: 'worlds', roman: 'V', label: 'Off-screen', slug: 'worlds', heightDvh: 240 },
  { id: 'about', roman: 'VI', label: 'About', slug: 'about', heightDvh: 175 },
  { id: 'contact', roman: 'VII', label: 'Contact', slug: 'contact', heightDvh: 340 },
]

const LOOP_DVH = ACT_SOURCE.reduce((sum, act) => sum + act.heightDvh, 0)

export const ACTS: readonly Act[] = ACT_SOURCE.map((act, i) => {
  const before = ACT_SOURCE.slice(0, i).reduce((sum, a) => sum + a.heightDvh, 0)
  return { ...act, scrollStart: before / LOOP_DVH, scrollEnd: (before + act.heightDvh) / LOOP_DVH }
})

export interface Portrait { png: string; colorPng: string; webp: string; width: number; height: number; alt: string }

export const PORTRAITS: Record<'standing', Portrait> = {
  standing: { png: '/portraits/standing-cutout.png', colorPng: '/portraits/standing-cutout-color.png', webp: '/portraits/standing-cutout.webp', width: 490, height: 1800, alt: 'Aaliyan Amjad' },
}
