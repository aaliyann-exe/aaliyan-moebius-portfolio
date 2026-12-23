# Aaliyan Amjad — Personal Profile & Portfolio

Standalone reference. Facts are verbatim from the portfolio's source data unless marked otherwise. Nothing here is invented; where a field was not provided, it is omitted.

---

## 1. Identity & Contact

| Field | Value |
|---|---|
| Full name | Aaliyan Amjad |
| Short name | Aaliyan |
| Headline | I build web pages that stay readable. |
| Pitch | I build online stores, school websites and interactive pages like this one. |
| Standing | First-semester CS student at Air University. |
| Role | Software Engineer, Sideline Technologies (PVT) LTD |
| Availability | Open to full-time roles, internships and freelance work. |
| Location | Islamabad, Pakistan (on-site and remote) |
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
- Email: "I reply to email within a day."
- GitHub: "Everything I have built, including what did not work out."
- LinkedIn: "Message me here about a role."

Availability sentence (use verbatim wherever availability is stated): "Open to full-time roles, internships and freelance work."

---

## 2. About / Bio

**Summary line:** I build web pages that stay readable. First-semester CS student at Air University.

**Bio (3 paragraphs, verbatim):**

> I started programming for fun in September 2022. I learned most of what I know by rewriting early versions of things I wanted to use.
>
> The coding roadmaps and crochet storefront are personal projects, as is this portfolio. I worked on the three client sites with the team at Sideline Technologies. I interned there from December 2025 to September 2026, when I became a software engineer. I work there during the day. I started my BS in Computer Science at Air University in August 2026 and attend first-semester classes in the evenings.
>
> I spend most of my time on layout and type. Even over a 3D scene, you can select a word on this page. Browser search and translation work on it too.

**Principles** (verbatim):
- I usually understand a project better once I have rewritten it.
- I pay close attention to how a page reads.
- I test keyboard navigation and check the contrast. I also check that the markup describes each control.
- I write the labels before laying out a page for someone else.

**Personal worlds** (source order):
- **Coffee:** Pour-over coffee. I keep a cup by the keyboard when I am debugging.
- **Minecraft:** Building on flat ground. I like having room to tear down a build and try a different plan.
- **Blender:** Start with the default cube. Moving the camera changes how the same arrangement of shapes looks.
- **Anime:** One more episode. I like scenes that hold a shot in silence. I usually watch the opening too.
- **Perfumes:** After the top notes fade. I check my collar an hour later to see how the scent has changed.
- **Music:** What I play while working. This card controls the same loop as the music deck.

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

Six projects. Projects 01–03 are personal; 04–06 are client work at Sideline Technologies, built by a team, with Aaliyan's part stated.

### 01 — Coding Survival Roadmap
- Year: 2025 · Role: Solo
- Blurb: Structured learning roadmaps for people starting out, written by someone who was recently stuck on all of it.
- Problem: When I was learning, the roadmaps I found connected technologies with arrows. I wanted to know whether four days on a supposedly hour-long step was normal. I also wanted to know what I could skip.
- Part: I worked alone, on both the lessons and the code.
- Decisions:
  1. The content is structured data rather than pages of prose, so a path can be reordered or extended without opening a component.
  2. Choosing what to leave out took the most time. A beginner should be able to pick the next lesson without researching every option first.
- Result: You pick roughly where you are, and it gives you the next thing to learn along with a reason that thing comes next. The site is live and the source is public.
- What I would do differently: I built the whole path structure before I had written a single step of content, so the shape came from what was easy to model rather than from what a beginner actually needs next. If I started again I would write six real steps first and let the data structure be whatever those six turned out to need.
- Tech: Vue 3, HTML, CSS, JavaScript, Vite, Tailwind CSS, Vercel
- Links: Live site: https://coding-survival-roadmap.vercel.app · Source: https://github.com/aaliyann-exe/coding-survival-roadmap

### 02 — Zeen Crochet
- Year: 2025 · Role: Solo, built for a client
- Blurb: A photo catalogue where customers can ask Zeen for a custom crochet piece.
- Problem: Zeen makes crochet pieces to order. Customers used to get a folder of photos and a series of messages explaining what was available.
- Part: I worked alone. This was my first project for someone else.
- Decisions:
  1. The pieces live in one catalogue file, so adding one takes a single edit.
  2. Labels I thought were obvious needed another pass, so now I write them before I lay out the page.
- Result: Customers can browse the photos and ask about a piece on the storefront.
- What I would do differently: Most customers browse on phones with a weak signal. CSS shrinks the photos on screen, but each phone still downloads the full-size file. I would resize the photos first and test on a phone away from my desk.
- Tech: Vue 3, HTML, CSS, JavaScript, Vite, Tailwind CSS, Vercel
- Links: Live site: https://zeen-crochet.vercel.app

### 03 — This Site
- Year: 2026 · Role: Solo, directing an AI coding agent
- Blurb: This portfolio uses WebGL for the scenery. The text sits in the page so you can select it.
- Problem: I wanted a portfolio that felt like a place, and I wanted the 3D to be the kind you could take away without losing anything.
- Part: I wrote a long brief and directed an AI coding agent through it one phase at a time. Most of my job turned out to be deciding what counted as finished.
- Decisions:
  1. The words are ordinary page content, and the landscapes are layers moving around them. With reduced motion switched on, the layers hold still and the page reads like any other.
  2. Every phase had to leave a site someone could be sent.
  3. Every claim in the build notes had to come from a real browser rather than from reading the code.
- Result: The browser rule came from a bug. For four phases, fourteen of the fifteen section links on the 3D version moved the page zero pixels, and every test passed. The tests checked that the links existed and pointed at the right place. None of them pressed one.
- What I would do differently: I trusted one browser engine for too long. The 3D stage was blank in WebKit for most of a phase while every check that read the page's structure stayed green, and it was a screenshot that caught it. I would look at the page in a second browser on the first day, before trusting any number about it.
- Tech: Vue 3, TypeScript, HTML, CSS, Three.js, Tailwind CSS, Playwright, Python, Vercel
- Links: None (this project is the site itself).

### 04 — Ruggedyann (client work, Sideline Technologies)
- Year: 2026 · Role: Part of the team at Sideline Technologies
- Blurb: A storefront for designer area rugs from Calvin Klein, DKNY and Nourison, with more than ten thousand of them in every size.
- My part: I worked on its pages, the product export, form logic, variable products, SEO and optimisation.
- Tech: WordPress, WooCommerce, Elementor
- Links: Live site: https://ruggedyann.com/

### 05 — Alluring Rugs (client work, Sideline Technologies)
- Year: 2026 · Role: Part of the team at Sideline Technologies
- Blurb: A storefront for made-to-measure rugs: pick a shape, enter the size to the inch, and the price updates as you type.
- My part: I worked on its pages, the product export, form logic, two custom plugins, SEO and optimisation.
- Tech: WordPress, WooCommerce, Elementor
- Links: Live site: https://alluringrugs.com/

### 06 — World Life Education Centre (client work, Sideline Technologies)
- Year: 2026 · Role: Part of the team at Sideline Technologies
- Blurb: Families can explore the programs at this accredited Ontario private high school. The site also covers admissions and school life.
- My part: I built its home, open house, programs, contact and extracurricular activities pages.
- Tech: Vue, HTML, CSS, JavaScript, Vite
- Links: Live site: https://www.worldlifeedu.ca/

**Project totals:** 6 (3 personal, 3 client). Live sites: 5. Public repositories: 1.

---

## 5. Skills & Tech Stack

### Skills with self-rated level (level words are the site's scale: learning / working in it / comfortable)

| Skill | Level | Note |
|---|---|---|
| HTML and CSS | comfortable | Where I am steadiest. Layout, type, and grids that hold their shape from a phone to a wide desktop. |
| JavaScript | working in it | Fine until it goes asynchronous, at which point I slow down and read it twice. |
| Vue 3 | working in it | All three of my own projects are built in it. Composition API and script setup throughout. |
| Accessibility | working in it | Keyboard order, contrast, semantics. The parts you can actually check. |
| Python | working in it | Coursework and small scripts that save me twenty minutes each. |
| Three.js | learning | Learning it on this site right now. Ask me again in a month. |

### Tools by category

- **Writing:** HTML, CSS, JavaScript, TypeScript, Vue 3, Python, C++, SQL / PostgreSQL, PHP
- **Building:** Vite, Tailwind CSS, Next.js, Node.js, REST APIs, Git
- **3D & Motion:** Three.js, Blender, GLSL Shaders, Figma
- **Client & QA:** WordPress, WooCommerce, Elementor, Playwright, Chrome DevTools, Core Web Vitals / SEO
- **Shipping:** Vercel, Docker, Linux / CLI, GitHub Actions, Cloudflare

Total: 6 rated skills, 5 tool categories, 30 listed tools.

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
