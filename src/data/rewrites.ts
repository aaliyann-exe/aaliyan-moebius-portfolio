/**
 * "First draft -> rewrite" pairs for the three personal projects.
 * Every line is paraphrased from portfolio.ts / content.md; `status` says whether the
 * rewrite shipped or is the stated plan from "What I would do differently".
 */
export interface RewriteEntry {
  slug: 'coding-survival-roadmap' | 'zeen-crochet' | 'this-site'
  aspect: string
  draft: { label: string; body: string }
  rewrite: { label: string; body: string }
  status: 'shipped' | 'planned'
}

export const REWRITES: readonly RewriteEntry[] = [
  {
    slug: 'coding-survival-roadmap',
    aspect: 'Data model',
    draft: {
      label: 'First draft',
      body: 'I designed the path structure before writing a lesson. I had to fit each step into a model I had never tried with a beginner.',
    },
    rewrite: {
      label: 'Rewrite',
      body: 'Write six real steps first and let the data structure be whatever those six need. Paths stay structured data, so they can be reordered or extended without opening a component.',
    },
    status: 'planned',
  },
  {
    slug: 'zeen-crochet',
    aspect: 'Images on a phone',
    draft: {
      label: 'First draft',
      body: 'Phones download the full-size photos even when CSS displays them at a smaller size. I missed the delay on my laptop.',
    },
    rewrite: {
      label: 'Rewrite',
      body: 'I would send smaller photos to phones and check the page on a slow connection.',
    },
    status: 'planned',
  },
  {
    slug: 'this-site',
    aspect: 'What counts as finished',
    draft: {
      label: 'First draft',
      body: 'Tests checked that the section links existed and pointed at the right place. For four phases, fourteen of fifteen links on the 3D version moved the page zero pixels, and every test passed.',
    },
    rewrite: {
      label: 'Rewrite',
      body: 'I verify the build notes in a browser. Each phase ends with a working site I can share.',
    },
    status: 'shipped',
  },
]

export const rewriteFor = (slug: string | undefined) => REWRITES.find((r) => r.slug === slug)
