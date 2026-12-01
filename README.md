# Yooyoung Jeon — UX/UI · Interaction Designer

**Live site: https://theblueyoung.github.io/portfolio_glass/**

An endless wall of jelly-glass project tiles, built with Next.js and Three.js (React Three Fiber) and a
custom glass shader. Drag, scroll or use the arrow keys to explore; click a tile to open its case study.

## Run locally

```bash
npm install
npm run dev
```

## Where things live

- `src/data/projects.ts` — project titles, copy and images
- `components/GlassGrid.tsx` — grid, glass shader and jelly motion
- `components/Portfolio.tsx` — HUD, contact button and case study modal
- `docs/reference-analysis.md` — interaction analysis and tuning parameters

Pushing to `main` rebuilds and publishes the site through GitHub Pages
(`.github/workflows/pages.yml`).
