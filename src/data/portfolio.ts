/** Verbatim facts from content.md. Do not paraphrase or add to them. */

export interface Link {
  label: string
  href: string
}

export interface ContactChannel extends Link {
  id: 'email' | 'github' | 'linkedin'
  value: string
  note: string
}

interface VolumeBase {
  number: '01' | '02' | '03' | '04' | '05' | '06'
  slug: string
  title: string
  year: number
  role: string
  blurb: string
  tech: readonly string[]
  links: readonly Link[]
}

export interface PersonalVolume extends VolumeBase {
  kind: 'personal'
  description: readonly string[]
  whatIDoDifferently: string
}

export interface ClientVolume extends VolumeBase {
  kind: 'client'
  hisPart: string
}

export type Volume = PersonalVolume | ClientVolume

export type SkillLevel = 'comfortable' | 'working in it' | 'learning'

export interface Skill {
  id: 'html-css' | 'javascript' | 'vue' | 'accessibility' | 'python' | 'threejs'
  name: string
  level: SkillLevel
  note: string
}

export interface ToolCategory {
  name: 'Writing' | 'Building' | 'Shipping'
  scope: string
  tools: readonly string[]
}

export type ChapterId = 'cover' | 'volumes' | 'about' | 'skills' | 'overlook' | 'contact'

export interface Chapter {
  id: ChapterId
  label: string
  theme: 'light' | 'dark'
}

export const identity = {
  fullName: 'Aaliyan Amjad',
  shortName: 'Aaliyan',
  headline: 'I build web pages that stay readable.',
  standing: 'First-semester CS student at Air University.',
  role: 'Software Engineering Intern, Sideline Technologies (PVT) LTD',
  availability: 'Not actively looking, but open to work.',
  location: 'Islamabad, Pakistan (on-site work)',
  timeZone: 'Asia/Karachi',
  timeZoneLabel: 'Asia/Karachi (PKT, UTC+5)',
  email: 'aaliyanamjad6663@gmail.com',
  website: 'https://aaliyan-portfolio-2.vercel.app/',
  resumeWeb: 'https://aaliyan-portfolio-2.vercel.app/resume',
  resumePdf: 'https://aaliyan-portfolio-2.vercel.app/resume.pdf',
  github: 'https://github.com/aaliyann-exe',
  linkedin: 'https://www.linkedin.com/in/aaliyan-amjad/',
} as const

export const contactChannels: readonly ContactChannel[] = [
  {
    id: 'email',
    label: 'Email',
    value: identity.email,
    href: `mailto:${identity.email}`,
    note: 'Best for anything that wants a reply. I answer within a day.',
  },
  {
    id: 'github',
    label: 'GitHub',
    value: 'aaliyann-exe',
    href: identity.github,
    note: 'Everything I have built, including what did not work out.',
  },
  {
    id: 'linkedin',
    label: 'LinkedIn',
    value: 'aaliyan-amjad',
    href: identity.linkedin,
    note: 'If that is where your hiring lives.',
  },
]

export const bio: readonly [string, string, string] = [
  'I am a first-semester computer science student, and I have been programming as a hobby since September 2022. Most of what I know arrived the same way: pick something I wanted to exist, start it badly, then rewrite it once I understood what I had actually built.',
  'Three of the volumes here are my own: a set of learning roadmaps for people starting out in programming, a storefront for a custom crochet business, and this site. The other three are client sites I worked on as part of the team at Sideline Technologies, where I have been a software engineering intern since December 2025.',
  'The part of the web I care about is the part closest to the reader: layout, type, the moment a page stops looking like a wireframe. This site is the argument for that. It is a world of five biomes you scroll through, and every word in it is still real text you can select, search and translate.',
]

export const experience = [
  {
    title: 'Software Engineering Intern',
    organisation: 'Sideline Technologies (PVT) LTD',
    type: 'Internship · Islamabad, on-site',
    dates: 'December 2025 – Present',
    note: 'Front-end work on client websites, as part of the team. Three of them are volumes 04 to 06 (Ruggedyann, Alluring Rugs, World Life Education Centre).',
  },
] as const

export const education = [
  {
    title: 'BS Computer Science',
    organisation: 'Air University',
    note: 'First semester, evening programme.',
  },
] as const

export const volumes: readonly Volume[] = [
  {
    number: '01',
    slug: 'coding-survival-roadmap',
    kind: 'personal',
    title: 'Coding Survival Roadmap',
    year: 2025,
    role: 'Solo',
    blurb: 'Structured learning roadmaps for people starting out, written by someone who was recently stuck on all of it.',
    description: [
      'Every roadmap I found while learning to code was a list of technologies with arrows between them. None of them said how long a step takes, what it feels like to be four days into something that should have taken an hour, or which parts you are allowed to skip for now. This is my attempt at the one I wanted.',
      'It is a set of ordered paths. You pick roughly where you are, and it gives you the next thing to learn along with a reason that thing comes next. The content is structured data rather than pages of prose, so a path can be reordered or extended without opening a component.',
      'The hard part was not the code. It was deciding what to leave out. A roadmap that lists everything is a search engine with extra steps, and the whole value is in the cutting.',
    ],
    whatIDoDifferently:
      'I built the whole path structure before I had written a single step of content, so the shape came from what was easy to model rather than from what a beginner actually needs next. If I started again I would write six real steps first and let the data structure be whatever those six turned out to need.',
    tech: ['Vue 3', 'Vite', 'Tailwind CSS', 'Vercel'],
    links: [
      { label: 'Live site', href: 'https://coding-survival-roadmap.vercel.app' },
      { label: 'Source', href: 'https://github.com/aaliyann-exe/coding-survival-roadmap' },
    ],
  },
  {
    number: '02',
    slug: 'zeen-crochet',
    kind: 'personal',
    title: 'Zeen Crochet',
    year: 2025,
    role: 'Solo, built for a client',
    blurb: 'A storefront for a custom crochet business, built around the photographs and one question.',
    description: [
      'Zeen makes crochet to order. The work was already good. What was missing was somewhere to send people that was not a folder of photos and a series of messages explaining what was available.',
      'So the storefront is built around two things: the photographs, at the size they deserve, and one question, which is what do you want made and how do you ask for it. The pieces are data rather than markup, so adding one is an edit to a single file.',
      'It is the first thing I built where the person using it was not me. That changed how much of it I was allowed to find obvious, and it is the reason I now write the labels before I write the layout.',
    ],
    whatIDoDifferently:
      'The photographs are loaded at full size and then scaled down in CSS, which is fine on my laptop and not fine on a phone with two bars of signal — which is most of the people it is for. I would size them properly before I did anything else to it, and I would have noticed sooner if I had opened it anywhere but at my desk.',
    tech: ['Vue 3', 'Vite', 'Tailwind CSS', 'Vercel'],
    links: [{ label: 'Live site', href: 'https://zeen-crochet.vercel.app' }],
  },
  {
    number: '03',
    slug: 'this-site',
    kind: 'personal',
    title: 'This Site',
    year: 2026,
    role: 'Solo, directing an AI coding agent',
    blurb: 'The portfolio you are reading: a multi-biome expedition you scroll through, where every word is still real text.',
    description: [
      'I wanted a portfolio that felt like a place, and I wanted the 3D to be the kind you could take away without losing anything. So the words are ordinary page content, the landscapes are layers moving behind and in front of them, and the scene reads how far you have scrolled instead of taking the scroll away from you. With reduced motion switched on, the layers hold still and the page reads like any other.',
      'I built it by writing a long brief and directing an AI coding agent through it one phase at a time. Most of my job turned out to be deciding what counted as finished: every phase had to leave a site someone could be sent, and every claim in the build notes had to come from a real browser rather than from reading the code.',
      'That second rule exists because of a bug. For four phases, fourteen of the fifteen section links on the 3D version moved the page zero pixels, and every test passed. The tests checked that the links existed and pointed at the right place. None of them pressed one.',
    ],
    whatIDoDifferently:
      'I trusted one browser engine for too long. The 3D stage was blank in WebKit for most of a phase while every check that read the page\'s structure stayed green, and it was a screenshot that caught it. I would look at the page in a second browser on the first day, before trusting any number about it.',
    tech: ['Vue 3', 'Three.js', 'Tailwind CSS', 'Playwright', 'Vercel'],
    links: [],
  },
  {
    number: '04',
    slug: 'ruggedyann',
    kind: 'client',
    title: 'Ruggedyann',
    year: 2026,
    role: 'Part of the team at Sideline Technologies',
    blurb: 'A storefront for designer area rugs from Calvin Klein, DKNY and Nourison, with more than ten thousand of them in every size.',
    hisPart: 'I worked on its pages, the product export, form logic, variable products, SEO and optimisation.',
    tech: ['WordPress', 'WooCommerce', 'Elementor'],
    links: [{ label: 'Live site', href: 'https://ruggedyann.com/' }],
  },
  {
    number: '05',
    slug: 'alluring-rugs',
    kind: 'client',
    title: 'Alluring Rugs',
    year: 2026,
    role: 'Part of the team at Sideline Technologies',
    blurb: 'A storefront for made-to-measure rugs: pick a shape, enter the size to the inch, and the price updates as you type.',
    hisPart: 'I worked on its pages, the product export, form logic, two custom plugins, SEO and optimisation.',
    tech: ['WordPress', 'WooCommerce', 'Elementor'],
    links: [{ label: 'Live site', href: 'https://alluringrugs.com/' }],
  },
  {
    number: '06',
    slug: 'world-life-education-centre',
    kind: 'client',
    title: 'World Life Education Centre',
    year: 2026,
    role: 'Part of the team at Sideline Technologies',
    blurb: 'The website of an accredited private high school in Ontario: its programs, admissions and community.',
    hisPart: 'I built its home, open house, programs, contact and extracurricular activities pages.',
    tech: ['Vue', 'Vite'],
    links: [{ label: 'Live site', href: 'https://www.worldlifeedu.ca/' }],
  },
]

export const skills: readonly Skill[] = [
  {
    id: 'html-css',
    name: 'HTML and CSS',
    level: 'comfortable',
    note: 'Where I am steadiest. Layout, type, and grids that behave like printed pages.',
  },
  {
    id: 'javascript',
    name: 'JavaScript',
    level: 'working in it',
    note: 'Fine until it goes asynchronous, at which point I slow down and read it twice.',
  },
  {
    id: 'vue',
    name: 'Vue 3',
    level: 'working in it',
    note: 'All three of my own volumes are built in it. Composition API and script setup throughout.',
  },
  {
    id: 'accessibility',
    name: 'Accessibility',
    level: 'working in it',
    note: 'Keyboard order, contrast, semantics. The parts you can actually check.',
  },
  {
    id: 'python',
    name: 'Python',
    level: 'working in it',
    note: 'Coursework and small scripts that save me twenty minutes each.',
  },
  {
    id: 'threejs',
    name: 'Three.js',
    level: 'learning',
    note: 'Learning it on this site right now. Ask me again in a month.',
  },
]

export const toolCategories: readonly ToolCategory[] = [
  { name: 'Writing', scope: 'languages & frameworks', tools: ['HTML', 'CSS', 'JavaScript', 'Vue 3', 'Python'] },
  { name: 'Building', scope: 'build & styling', tools: ['Vite', 'Tailwind CSS'] },
  { name: 'Shipping', scope: 'hosting', tools: ['Vercel'] },
]

export const chapters: readonly Chapter[] = [
  { id: 'cover', label: 'Cover', theme: 'light' },
  { id: 'volumes', label: 'Volumes 01–06', theme: 'light' },
  { id: 'about', label: 'Dossier', theme: 'light' },
  { id: 'skills', label: 'Skills', theme: 'light' },
  { id: 'overlook', label: 'Overlook', theme: 'dark' },
  { id: 'contact', label: 'Colophon', theme: 'dark' },
]

const PORTRAITS = '/images/portraits'

export const portraits = {
  seated: {
    png: `${PORTRAITS}/aaliyan-seated-cutout.png`,
    webp: `${PORTRAITS}/aaliyan-seated-cutout.webp`,
    depth: `${PORTRAITS}/aaliyan-seated-depth.png`,
  },
  standing: {
    png: `${PORTRAITS}/aaliyan-standing-cutout.png`,
    webp: `${PORTRAITS}/aaliyan-standing-cutout.webp`,
  },
  overlook: {
    png: `${PORTRAITS}/aaliyan-overlook-cutout.png`,
    webp: `${PORTRAITS}/aaliyan-overlook-cutout.webp`,
    nightPlate: `${PORTRAITS}/islamabad-night-plate.webp`,
  },
  contactSheet: [
    `${PORTRAITS}/contact-01.webp`,
    `${PORTRAITS}/contact-02.webp`,
    `${PORTRAITS}/contact-03.webp`,
    `${PORTRAITS}/contact-04.webp`,
    `${PORTRAITS}/contact-05.webp`,
    `${PORTRAITS}/contact-06.webp`,
  ],
} as const
