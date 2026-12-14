# Aaliyan Amjad — Personal Profile & Portfolio

Standalone reference. Facts are verbatim from the portfolio's source data unless marked otherwise. Nothing here is invented; where a field was not provided, it is omitted.

---

## 1. Identity & Contact

| Field | Value |
|---|---|
| Full name | Aaliyan Amjad |
| Short name | Aaliyan |
| Headline / pitch | I build web pages that stay readable. |
| Standing | First-semester CS student at Air University. |
| Role | Software Engineer, Sideline Technologies (PVT) LTD |
| Availability | Not actively looking, but open to work. |
| Location | Islamabad, Pakistan (on-site work) |
| Time zone | Asia/Karachi (PKT, UTC+5) |
| Email | aaliyanamjad6663@gmail.com |
| Phone | Not provided |
| Website | https://aaliyan.vercel.app/ |
| Résumé (web) | https://aaliyan.vercel.app/resume |
| Résumé (PDF) | https://aaliyan.vercel.app/resume.pdf |
| GitHub | https://github.com/aaliyann-exe |
| LinkedIn | https://www.linkedin.com/in/aaliyan-amjad/ |
| X / Twitter | Not provided |

Contact notes, as written:
- Email: "Best for anything that wants a reply. I answer within a day."
- GitHub: "Everything I have built, including what did not work out."
- LinkedIn: "If that is where your hiring lives."

Seeking-status sentence (use verbatim wherever availability is stated): "Not actively looking, but open to work."

---

## 2. About / Bio

**Summary line:** I build web pages that stay readable. First-semester CS student at Air University.

**Bio (three paragraphs, verbatim):**

> I am a first-semester computer science student, and I have been programming as a hobby since September 2022. Most of what I know arrived the same way: pick something I wanted to exist, start it badly, then rewrite it once I understood what I had actually built.
>
> Three of the projects here are my own: a set of learning roadmaps for people starting out in programming, a storefront for a custom crochet business, and this site. The other three are client sites I worked on as part of the team at Sideline Technologies, where I was a software engineering intern from December 2025 to September 2026. Since September 2026 I have been a software engineer there, working in the daytime in parallel with my evening BS Computer Science classes at Air University, which started in August 2026.
>
> The part of the web I care about is the part closest to the reader: layout, type, the moment a page stops looking like a wireframe. This site is the argument for that. Every word in this site is real text you can select, search, and translate.

**Approach / philosophy (drawn from the bio and project notes):**
- Learns by building something he wants to exist, then rewriting it once he understands it.
- Cares most about layout, typography, and the reader-facing end of the web.
- Treats accessibility as checkable work: keyboard order, contrast, semantics.
- Writes labels before layout when the person using the thing is not him.

**Personal worlds** (source order):
- **Coffee:** Slow pour, short pause. Something warm beside the keyboard while a stubborn bug waits its turn.
- **Minecraft:** One block, then the next. A flat patch of ground, a rough plan, and the freedom to tear it down and build it better.
- **Blender:** Start with the default cube. Vertices, lights and camera angles: the same patience as layout, with one more axis.
- **Anime:** One more episode. Bold framing, held silences and openings worth not skipping.
- **Perfumes:** The part a screen cannot carry. Top notes leave first. What stays on the collar an hour later is the real answer.
- **Music:** Hit play and stay a while. A steady loop to work to. The control here is the same one as the deck.

The site's live music and GitHub-activity panels are runtime feeds and are not personal facts; they are not recorded here.

---

## 3. Experience & Education

### Experience

**Software Engineer — Sideline Technologies (PVT) LTD**
- Type: Islamabad, on-site
- Dates: September 2026 – Present
- Note: Daytime engineering at Sideline Technologies, in parallel with evening classes at Air University.

**Software Engineering Intern — Sideline Technologies (PVT) LTD**
- Type: Internship · Islamabad, on-site
- Dates: December 2025 – September 2026
- Note: Front-end work on client websites, as part of the team. Three of them are projects 04 to 06 (Ruggedyann, Alluring Rugs, World Life Education Centre).

Total experience entries: **2**

### Education

**BS Computer Science — Air University**
- Dates: August 2026 – Present
- Note: First semester, evening programme.

Certifications: None listed.

---

## 4. Projects / Selected Work

Six projects. Projects 01–03 are personal; 04–06 are client work at Sideline Technologies, built by a team, with Aaliyan's own part stated.

### 01 — Coding Survival Roadmap
- Year: 2025 · Role: Solo
- Blurb: Structured learning roadmaps for people starting out, written by someone who was recently stuck on all of it.
- Description:
  1. Every roadmap I found while learning to code was a list of technologies with arrows between them. None of them said how long a step takes, what it feels like to be four days into something that should have taken an hour, or which parts you are allowed to skip for now. This is my attempt at the one I wanted.
  2. It is a set of ordered paths. You pick roughly where you are, and it gives you the next thing to learn along with a reason that thing comes next. The content is structured data rather than pages of prose, so a path can be reordered or extended without opening a component.
  3. The hard part was not the code. It was deciding what to leave out. A roadmap that lists everything is a search engine with extra steps, and the whole value is in the cutting.
- What I would do differently: I built the whole path structure before I had written a single step of content, so the shape came from what was easy to model rather than from what a beginner actually needs next. If I started again I would write six real steps first and let the data structure be whatever those six turned out to need.
- Tech: Vue 3, Vite, Tailwind CSS, Vercel
- Links: Live site — https://coding-survival-roadmap.vercel.app · Source — https://github.com/aaliyann-exe/coding-survival-roadmap

### 02 — Zeen Crochet
- Year: 2025 · Role: Solo, built for a client
- Blurb: A storefront for a custom crochet business, built around the photographs and one question.
- Description:
  1. Zeen makes crochet to order. The work was already good. What was missing was somewhere to send people that was not a folder of photos and a series of messages explaining what was available.
  2. So the storefront is built around two things: the photographs, at the size they deserve, and one question, which is what do you want made and how do you ask for it. The pieces are data rather than markup, so adding one is an edit to a single file.
  3. It is the first thing I built where the person using it was not me. That changed how much of it I was allowed to find obvious, and it is the reason I now write the labels before I write the layout.
- What I would do differently: The photographs are loaded at full size and then scaled down in CSS, which is fine on my laptop and not fine on a phone with two bars of signal — which is most of the people it is for. I would size them properly before I did anything else to it, and I would have noticed sooner if I had opened it anywhere but at my desk.
- Tech: Vue 3, Vite, Tailwind CSS, Vercel
- Links: Live site — https://zeen-crochet.vercel.app

### 03 — This Site
- Year: 2026 · Role: Solo, directing an AI coding agent
- Blurb: The portfolio you are reading: an interactive dark-mode WebGL and typographic portfolio where every word is still real text.
- Description:
  1. I wanted a portfolio that felt like a place, and I wanted the 3D to be the kind you could take away without losing anything. So the words are ordinary page content, the landscapes are layers moving behind and in front of them, and the scene reads how far you have scrolled instead of taking the scroll away from you. With reduced motion switched on, the layers hold still and the page reads like any other.
  2. I built it by writing a long brief and directing an AI coding agent through it one phase at a time. Most of my job turned out to be deciding what counted as finished: every phase had to leave a site someone could be sent, and every claim in the build notes had to come from a real browser rather than from reading the code.
  3. That second rule exists because of a bug. For four phases, fourteen of the fifteen section links on the 3D version moved the page zero pixels, and every test passed. The tests checked that the links existed and pointed at the right place. None of them pressed one.
- What I would do differently: I trusted one browser engine for too long. The 3D stage was blank in WebKit for most of a phase while every check that read the page's structure stayed green, and it was a screenshot that caught it. I would look at the page in a second browser on the first day, before trusting any number about it.
- Tech: Vue 3, Three.js, Tailwind CSS, Playwright, Vercel
- Links: None (this project is the site itself).

### 04 — Ruggedyann (client work, Sideline Technologies)
- Year: 2026 · Role: Part of the team at Sideline Technologies
- Blurb: A storefront for designer area rugs from Calvin Klein, DKNY and Nourison, with more than ten thousand of them in every size.
- His part: I worked on its pages, the product export, form logic, variable products, SEO and optimisation.
- Tech: WordPress, WooCommerce, Elementor
- Links: Live site — https://ruggedyann.com/

### 05 — Alluring Rugs (client work, Sideline Technologies)
- Year: 2026 · Role: Part of the team at Sideline Technologies
- Blurb: A storefront for made-to-measure rugs: pick a shape, enter the size to the inch, and the price updates as you type.
- His part: I worked on its pages, the product export, form logic, two custom plugins, SEO and optimisation.
- Tech: WordPress, WooCommerce, Elementor
- Links: Live site — https://alluringrugs.com/

### 06 — World Life Education Centre (client work, Sideline Technologies)
- Year: 2026 · Role: Part of the team at Sideline Technologies
- Blurb: The website of an accredited private high school in Ontario: its programs, admissions and community.
- His part: I built its home, open house, programs, contact and extracurricular activities pages.
- Tech: Vue, Vite
- Links: Live site — https://www.worldlifeedu.ca/

**Project totals:** 6 (3 personal, 3 client). Live sites: 5. Public repositories: 1.

---

## 5. Skills & Tech Stack

### Skills with self-rated level (level words are the site's scale: learning / working in it / comfortable)

| Skill | Level | Note |
|---|---|---|
| HTML and CSS | comfortable | Where I am steadiest. Layout, type, and grids. |
| JavaScript | working in it | Fine until it goes asynchronous, at which point I slow down and read it twice. |
| Vue 3 | working in it | All three of my own projects are built in it. Composition API and script setup throughout. |
| Accessibility | working in it | Keyboard order, contrast, semantics. The parts you can actually check. |
| Python | working in it | Coursework and small scripts that save me twenty minutes each. |
| Three.js | learning | Learning it on this site right now. Ask me again in a month. |

### Tools by category

- **Writing (languages & frameworks):** HTML, CSS, JavaScript, Vue 3, Python
- **Building (build & styling):** Vite, Tailwind CSS
- **Shipping (hosting):** Vercel

### Also used in client and project work (from project data)
- WordPress, WooCommerce, Elementor (client storefronts)
- Three.js, Playwright (This Site)

Design & typography: layout and type are stated as core interests; no specific design tools are listed.

Total: 6 rated skills · 3 tool categories · 8 distinct listed technologies (HTML, CSS, JavaScript, Vue 3, Python, Vite, Tailwind CSS, Vercel) plus 4 project-specific (Three.js, Playwright, WordPress/WooCommerce/Elementor) and Vue/Vite on client work.

---

## 6. Links Summary

**Personal & professional**
- Website: https://aaliyan.vercel.app/
- Résumé (web): https://aaliyan.vercel.app/resume
- Résumé (PDF): https://aaliyan.vercel.app/resume.pdf
- GitHub: https://github.com/aaliyann-exe
- LinkedIn: https://www.linkedin.com/in/aaliyan-amjad/
- Email: mailto:aaliyanamjad6663@gmail.com

**Projects**
- Coding Survival Roadmap (live): https://coding-survival-roadmap.vercel.app
- Coding Survival Roadmap (source): https://github.com/aaliyann-exe/coding-survival-roadmap
- Zeen Crochet (live): https://zeen-crochet.vercel.app
- Ruggedyann (live, client): https://ruggedyann.com/
- Alluring Rugs (live, client): https://alluringrugs.com/
- World Life Education Centre (live, client): https://www.worldlifeedu.ca/

Total distinct links: 12 (5 personal/professional, 6 project, 1 email).
