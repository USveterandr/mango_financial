# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

The self-employed household: freelancers, contractors, sole proprietors and people with side income on top of a job. Their income is irregular, nobody withholds their taxes, and their personal and business money are mixed. This is the primary audience and the one the product is designed for first.

Households on a regular paycheck, small businesses with staff, and people who earn or spend in both US dollars and Dominican pesos are served by existing features, but they are secondary audiences.

Changed on 2026-11-17 from individuals and households, after research on pain points and ability to pay.

## Product Purpose

Mango helps self-employed people see their personal and business money in one place, know how long they could run with no new income, and avoid a tax surprise. It is sold as a monthly subscription on its own website.

Open decision: what success means in measurable terms (for example trial-to-paid conversion or monthly active budgeters) has not been defined.

## Positioning

The Freedom Number: Mango tells a self-employed person how many months they could cover their household and business costs with no new income. That runway figure, together with an estimate of what to set aside for taxes, is the claim the product leads with.

Mango does not compete as accounting software. QuickBooks, FreshBooks, Wave and others own bookkeeping for accountants; Mango is the owner's view of their whole financial picture.

## Operating Context

- People add transactions by hand, by scanning receipts with a phone camera, or by uploading bank and credit-card statements.
- The app is used in the browser, installed as a web app on phones, and packaged for Android. The Android package wraps the website; it is not a separate native design.
- Billing runs through Stripe from the website. Every plan starts with a 7-day free trial.

## Capabilities and Constraints

Recorded from the code on 2026-11-16. Items here describe what exists, not what has been confirmed as strategy.

- Budgeting: transactions, monthly budgets, savings goals, subscriptions view, spending charts.
- Money tools: debt payoff planner, expense leak detector, savings automation planner, income stream mapper, impulse-buy blocker.
- Freedom Number and cash runway.
- Enrique, the AI assistant: insights, coaching and statement parsing.
- US tax tools: quarterly tax vault, tax calculator, 1099 generation, audit prep.
- Business features on higher plans: invoicing, clients, employees, departmental budgets.
- Dual-currency budgeting in US dollars and Dominican pesos.
- Plans: Solo Saver, Family Finance, Startup Sage, Enterprise Edge, plus a limited free plan. Prices live in `src/config/plans.ts`.

Gaps against competitors, recorded 2026-11-17:
- No bank connection; transactions come from manual entry, receipt scans and statement uploads.
- No double-entry bookkeeping or accountant handoff.
- Employee records exist, but there is no payroll processing.

Open decisions:
- Pricing: invoicing starts on Startup Sage ($29.97 a month), above several competitors and their free tiers.
- A Spanish version of the landing page has not been built.
- Promotions are being consolidated: the MANGO12 free-year offer, the in-app early-bird claim, and the 30% discount rules are not yet settled.

## Brand Commitments

- The name Mango and the current mango logo do not change.
- The AI assistant is named Enrique and keeps that name.
- Every screen ships in English and Spanish.
- US tax tools stay a core part of the product.
- Legal business name: Mango Budget Tracker.

## Evidence on Hand

- Legal pages: `public/privacy.html`, `public/terms.html`.
- Store assets: `play-store/` (icon, feature graphic, generated screenshots).
- Site summaries: `public/llms.txt`, `public/llms-full.txt`.

There are no customer testimonials, ratings, user counts, case studies or press on file. Future work must not invent them, and must not show scarcity or countdowns that are not backed by real data.

## Product Principles

1. The owner, not the accountant. Design for the self-employed person reading their own numbers, not for bookkeeping.
2. Lead with the Freedom Number. It is the reason to choose Mango, so it should be the easiest thing to find and understand.
3. Only say what is true. Offers, limits, counts and proof on any surface come from real data.
4. Both languages are equal. Nothing ships in English only.
5. Taxes are part of the product. US tax tools stay central as Mango evolves, and every tax figure is presented as an estimate.

## Accessibility & Inclusion

The project's own guidelines (`AGENTS.md`) set WCAG AA contrast, keyboard access, semantic markup and focus trapping in dialogs as the standard. A review on 2026-11-16 found the app does not yet meet it in several areas.
