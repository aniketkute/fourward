# FOURWARD — Design & Build Spec

Status: Direction confirmed (Luxury Production House). This is the implementation spec for Claude Code (or any dev) to build the site against. No code lives in this file — it's the contract the code should follow.

Stack: Angular (standalone components, signals), Three.js for 3D, SCSS. No React/R3F/Drei.

Reference: `FOURWARD_Strategy_Phase1.docx` in this folder covers the market research, no-portfolio strategy, and the case for this direction. This file picks up from "direction selected" and defines what to actually build.

---

## 1. Design Tokens

Put these in `src/styles.scss` as CSS custom properties — every component reads from these, nothing hardcodes a color or font size.

```css
:root {
  /* Color */
  --color-bg: #171411;
  --color-bg-elevated: #221e19;
  --color-surface: #2c2620;
  --color-accent: #b8763e;        /* primary accent — CTAs, key numerals, hover */
  --color-accent-soft: rgba(184, 118, 62, 0.18);
  --color-accent-secondary: #7a6a52;
  --color-text-primary: #ede6dc;
  --color-text-secondary: #a89c8c;
  --color-text-tertiary: #6b6258;
  --color-border: #34302a;
  --color-error: #c0533f;

  /* Typography */
  --font-display: 'Fraunces', Georgia, serif;      /* headlines, hero statements */
  --font-body: 'General Sans', 'Inter', sans-serif; /* body copy */
  --font-mono: 'JetBrains Mono', monospace;         /* labels, tags, case credits */

  --fs-display-xl: clamp(3rem, 8vw, 7rem);
  --fs-display-l: clamp(2.25rem, 5vw, 4.5rem);
  --fs-h1: clamp(1.75rem, 3.2vw, 2.75rem);
  --fs-h2: clamp(1.375rem, 2.2vw, 1.875rem);
  --fs-body-l: 1.125rem;
  --fs-body: 1rem;
  --fs-caption: 0.8125rem;
  --fs-label: 0.75rem;

  /* Spacing / layout */
  --section-padding-y: clamp(80px, 12vw, 160px);
  --container-max: 1280px;
  --container-pad: clamp(24px, 6vw, 64px);

  /* Motion */
  --ease-cinematic: cubic-bezier(0.16, 1, 0.3, 1);
  --duration-base: 0.6s;
}
```

Rules:
- Never use pure black (`#000`) — background is warm espresso (`#171411`), never cool/blue-black.
- Accent color (`#b8763e`) is reserved for true actions and key moments — CTAs, hover states, important numerals. If more than ~15% of a screen is accent-colored, it's overused.
- Respect `prefers-reduced-motion` globally — disable scroll-linked animation and the film-grain overlay animation for users who request it.

## 2. Typography Usage

| Use | Font | Notes |
|---|---|---|
| Hero statements, section H1/H2 | Fraunces (display serif) | Large sizes, tight tracking. Carries the "cinematic gravity." |
| Body copy, nav, buttons | General Sans (or Inter fallback) | Readable on dark backgrounds — never below 16px for body text. |
| Labels, tags, case credits, numerals | JetBrains Mono | Uppercase, tracked out (`letter-spacing: 0.18em`), small size — reinforces "production log" feel. |

## 3. Signature Motion Element

The one "wow" moment for this direction: a **film-reel transition** between major homepage sections — a brief grain/flicker/light-leak effect triggered on scroll, like a film projector changing reels. Implement as a CSS/Canvas overlay triggered by an Intersection Observer per section, not a heavy WebGL effect — keep it cheap.

Secondary touch: a persistent low-opacity grain texture overlay (`.grain-overlay`, already defined as an SVG noise filter) across the whole site, `mix-blend-mode: overlay`, ~4–5% opacity. This is what makes flat dark sections feel like film stock instead of a generic dark-mode UI.

## 4. 3D Strategy (Three.js)

**Scope decision (updated): 3D runs throughout the site, not just the hero.** This is a deliberate scope increase over the original hero-only plan — it raises build complexity and mobile performance risk, and that tradeoff has been accepted in exchange for a more immersive, fully-3D feel across pages.

**Where 3D is used:**
- **Hero (home):** the anchor moment — a slow-moving abstract light/particle field behind the headline, warm bronze/amber particles drifting in dark space, subtle cursor-reactive parallax (not full camera navigation).
- **Section transitions (home):** the film-reel transition (section 3) is upgraded from a CSS/Canvas overlay to a lightweight WebGL effect (grain/flicker/light-leak as a shader pass) reusing the same renderer/context as the hero rather than spinning up a second one.
- **Services overview:** service cards get a subtle 3D tilt/depth response to cursor or scroll (e.g. layered planes with parallax depth), not full 3D models — keep geometry trivial.
- **Lab grid (`/lab`) and homepage lab-teaser:** work items render on a 3D-feeling grid — depth-staggered cards, subtle perspective shift on scroll — driven by the same `WorkItem[]` data model in section 7. No 3D model assets needed; depth is achieved via CSS 3D transforms layered with the Three.js background where relevant, to avoid loading heavy geometry per item.
- **About page:** optional ambient 3D background (reuse hero's particle system with different params) behind the founders/philosophy content, kept decorative and non-distracting from text.
- **Contact page:** keep this one closer to flat — the priority here is conversion (WhatsApp CTA), not spectacle. A subtle ambient background is fine; no interactive 3D that could distract from the CTA.

**Angular integration pattern:** Service-based, shared across the whole app — not per-page instances.
- `core/services/three-scene.service.ts` owns a **single** renderer/WebGL context for the entire app lifetime, with the ability to register/unregister multiple "scenes" (hero particles, transition shader, services depth layer, lab grid, about ambient) so we're not creating and tearing down a new WebGL context on every route change. This is the single biggest performance lever for full-site 3D — one context, many lightweight scene configs.
- Each page's 3D need gets a thin canvas-host component (e.g. `HeroCanvasComponent`, `LabCanvasComponent`) that calls the shared service in `ngAfterViewInit` to register its scene config, and calls the service's unregister/`dispose()` path in `ngOnDestroy`. No Three.js logic lives in components themselves.
- Always dispose geometry, materials, and textures on unregister — across multiple pages this matters far more than a single hero ever did, since leaks compound as users navigate.

**Degradation strategy (now critical, not optional):**
- Detect `prefers-reduced-motion` and low-end devices (`navigator.hardwareConcurrency < 4` or no WebGL2 support) → fall back to static gradient/grain backgrounds **on every page**, not just the hero. No error, no blank space.
- Cap pixel ratio at 1.5 everywhere.
- Pause whichever scene is active via IntersectionObserver/route-visibility — only the scene for the currently visible page section should ever be animating.
- Mobile: consider reducing particle counts and disabling the services/lab depth effects (keep them CSS-transform-only on mobile) while keeping the hero treatment, if a single performance budget can't cover all pages at full fidelity on a mid-range phone. Decide this per-page during build based on actual profiling, not guesswork.

**Performance budget:** Total 3D-related JS+asset weight across the site must stay under ~600KB gzipped (raised from 400KB hero-only to account for shared engine code reused across pages — the marginal cost per additional scene should be small since the renderer is shared). Must hit 60fps on a mid-range Android phone for the hero at minimum; other pages should degrade gracefully (lower particle count, CSS-only fallback) rather than miss frame budget. If full-fidelity 3D on a given page can't hit 60fps on mid-range mobile after reasonable optimization, that page ships with the static/CSS fallback there while desktop keeps full 3D — this is an acceptable per-page tradeoff, not a failure.

## 5. Site Architecture

```
/                 Home
/services         Services (overview + anchors to detail sections)
/about            About — founders, philosophy
/lab              Concept Lab (the no-portfolio section — see strategy doc Section 2.3)
/contact          Contact / discovery call booking + WhatsApp CTA
```

Keep it to these 5 routes at launch. Don't build individual service detail pages yet — anchor sections within `/services` are enough until there's enough content to justify separate URLs.

**Navigation:** Fixed header, transparent-to-opaque gradient on scroll, mobile slide-in menu. Primary CTA ("Start a project" → WhatsApp) always visible in the nav, not buried in a menu.

**Routing:** All routes lazy-loaded via `loadComponent` — no eagerly-loaded feature modules. This matters for the hero 3D bundle especially: nothing 3D-related should load until the home route loads.

## 6. Component Architecture

```
src/app/
  core/
    services/
      three-scene.service.ts
  shared/
    components/
      nav/
      footer/
      btn/              (primary/ghost button, single source of truth for CTA styling)
      section-label/    (the "01 — SERVICES"-style eyebrow label used at the top of every section)
  features/
    home/
      home.component.ts
      sections/
        hero/
        brand-statement/
        services-overview/
        how-we-work/
        why-fourward/
        lab-teaser/        (portfolio-replacement teaser, links to /lab)
        team/
        testimonials/      (empty-state aware — see below)
        cta/
    services/
    about/
    lab/
    contact/
```

Each section under `home/sections/` is its own standalone component — keeps `home.component.html` to a simple list of `<app-hero>`, `<app-brand-statement>`, etc., and makes it trivial to reorder or A/B test section order later.

**Testimonials component must be empty-state aware**: accept a `testimonials: Testimonial[]` input; if the array is empty, render a "first client stories landing soon" placeholder in the same visual system (not a blank gap, not hidden entirely) rather than the component silently disappearing. This is the one place the no-portfolio constraint touches the component API directly.

## 7. Content Model (for the Lab / future Portfolio)

Per the strategy doc's CMS guidance — model this in code now even before a real CMS exists, so swapping in real client work later is a data change, not a refactor:

```ts
interface WorkItem {
  id: string;
  type: 'concept' | 'client';
  title: string;
  summary: string;
  coverAsset: string;
  services: string[];
  year: number;
  featured: boolean;
  credit?: string; // client name (type: 'client') or collaborator credit (type: 'concept')
}
```

The homepage "lab teaser" and the `/lab` page both render from `WorkItem[]` filtered/sorted the same way — never build two separate templates for "concept work" vs. "client work."

## 8. Performance & Accessibility Targets

- LCP < 2.5s, CLS < 0.1, mobile load < 3s on 4G.
- `NgOptimizedImage` for every raster image; WebP/AVIF with fallback.
- `OnPush` change detection on every component by default.
- WCAG 2.1 AA: check color contrast specifically for `--color-text-secondary` (#a89c8c) on `--color-bg` (#171411) — verify with a contrast checker before shipping, warm dark-on-dark palettes can fail AA more easily than they look like they should.
- Respect `prefers-reduced-motion` everywhere motion is used, not just in the hero.

## 9. What's Deliberately Out of Scope at Launch

- No individual service detail pages (use anchors in `/services`).
- No CMS integration yet (hardcode `WorkItem[]` data, but shape it per the model above so swapping to a CMS later doesn't change templates).
- No multi-language/i18n.
- No full 3D model assets/geometry (no GLB/GLTF imports) — all 3D treatments above use primitive geometry (particles, planes, simple shaders), not modeled objects. Keeps load times and build complexity in check even with 3D spread across pages.

These can all be added later without restructuring, because the component and content-model decisions above were made with that in mind.
