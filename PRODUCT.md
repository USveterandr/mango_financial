# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Individuals and households managing a personal or family budget: tracking spending, building savings, paying down debt. This is the primary audience and the one the product is designed for first.

Freelancers, small business owners and people who earn or spend in both US dollars and Dominican pesos are served by existing features, but they are secondary audiences.

## Product Purpose

Mango helps people see where their money goes, keep a monthly budget, and know how secure they are. It is sold as a monthly subscription on its own website.

Open decision: what success means in measurable terms (for example trial-to-paid conversion or monthly active budgeters) has not been defined.

## Positioning

The Freedom Number: Mango tells a person how many months they could last with no income. That runway figure is the claim the product leads with.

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

Open decisions:
- The landing page currently speaks to founders and freelancers, while the primary user is individuals and households. The landing page message has not been realigned.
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

1. Households first. When a choice helps a family budget or a business feature, the family budget wins the main path.
2. Lead with the Freedom Number. It is the reason to choose Mango, so it should be the easiest thing to find and understand.
3. Only say what is true. Offers, limits, counts and proof on any surface come from real data.
4. Both languages are equal. Nothing ships in English only.
5. Taxes are part of the product. US tax tools stay central as Mango evolves.

## Accessibility & Inclusion

The project's own guidelines (`AGENTS.md`) set WCAG AA contrast, keyboard access, semantic markup and focus trapping in dialogs as the standard. A review on 2026-11-16 found the app does not yet meet it in several areas.
