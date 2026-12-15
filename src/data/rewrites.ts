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
      body: 'The whole path structure was built before a single step of content existed, so its shape came from what was easy to model, not from what a beginner needs next.',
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
      body: 'Photographs load at full size and are scaled down in CSS. Fine on a laptop, not fine on a phone with two bars of signal, which is most of the people it is for.',
    },
    rewrite: {
      label: 'Rewrite',
      body: 'Size the photographs properly before anything else, and check the site somewhere other than the desk it was built at.',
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
      body: 'Every claim in the build notes has to come from a real browser rather than from reading the code, and every phase has to leave a site someone could be sent.',
    },
    status: 'shipped',
  },
]

export const rewriteFor = (slug: string | undefined) => REWRITES.find((r) => r.slug === slug)
