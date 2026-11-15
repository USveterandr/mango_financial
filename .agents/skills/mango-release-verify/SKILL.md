---
name: mango-release-verify
description: "Run Mango's pre-release verification across TypeScript, Vite production build, PWA icon assets, and Cloudflare Worker / Capacitor sync. Use before committing, pushing to main, or deploying Mango. Do not use during rapid mid-edit prototyping."
---

# Mango Release Verification

## Overview

Mango ships simultaneously as a Vite PWA (`npm run build`), a Cloudflare Worker (`npm run deploy`), and a Capacitor Android app (`npm run cap:sync`). Running a consistent verification pass prevents broken builds, missing PWA assets, and Express/Worker drift.

## When to Use

- Use before committing or pushing changes to `main`.
- Use before running `npm run deploy` or `npm run cap:sync`.
- Do not use after trivial comment-only or documentation-only edits.

## Workflow

1. **Type check:** Run `npm run lint` (`tsc --noEmit`). Fix any errors in `src/` or `worker/index.ts`.
2. **Production build:** Run `npm run build` (`vite build`) and confirm `dist/` builds cleanly without missing asset warnings.
3. **PWA asset check:** Confirm all files listed in `vite.config.ts` `includeAssets` exist in `public/`:
   - `public/favicon.svg`
   - `public/icon.svg`
   - `public/apple-touch-icon.png`
   - `public/icon-192.png`
   - `public/icon-512.png`
   - `public/icon-maskable-512.png`
4. **Backend parity check:** If `/api/*` routes were modified in `server.ts`, verify `worker/index.ts` has matching behavior, status codes, and environment variable handling.
5. **Mobile sync (if web UI changed):** Run `npm run cap:sync` when preparing an Android release.

## Error Handling

- If `npm run lint` fails because `node_modules` is missing in a fresh clone, run `npm install` first and re-run `npm run lint`.
- Never bypass failing type checks by adding `@ts-ignore` or `any` casts.

## Example

```bash
npm run lint && npm run build
```
