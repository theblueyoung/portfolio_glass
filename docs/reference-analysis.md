# Infinite Liquid (Jelly) Glass — interaction analysis

Source: https://infinite-jelly-glass.shader.se/ (captured 2026-12-01). Findings come from the site's shipped
JS bundle (Next.js + React Three Fiber, WebGPU/TSL materials), not from screenshots alone. Values in
parentheses are the reference defaults; the prompts below stay portable.

## What the page is made of

| Layer | Reference implementation |
| --- | --- |
| Grid | 4:3 rounded tiles, `tileWidthRatio .2` (≈5 across on desktop), `gapRatio .045`, staggered rows, wrapped endlessly |
| Dome | tiles are laid on a sphere (`sphereRadius 5000`, `perspective 800`, both scaled by `max(w,h)/1728`), so the grid bows away at the edges |
| Jelly | one XPBD cloth (`192×128` particles, `12` substeps, viscosity `.88`, bending `.65`) spans every tile, so a push travels into the neighbours |
| Hover | a "paint" height field under the cursor (`radius 180px`, softness `.88`, strength `1.7`, fade `2.4s`) dents the glass |
| Drag | grid position follows the pointer through a critically damped spring (stiffness `116`, damping `16`, mass `.5`) + fling `.1`; the cloth gets a drag impulse around the grab point |
| Glass | superellipse bevel height (`bevelWidth .275`, power `8.4`, max slope `2.92`, thickness `206`), refraction with `ior 2.3`, strength `.41`, dispersion `.32` over 3 spectral samples, Fresnel F0 `.2`, studio HDR capped at `27%` mix, faint rim (`26px`, `.07`) |
| Intro | gap springs in from `3×` to `1×` on load |
| HUD | bottom-left mono caption, bottom-right glass capsule CTA |

## 1. Endless Staggered Glass Tile Wall On A Dome

![Idle dome grid](reference/reference-01-idle-dome-grid.jpg)

**Core idea:** an endless wall of rounded glass tiles, staggered like bricks, that reads as the inside of a
huge sphere. Tiles near the edges get smaller and tilt away.

**Technology:** one instanced mesh; per-instance cell index; wrap each tile centre in the vertex shader;
project flat grid coordinates onto a sphere before the camera projection.

**Implementation:** pick the tile width from the viewport (about a fifth of the width on desktop, roughly
half on portrait), keep 4:3, and keep the gap a small fraction of the tile width. Wrap with `mod()` inside a
window a few tiles bigger than what the dome shows, and derive content from the unwrapped cell so the
pattern never jumps. Treat flat x/y as arc length: yaw = x/R, pitch = y/R, then apply perspective.

**Interaction:** drag and wheel move the grid in both axes forever; release keeps momentum.

**Success:** no visible seams or popping; the dome curvature is noticeable at the edges but calm at the centre.

## 2. Cursor Jelly Wave Across Neighbouring Tiles

![Hover wave](reference/reference-02-hover-wave.jpg)

**Core idea:** the surface behaves like one sheet of jelly. Moving the cursor alone pushes the nearby
tiles and the push spreads to their neighbours as a wave, then settles with a few soft rebounds.

**Technology:** a physical field shared by all tiles (the reference uses a GPU cloth; a coarse screen-space
spring grid with neighbour coupling gives the same read for far less work).

**Implementation:** each field node stores displacement and a height dent; it is pulled home by an anchor
spring, coupled to its neighbours (Laplacian), and damped to an under-damped ratio so 2–3 swings remain.
Cursor velocity adds force in a soft radius; speed adds a height dent. Tiles sample the field to bend
their vertices; the glass shader subtracts the dent from its bevel height so highlights ripple too.

**Interaction:** cursor move = local wave; fast flicks = bigger wave; stillness = everything settles.

**Success:** the tile outlines and the image inside visibly bend together, never tear, and calm down in
about a second.

## 3. Drag As Grabbing The Cloth

![Drag](reference/reference-03-drag-cloth.jpg)

**Core idea:** dragging is grabbing the jelly sheet. The grid follows through a spring, and parts far from
the grab point trail behind, so tiles stretch and bulge before snapping back.

**Implementation:** keep a target offset for drag/wheel, ease the real offset to it with a critically damped
spring, add a fling on release. Feed the grid's velocity into the field, weighted by distance from the grab
point. Distinguish click from drag with a small movement threshold.

**Success:** the drag feels heavy and wet, not like a scroll list.

## 4. Convex Glass Bevel With Dispersion And Fresnel

![Bevel refraction](reference/reference-04-bevel-refraction.png)

**Core idea:** each tile is a thick glass slab: flat in the middle, a steep rounded bevel in the outer band.
The bevel magnifies and bends whatever is printed on the tile (image *and* type), splits colours at the
rim, and catches a bright studio reflection.

**Implementation:** height = thickness · (1 − tᵖ)^(1/p) with t running across the bevel band of a
rounded-rect SDF; normal from finite differences, slope clamped; refract the view ray with three IORs and
weight them into R, G and B; mix in an environment reflection by Schlick Fresnel with a cap so the content
stays readable; add a thin rim term. Bake the card face (cover image, meta line, divider, title, one-liner)
into a texture so text refracts with the image, and keep the type inside the flat safe area.

**Success:** the middle reads clearly; the edges look like real glass, not an outline.

## 5. Cursor-Driven Camera Tilt Over The Dome

![This build, cursor at the lower right](reference/build-05-tilt-bottom-right.jpg)
![This build, cursor at the upper left](reference/build-06-tilt-top-left.jpg)

**Core idea:** the whole wall leans as the cursor travels toward an edge or corner, as if the viewer
were peeking around the dome. Tiles at the far edge turn their bevels toward the light, so their
refraction and colour fringes get stronger exactly where the eye is drawn.

**Reference source:** the pointer position, normalised to −1…1 over the window, drives two motion values
through an over-damped spring (stiffness `80`, damping `18`, mass `.8`). Camera yaw = −x·`.05`, pitch =
y·`.05` rad; the camera orbits the dome's front point at `90%` of the perspective distance and keeps
looking at it.

**Implementation:** keep the projection's focal length fixed and move only the camera position on a small
orbit; recompute its right/up/forward basis each frame and project the dome through it. Per-pixel view
vectors must come from that camera so reflections and refraction shift with the tilt. Inverse-project
clicks through the same camera so picking stays exact. Widen the wrap window so a tilt never shows a seam.

**Success:** a slow, weighty lean with no overshoot; edges reveal more glass, the centre stays readable.

## 6. Slow, Viscous Wave Timing

**Core idea:** the gel should feel thick, like pudding or silicone: it answers the cursor a beat late,
travels outward tile by tile, rings about twice and settles.

**Implementation:** lower the anchor stiffness (≈0.7 Hz natural frequency), damp to ζ ≈ 0.3, lower the
neighbour coupling so the wave front visibly travels (a few hundred px/s), and smooth the pointer velocity
before it becomes force. Keep the height dent shallow so faces tilt rather than flare. Grid panning uses
a soft, slightly over-damped follow spring instead of a snappy one.

## Accessibility and performance notes

- The canvas is pointer-only, so provide a keyboard-reachable list of the same projects, and let arrow
  keys pan the grid.
- `prefers-reduced-motion`: keep the glass, drop the wave forces, the tilt and the intro spring.
- Cap DPR around 1.5–2 (every pixel refracts, so the pass is fill-rate bound), keep the field coarse
  (≈16px cells, ~0.4ms of CPU per frame), and draw every tile in one instanced call plus one shadow call.
- Remote photos must be served with CORS (`crossOrigin = "anonymous"`) or the texture upload fails;
  keep a local fallback per tile.

## 7. Idle Ripple Around The Cursor (added in this build)

The reference only reacts to motion. This build layers three things so the surface never freezes:
an **ambient swell** over the whole screen (time only), a **cursor ripple** around the pointer, and the
**motion field** pushed by cursor velocity. Source: `components/GlassGrid.tsx` (`RIPPLE` chunk, `VERT`,
`FRAG`, the `Grid` frame loop) and its `DEFAULTS` object, which feeds both the Leva sliders and the
initial uniforms.

**Ambient swell (always on).** `ambient(s) = uAmbA · (0.55·sin(d₁·s·K + 2T) + 0.35·sin(d₂·s·0.72K + 1.4T + 1.3)
+ 0.25·sin(d₃·s·1.37K − 2.6T + 2.1))`, three slow travelling sines in different directions.
`uAmbA = tileH × 0.012 × waveIntensity`, `K = uAmbK = 2π / (tileW × 2.6)`, `T = uAmbT`, integrated as
`dt × waveSpeed`. It never reads the cursor, so a still mouse still shows a gently breathing wall
(reduced motion slows it to 25% instead of stopping it). The glass surface rides on
`wave(s) = ambient(s) + ripple(s)`; tiles also sway along `∇wave` by `tileW × 0.3 × jellyDeform`.

**Shared space.** Cursor (`uMouse`), jelly field (`uField`) and shader (`vScreen`, `vCenter`) all use CSS
px from the canvas centre, y up, measured against the canvas's own rect, so the epicentre always sits
under the pointer. No separate normalisation step exists to drift out of sync.

**Wave shape** — `ripple(s) = uWaveA · uMouseAmp · env(r) · sin(r · uWaveK − uSweep)`, with
`r = |s − uMouse|`:

| Uniform | Value (default) | Meaning |
| --- | --- | --- |
| `uWaveA` | `tileH × 0.03 × waveIntensity` | cursor-ripple crest height in px |
| `uWaveK` | `2π / (tileW × 1.8)` | wavelength ≈ 1.8 tiles: broad, gentle ridges |
| `uWaveR` | `tileW × 2` | Gaussian reach; `env = exp(−r²/R²) · smoothstep(0, 0.18R, r)` is zero at the cursor |
| `uSweep` | integrated `waveSpeed × (0.52 + 0.99 · cos(0.3 t))` rad/s | phase rate swings ≈ −0.5…+1.5, so rings drift out, ease off and roll back in |
| `uMouseAmp` | `presence × (0.45 + boost)` | presence eases 0 → 1 at 2.5/s while a mouse is over the page; `boost = min(speed / 900, 1.5)` rises at 6/s when the mouse moves and falls at `jellyDamping × 0.25` per second (12 → ≈3/s), so the extra swell settles but the resting ripple and the ambient swell stay |

**Smooth convex bend, not a face ripple.** Each tile mostly follows `wave` at its *centre*
(`vCenter`, projected through the same dome and camera as its vertices):

- Vertices move by `0.7 · ripple(vCenter) + 0.3 · ripple(vScreen)` along the direction away from the
  cursor, × `0.45 × jellyDeform`, so outlines bow as a whole instead of kinking.
- The glass height adds `0.7 · bend + 0.3 · wave(local)`, where
  `bend = h₀ · (1 − ½|q|²) + ∇h₀ · p` (`h₀ = wave(vCenter)`, `∇h₀ = waveGrad(vCenter)`, `q` the
  tile-normalised position). Each slab gets a gentle crown and a whole-tile tilt toward the crest, so
  highlights, refraction and the RGB split slide across it smoothly.

**Motion response (calmer, ≈40%).** Cursor velocity forces into the field: sideways `0.2 × v`
(was `0.5`), height dent `0.04 × |v|` (was `0.1`); clamps `tileW × 0.12` sideways and `thick × 0.15`
deep. Field springs: sideways channels use `jellyStiffness` / `jellyDamping` (defaults `18` / `12`,
ζ ≈ 1.4: the push glides back without rebounding); the dent channel uses `0.55 ×` stiffness and
`0.9 ×` damping. Only this motion layer settles to rest; the ambient swell keeps running.

**Live tuning (Leva, always visible, above the HUD, outside the drag surface).** Every value is read in
the frame loop, so a slider change reaches the uniforms / physics on the next frame.

| Folder | Control | Drives |
| --- | --- | --- |
| Wave | `waveIntensity` (3.0) | `uWaveA` (cursor ripple) and `uAmbA` (ambient swell) |
| Wave | `waveSpeed` (0.40) | rate of `uSweep` and of `uAmbT` |
| Jelly | `jellyStiffness` (18) | field anchor stiffness |
| Jelly | `jellyDamping` (12.0) | field damping, and how fast the motion boost fades |
| Jelly | `jellyDeform` (2.50) | `uJelly`: vertex displacement from the field, the ripple and the swell |
| Glass | `glassRefraction` (0.20) | `uRefract` |
| Glass | `chromaticAberration` (0.00) | `uDisp` (IOR spread across R, G, B) |
| Glass | `ior` (3.00), `faceReflection` (0.00), `edgeReflection` (1.00), `highlight` (2) | `uIor`, `uEnvFace`, `uEnvEdge`, `uSpec` |
| View | `tilt` (1) | camera yaw/pitch scale |

`prefers-reduced-motion` zeroes the cursor ripple, the field forces and the tilt, and slows the ambient
swell to 25%; the glass stays.
