# OUTLIER

> *Everyone sees the obvious. Can you spot what doesn't belong?*

OUTLIER is a tactile, mobile-first casual puzzle game of visual perception, logical reasoning, and numerical pattern discovery.

## Challenge Families

- **SEE** — Shapes, symmetry, dot patterns, ring order, depth occlusion, and motion direction.
- **THINK** — Word relationships, palindromes, phonetics, letter structure, and conceptual reasoning.
- **CRACK** — Parity, perfect squares, primes, digit sums, equivalent ratios, and value invariants.

## Tech Stack

- **React 19 + TypeScript + Vite 6 + Tailwind CSS v4**
- **Framer Motion** for responsive micro-interactions (with full `prefers-reduced-motion` + in-app Reduce Motion support)
- **Web Audio API** synthesized feedback & optional mobile haptics (100% offline-capable)
- **Capacitor-ready** configuration (`capacitor.config.ts`) for Android packaging
- **Vitest** automated puzzle engine & content integrity tests

## Local Development

```bash
bun install
bun run dev
```

## Testing & Production Build

```bash
bun run test
bun run build
npm start
```
