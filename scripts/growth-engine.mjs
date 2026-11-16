#!/usr/bin/env node

/**
 * Mango AI Growth & Promotion Engine
 * Generates viral launch campaigns, multi-platform promotional copy,
 * press announcements, and Google Play Store ASO assets.
 */

import fs from 'fs';
import path from 'path';

const CAMPAIGNS = {
  productHunt: {
    tagline: "The AI financial copilot that calculates your real runway & cuts waste",
    shortDescription: "Track net worth, calculate runway freedom, automate 1099 taxes, and consult Enrique—your personal AI financial advisor.",
    firstComment: `Hey Product Hunt community! 👋

We built **Mango** because managing personal runway and business finances shouldn't require 5 spreadsheets and an expensive accountant.

Most budgeting apps tell you what you spent *last month*. Mango tells you **how many months of runway you have left**, flags silent subscription leaks before they compound, and uses **Enrique (our AI copilot)** to deliver proactive, actionable financial fixes.

Here is what's live today:
🥭 **Runway & Freedom Number**: Live burn rate calculation down to the day.
🤖 **Enrique AI Assistant**: Chat with your finances in plain English or Spanish.
💼 **Tax Vault & 1099 Generator**: 1-click contractor tax summaries and audit defense records.
⚡ **Enterprise Suite**: Client invoicing with Stripe, payroll scheduling, and team roster.

We'd love your feedback! Try it free: https://mango.isaac-trinidad.work`,
  },
  twitterThread: [
    `1/ Most founders and freelancers die because they don't know their real runway.\n\nHere is how to calculate your true survival buffer in 30 seconds with @MangoFinancial 🧵👇`,
    `2/ Burn rate is rarely linear.\n\nHidden software subscriptions, seasonal fees, and surprise contractor payouts silently drain 15-25% of monthly revenue.\n\nMango tracks your burn velocity in real-time and computes your "Freedom Number"—how many months you can survive with zero income.`,
    `3/ Meet Enrique: our AI financial copilot.\n\nInstead of digging through tables, ask Enrique:\n• "Where did $1,200 disappear to this week?"\n• "How much estimated tax do I owe for Q2?"\n• "Can I afford to hire a contractor right now?"`,
    `4/ Tax season shouldn't be a nightmare.\n\nMango automatically categorizes deductions, estimates quarterly tax liabilities, and generates 1099-NEC forms with audit-ready proof.`,
    `5/ Mango is live on Web, PWA, and coming to Google Play.\n\nGet total financial clarity today: https://mango.isaac-trinidad.work\n\nRT if you care about financial freedom! 🥭🚀`
  ],
  linkedinPost: `Cash flow is the oxygen of your business. If you run out of oxygen, nothing else matters.

Most financial apps show you pretty retrospective graphs. But retrospect doesn't protect your runway.

That is why we built Mango (https://mango.isaac-trinidad.work):
✅ Real-time Cash Burn & Runway Freedom Score
✅ Enrique: AI Financial Copilot for instant diagnostics
✅ Automated 1099 contractor reports & Tax Vault
✅ Invoicing & payroll built for lean teams

If you are a founder, contractor, or business owner, what is the #1 financial metric you check every morning?

#fintech #startups #personalfinance #entrepreneurship #cashflow #AI`,
  redditPost: {
    subreddits: ["r/sideproject", "r/entrepeneur", "r/personalfinance", "r/freelance"],
    title: "I built an AI-powered financial runway tracker and 1099 tax assistant (Mango)",
    body: `Hey everyone,

Like many freelancers and builders, I was frustrated by existing budgeting tools that only look backward at past expenses rather than forward at cash runway.

I built Mango (https://mango.isaac-trinidad.work) to solve this:
1. Calculates your 'Runway Freedom' score—telling you exactly how many months you can operate.
2. Enrique, an integrated AI assistant that analyzes spending leaks and gives practical advice.
3. Automated tax calculation, deductible expense categorizer, and contractor 1099 generator.
4. Client invoicing and payroll tools.

It's live as a responsive web app and PWA, and we're preparing the Google Play Store release.

Would love any thoughts on the UI and features!`
  }
};

function main() {
  const outputDir = path.resolve(process.cwd(), 'play-store/marketing');
  fs.mkdirSync(outputDir, { recursive: true });

  const campaignPath = path.join(outputDir, 'LAUNCH_CAMPAIGNS.json');
  fs.writeFileSync(campaignPath, JSON.stringify(CAMPAIGNS, null, 2));

  const mdPath = path.join(outputDir, 'PROMOTION_PLAYBOOK.md');
  const mdContent = `# Mango Financial — Launch & Promotion Playbook 🥭🚀

Generated automatically by the Mango Growth AI Engine.

---

## 1. Product Hunt Launch Kit
**Tagline**: ${CAMPAIGNS.productHunt.tagline}
**Short Description**: ${CAMPAIGNS.productHunt.shortDescription}

### Maker's Comment:
\`\`\`text
${CAMPAIGNS.productHunt.firstComment}
\`\`\`

---

## 2. Viral X / Twitter Launch Thread
${CAMPAIGNS.twitterThread.map((tweet) => `\`\`\`text\n${tweet}\n\`\`\``).join('\n\n')}

---

## 3. LinkedIn Founder Post
\`\`\`text
${CAMPAIGNS.linkedinPost}
\`\`\`

---

## 4. Reddit Community Post
**Target Subreddits**: \`${CAMPAIGNS.redditPost.subreddits.join(', ')}\`
**Title**: ${CAMPAIGNS.redditPost.title}

\`\`\`text
${CAMPAIGNS.redditPost.body}
\`\`\`

---

## 5. App Store Optimization (ASO) Keywords
- **Primary Keywords**: runway tracker, personal finance ai, 1099 generator, budget tracker, burn rate calculator, small business payroll, cash flow manager
- **Secondary Keywords**: tax organizer, invoice generator, expense leak detector, financial freedom number, Enrique AI
`;

  fs.writeFileSync(mdPath, mdContent);
  console.log(`✅ Growth marketing materials generated at: ${outputDir}`);
}

main();
