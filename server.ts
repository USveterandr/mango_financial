import 'dotenv/config';
import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import compression from "compression";
import Stripe from "stripe";
import { createClient } from '@supabase/supabase-js';

// Mango's own Supabase project (see docs/BACKEND_SETUP.md). The server uses the
// service role key because row level security keeps the anon key to the
// signed-in user's own rows. Never expose SUPABASE_SERVICE_ROLE_KEY to the browser.
const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const serverSupabase = supabaseUrl && supabaseServiceKey
  ? createClient(supabaseUrl, supabaseServiceKey, { auth: { persistSession: false, autoRefreshToken: false } })
  : null;
if (!serverSupabase) {
  console.warn('Mango: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are not set; the server runs without a database.');
}

// Reads "Authorization: Bearer <Supabase access token>" and returns the user's id,
// or null when the token is missing or not valid.
async function userIdFromRequest(req: express.Request): Promise<string | null> {
  const header = String(req.headers['authorization'] || '');
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token || !serverSupabase) return null;
  const { data, error } = await serverSupabase.auth.getUser(token);
  return error || !data.user ? null : data.user.id;
}

// Stripe client
const stripeSecretKey = process.env.STRIPE_SECRET_KEY || '';
const stripe = stripeSecretKey ? new Stripe(stripeSecretKey) : null;

// Stripe price IDs per plan
const STRIPE_PRICE_IDS: Record<string, string> = {
  solo: process.env.STRIPE_PRICE_SOLO || '',
  family: process.env.STRIPE_PRICE_FAMILY || '',
  startup: process.env.STRIPE_PRICE_STARTUP || '',
  enterprise: process.env.STRIPE_PRICE_ENTERPRISE || '',
};

// Stripe webhook secret
const STRIPE_WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET || '';
const STRIPE_TRIAL_COUPON_ID = process.env.STRIPE_TRIAL_COUPON_ID || '';
const DEFAULT_TRIAL_COUPON_ID = 'MANGO_TRIAL_30';

async function getOrCreateTrialCouponId(stripeClient: Stripe): Promise<string> {
  if (STRIPE_TRIAL_COUPON_ID) return STRIPE_TRIAL_COUPON_ID;
  try {
    const existing = await stripeClient.coupons.retrieve(DEFAULT_TRIAL_COUPON_ID);
    if (existing?.valid) return existing.id;
  } catch {
    // Coupon does not exist yet; create it below.
  }
  const created = await stripeClient.coupons.create({
    id: DEFAULT_TRIAL_COUPON_ID,
    percent_off: 30,
    duration: 'forever',
    name: '30% Off Trial Upgrade',
  });
  return created.id;
}

// Allowed subscription values
const VALID_PLANS = ['free', 'early-bird', 'solo', 'family', 'startup', 'enterprise'];

// In-memory store fallback (used only when Neon is not configured)
let transactions: any[] = [];
let categories: any[] = [];
let userProfile = {
  profession: 'creative',
  subscription: 'free',
  isEarlyBird: false,
  signUpCount: 0
};
let totalUsers = 0;

// Rate limiter for AI endpoints
const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  message: { error: 'Too many AI requests. Please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// General API rate limiter
const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 100,
  message: { error: 'Too many requests. Please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
});

async function startServer() {
  const isProduction = process.env.NODE_ENV === "production";
  console.log(`Starting Mango server (${isProduction ? 'production' : 'development'})...`);
  const app = express();
  const PORT = process.env.PORT ? parseInt(process.env.PORT) : 3000;

  // Security headers
  app.use(helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
  }));

  // Compression
  app.use(compression());

  // CORS
  const allowedOrigins = process.env.BASE_URL
    ? [process.env.BASE_URL]
    : ['http://localhost:3000', 'http://localhost:5173'];
  app.use(cors({
    origin: isProduction ? allowedOrigins : true,
    credentials: true,
  }));

  // Body parsing with size limits (skip /api/stripe/webhook so express.raw preserves raw Buffer for signature verification)
  const jsonParser = express.json({ limit: '10mb' });
  app.use((req, res, next) => {
    if (req.originalUrl === '/api/stripe/webhook') return next();
    return jsonParser(req, res, next);
  });

  // Health check route
  app.get("/health", (req, res) => {
    res.json({ status: "ok", time: new Date().toISOString(), mode: serverSupabase ? "supabase" : "in-memory" });
  });

  app.get("/ping", (req, res) => {
    res.send("pong");
  });

  // ============================================================
  // AI PROXY ENDPOINTS (keeps API keys server-side)
  // ============================================================

  // Gemini proxy
  app.post("/api/ai/generate", aiLimiter, async (req, res) => {
    if (serverSupabase) {
      const userId = await userIdFromRequest(req);
      if (!userId) return res.status(401).json({ error: "Authentication required." });
    }
    const geminiApiKey = process.env.GEMINI_API_KEY;
    if (!geminiApiKey) {
      return res.status(500).json({ error: "Gemini API key not configured on server" });
    }

    const { prompt, systemPrompt, multimodal } = req.body;
    if (!prompt) {
      return res.status(400).json({ error: "prompt is required" });
    }

    try {
      let url: string;
      let body: any;

      if (multimodal) {
        url = `https://generativelanguage.googleapis.com/v1beta/models/${process.env.GEMINI_MODEL || 'gemini-3.6-flash'}:generateContent?key=${geminiApiKey}`;
        body = {
          contents: [{
            parts: [
              { inlineData: { mimeType: multimodal.mimeType, data: multimodal.data } },
              { text: prompt }
            ]
          }]
        };
      } else {
        url = `https://generativelanguage.googleapis.com/v1beta/models/${process.env.GEMINI_MODEL || 'gemini-3.6-flash'}:generateContent?key=${geminiApiKey}`;
        body = {
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.7, maxOutputTokens: 8192 },
          ...(systemPrompt ? { systemInstruction: { parts: [{ text: systemPrompt }] } } : {})
        };
      }

      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      const data = await response.json();
      if (!response.ok) {
        return res.status(502).json({ error: data?.error?.message || 'Gemini API request failed' });
      }
      const text = (data.candidates?.[0]?.content?.parts || [])
        .filter((p: any) => !p?.thought)
        .map((p: any) => (typeof p?.text === 'string' ? p.text : ''))
        .join('');
      res.json({ text, truncated: data.candidates?.[0]?.finishReason === 'MAX_TOKENS' });
    } catch (error: any) {
      console.error('Gemini proxy error:', error.message);
      res.status(500).json({ error: error.message });
    }
  });

  // OpenRouter fallback proxy
  app.post("/api/ai/openrouter", aiLimiter, async (req, res) => {
    if (serverSupabase) {
      const userId = await userIdFromRequest(req);
      if (!userId) return res.status(401).json({ error: "Authentication required." });
    }
    const openRouterKey = process.env.OPENROUTER_API_KEY;
    if (!openRouterKey) {
      return res.status(500).json({ error: "OpenRouter API key not configured on server" });
    }

    const { prompt, systemPrompt } = req.body;
    if (!prompt) {
      return res.status(400).json({ error: "prompt is required" });
    }

    try {
      const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${openRouterKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': process.env.BASE_URL || 'http://localhost:3000',
          'X-Title': 'Mango'
        },
        body: JSON.stringify({
          model: process.env.OPENROUTER_MODEL || 'google/gemini-omni-1.2-flash',
          messages: [
            ...(systemPrompt ? [{ role: 'system', content: systemPrompt }] : []),
            { role: 'user', content: prompt }
          ],
          max_tokens: 4096
        })
      });

      const data = await response.json();
      if (data.error) throw new Error(data.error.message);
      const text = data.choices?.[0]?.message?.content || 'No response';
      res.json({ text });
    } catch (error: any) {
      console.error('OpenRouter proxy error:', error.message);
      res.status(500).json({ error: error.message });
    }
  });

  // ============================================================
  // HELP CENTER API ENDPOINTS
  // ============================================================

  const featureDocumentation = [
    { slug: 'ai-dashboard', name: 'AI-Powered Dashboard', category: 'dashboard', description: 'Real-time financial overview with AI-generated insights.', proTip: 'Click on any metric to see detailed breakdown.', icon: 'BarChart3', order: 1 },
    { slug: 'smart-budget', name: 'Smart Budget Tracking', category: 'budgeting', description: 'Track spending against category budgets with visual progress bars.', proTip: 'Set alerts at 80% of budget.', icon: 'PieChart', order: 2 },
    { slug: 'ai-insights', name: 'AI Insights Engine', category: 'ai', description: 'Analyzes transaction patterns to provide actionable insights.', proTip: 'Run monthly insights.', icon: 'Sparkles', order: 3 },
    { slug: 'transactions', name: 'Transaction Management', category: 'transactions', description: 'Add, edit, categorize, and search all financial transactions.', proTip: 'Use categories for reports.', icon: 'ArrowRightLeft', order: 4 },
    { slug: 'document-scan', name: 'Document Scanning', category: 'ai', description: 'Scan receipts with AI text recognition.', proTip: 'Scan receipts immediately.', icon: 'Camera', order: 5 },
    { slug: 'freedom-number', name: 'Freedom Number', category: 'investing', description: 'Calculates financial independence runway.', proTip: 'Aim for 24+ months.', icon: 'Target', order: 6 },
    { slug: 'tax-vault', name: 'Tax Vault', category: 'tax', description: 'Automatically sets aside percentage of income for taxes.', proTip: 'Adjust based on tax bracket.', icon: 'Landmark', order: 7 },
    { slug: 'cashflow-prophet', name: 'Cashflow Prophet', category: 'ai', description: 'Predicts future balance based on spending patterns.', proTip: 'Use to time major purchases.', icon: 'TrendingUp', order: 8 },
    { slug: 'round-ups', name: 'Round-Ups Micro-Investing', category: 'investing', description: 'Rounds up purchases to nearest dollar and invests.', proTip: 'Enable for all accounts.', icon: 'PiggyBank', order: 9 },
    { slug: 'family-budget', name: 'Family Budget', category: 'family', description: 'Shared budgeting for households and families.', proTip: 'Assign chores to kids.', icon: 'Users', order: 10 },
    { slug: 'runway-dashboard', name: 'Runway Dashboard', category: 'dashboard', description: 'Shows how long current cash will last.', proTip: 'Monitor weekly.', icon: 'Gauge', order: 11 },
    { slug: 'tax-report', name: 'Tax Report', category: 'tax', description: 'Generates year-to-date tax summaries.', proTip: 'Export quarterly.', icon: 'FileText', order: 12 },
    { slug: 'invoicing', name: 'Invoice Management', category: 'business', description: 'Create and send professional invoices.', proTip: 'Send invoices immediately.', icon: 'Receipt', order: 16 },
    { slug: 'employees', name: 'Employee Management', category: 'business', description: 'Manage employee records and payroll.', proTip: 'Use CSV import.', icon: 'UserCog', order: 17 },
  ];

  const faqData = [
    { id: 'getting-started', category: 'getting-started', question: 'How do I get started?', answer: 'Start by creating an account and adding your first transaction.' },
    { id: 'data-security', category: 'security', question: 'Is my data secure?', answer: 'Yes! We use AES-256 encryption and never share your data.' },
    { id: 'export-data', category: 'data', question: 'Can I export my data?', answer: 'Yes! Go to Settings > Export Data to download in CSV or PDF.' },
    { id: 'receipt-scan', category: 'transactions', question: 'How does receipt scanning work?', answer: 'Upload a photo and our AI extracts vendor, amount, date, and category.' },
    { id: 'tax-estimate', category: 'tax', question: 'How are tax estimates calculated?', answer: 'Based on income minus deductions using standard tax brackets.' },
    { id: 'family-invite', category: 'family', question: 'How do I invite family members?', answer: 'Go to Family Budget and click Invite Member.' },
  ];

  app.get("/api/help/features", (req, res) => {
    const { category } = req.query;
    let features = featureDocumentation;
    if (category && typeof category === 'string') {
      features = features.filter(f => f.category === category);
    }
    res.json({ features });
  });

  app.get("/api/help/feature/:slug", (req, res) => {
    const { slug } = req.params;
    const feature = featureDocumentation.find(f => f.slug === slug);
    if (!feature) {
      return res.status(404).json({ error: 'Feature not found' });
    }
    const relatedFaqs = faqData.filter(f => f.category === feature.category);
    res.json({ feature, relatedFaqs });
  });

  app.get("/api/help/search", (req, res) => {
    const { q } = req.query;
    if (!q || typeof q !== 'string') {
      return res.status(400).json({ error: 'Query parameter q is required' });
    }
    const query = q.toLowerCase();
    const results = featureDocumentation.filter(f => 
      f.name.toLowerCase().includes(query) || 
      f.description.toLowerCase().includes(query)
    );
    res.json({ results });
  });

  app.get("/api/help/faqs", (req, res) => {
    const { category } = req.query;
    let faqs = faqData;
    if (category && typeof category === 'string') {
      faqs = faqs.filter(f => f.category === category);
    }
    res.json({ faqs });
  });

  app.post("/api/user/tutorial/progress", async (req, res) => {
    const userId = await userIdFromRequest(req);
    if (!userId) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    
    const { completedSteps, currentStep, tutorialCompleted } = req.body;
    
    if (serverSupabase) {
      try {
        const updates: any = { updated_at: new Date().toISOString() };
        if (completedSteps !== undefined) updates.tutorial_completed_steps = completedSteps;
        if (currentStep !== undefined) updates.tutorial_current_step = currentStep;
        if (tutorialCompleted !== undefined) updates.tutorial_completed = tutorialCompleted;
        
        await serverSupabase.from('user_profiles').update(updates).eq('id', userId);
        res.json({ success: true });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    } else {
      res.json({ success: true, mode: 'demo' });
    }
  });

  app.get("/api/user/tutorial/progress", async (req, res) => {
    const userId = await userIdFromRequest(req);
    if (!userId) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    
    if (serverSupabase) {
      try {
        const { data } = await serverSupabase.from('user_profiles').select('tutorial_completed, tutorial_current_step, tutorial_completed_steps').eq('id', userId);
        if (data && data[0]) {
          res.json({
            completed: data[0].tutorial_completed || false,
            currentStep: data[0].tutorial_current_step || 0,
            completedSteps: data[0].tutorial_completed_steps || [],
          });
        } else {
          res.json({ completed: false, currentStep: 0, completedSteps: [] });
        }
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    } else {
      res.json({ completed: false, currentStep: 0, completedSteps: [], mode: 'demo' });
    }
  });

  // General API rate limiter
  app.use("/api", apiLimiter);

  // ============================================================
  // STRIPE CHECKOUT & WEBHOOK
  // ============================================================

  // Create a Stripe Checkout Session
  app.post("/api/create-checkout-session", async (req, res) => {
    if (!stripe) {
      return res.status(500).json({ error: "Stripe is not configured." });
    }

    const userId = await userIdFromRequest(req);
    const { planId } = req.body;
    if (!userId) {
      return res.status(401).json({ error: "Authentication required." });
    }
    if (!planId || !STRIPE_PRICE_IDS[planId]) {
      return res.status(400).json({ error: "Invalid plan." });
    }

    const priceId = STRIPE_PRICE_IDS[planId];
    if (!priceId) {
      return res.status(400).json({ error: `Stripe price ID not configured for plan: ${planId}.` });
    }

    try {
      let customerId: string | undefined;
      let trialEndsAt: Date | null = null;
      let currentSubscription = 'free';

      if (serverSupabase) {
        const { data: rows } = await serverSupabase
          .from('user_profiles')
          .select('stripe_customer_id, subscription, trial_ends_at, created_at')
          .eq('id', userId);
        const profileRow = rows?.[0];
        customerId = profileRow?.stripe_customer_id;
        currentSubscription = profileRow?.subscription || 'free';
        if (profileRow?.trial_ends_at) {
          trialEndsAt = new Date(profileRow.trial_ends_at);
        } else if (profileRow?.created_at) {
          trialEndsAt = new Date(new Date(profileRow.created_at).getTime() + 7 * 24 * 60 * 60 * 1000);
        }
      }

      if (!customerId) {
        const customer = await stripe.customers.create({
          metadata: { userId },
        });
        customerId = customer.id;

        if (serverSupabase) {
          await serverSupabase.from('user_profiles').update({ stripe_customer_id: customerId, updated_at: new Date().toISOString() }).eq('id', userId);
        }
      }

      const nowMs = Date.now();
      const isInTrial =
        currentSubscription === 'free' &&
        Boolean(trialEndsAt && !Number.isNaN(trialEndsAt.getTime()) && trialEndsAt.getTime() > nowMs);

      const couponId = isInTrial ? await getOrCreateTrialCouponId(stripe) : null;
      const trialEndUnix = trialEndsAt ? Math.floor(trialEndsAt.getTime() / 1000) : 0;
      const hasAtLeast48HoursLeft = isInTrial && trialEndUnix - Math.floor(nowMs / 1000) >= 48 * 3600;

      const baseUrl = process.env.BASE_URL || `${req.protocol}://${req.get('host')}`;
      
      const session = await stripe.checkout.sessions.create({
        customer: customerId,
        mode: 'subscription',
        payment_method_types: ['card'],
        line_items: [{ price: priceId, quantity: 1 }],
        ...(couponId ? { discounts: [{ coupon: couponId }] } : {}),
        ...(hasAtLeast48HoursLeft ? { subscription_data: { trial_end: trialEndUnix, metadata: { userId, planId } } } : {}),
        success_url: `${baseUrl}/?checkout=success&plan=${planId}`,
        cancel_url: `${baseUrl}/?checkout=cancel`,
        metadata: { userId, planId, trialDiscountApplied: isInTrial ? 'true' : 'false' },
      });

      res.json({ url: session.url, sessionId: session.id });
    } catch (error: any) {
      console.error('Error creating checkout session:', error);
      res.status(500).json({ error: error.message || 'Failed to create checkout session.' });
    }
  });

  // Create a Stripe Customer Portal session
  app.post("/api/create-portal-session", async (req, res) => {
    if (!stripe) {
      return res.status(500).json({ error: "Stripe is not configured." });
    }

    const userId = await userIdFromRequest(req);
    if (!userId) {
      return res.status(401).json({ error: "Authentication required." });
    }

    try {
      let customerId: string | undefined;

      if (serverSupabase) {
        const { data: rows } = await serverSupabase.from('user_profiles').select('stripe_customer_id').eq('id', userId);
        customerId = rows?.[0]?.stripe_customer_id;
      }

      if (!customerId) {
        return res.status(400).json({ error: "No Stripe customer found." });
      }

      const baseUrl = process.env.BASE_URL || `${req.protocol}://${req.get('host')}`;
      const session = await stripe.billingPortal.sessions.create({
        customer: customerId,
        return_url: `${baseUrl}/`,
      });

      res.json({ url: session.url });
    } catch (error: any) {
      console.error('Error creating portal session:', error);
      res.status(500).json({ error: error.message || 'Failed to create portal session.' });
    }
  });

  // Stripe Webhook
  app.post("/api/stripe/webhook", express.raw({ type: 'application/json' }), async (req, res) => {
    if (!stripe) {
      return res.status(500).send("Stripe not configured");
    }

    const sig = req.headers['stripe-signature'] as string;
    let event: Stripe.Event;

    try {
      if (!STRIPE_WEBHOOK_SECRET) {
        return res.status(500).send("Stripe webhook secret not configured");
      }
      event = stripe.webhooks.constructEvent(req.body, sig, STRIPE_WEBHOOK_SECRET);
    } catch (err: any) {
      console.error('Webhook signature verification failed:', err.message);
      return res.status(400).send(`Webhook Error: ${err.message}`);
    }

    try {
      switch (event.type) {
        case 'checkout.session.completed': {
          const session = event.data.object as Stripe.Checkout.Session;
          const userId = session.metadata?.userId;
          const planId = session.metadata?.planId;

          if (userId && planId && serverSupabase) {
            await serverSupabase.from('user_profiles').update({
              subscription: planId,
              stripe_customer_id: session.customer as string,
              stripe_subscription_id: session.subscription as string,
              updated_at: new Date().toISOString()
            }).eq('id', userId);
            console.log(`User ${userId} subscribed to ${planId}`);
          }
          break;
        }

        case 'customer.subscription.updated': {
          const subscription = event.data.object as Stripe.Subscription;
          const customerId = subscription.customer as string;

          if (serverSupabase) {
            const { data: rows } = await serverSupabase.from('user_profiles').select('id').eq('stripe_customer_id', customerId);
            const profileId = rows?.[0]?.id;

            if (profileId) {
              const priceId = subscription.items.data[0]?.price?.id;
              let planId = 'free';
              for (const [pid, spid] of Object.entries(STRIPE_PRICE_IDS)) {
                if (spid === priceId) { planId = pid; break; }
              }

              const status = subscription.status;
              const updatePlan = (status === 'active' || status === 'trialing') ? planId : (status === 'canceled' || status === 'unpaid') ? 'free' : undefined;

              if (updatePlan) {
                await serverSupabase.from('user_profiles').update({
                  subscription: updatePlan,
                  stripe_subscription_id: subscription.id,
                  updated_at: new Date().toISOString()
                }).eq('id', profileId);
              }
              console.log(`Subscription updated for user ${profileId}: ${status}`);
            }
          }
          break;
        }

        case 'customer.subscription.deleted': {
          const subscription = event.data.object as Stripe.Subscription;
          const customerId = subscription.customer as string;

          if (serverSupabase) {
            const { data: rows } = await serverSupabase.from('user_profiles').select('id').eq('stripe_customer_id', customerId);
            if (rows?.[0]?.id) {
              await serverSupabase.from('user_profiles').update({
                subscription: 'free',
                stripe_subscription_id: null,
                updated_at: new Date().toISOString()
              }).eq('id', rows[0].id);
              console.log(`Subscription canceled for user ${rows[0].id}`);
            }
          }
          break;
        }
      }

      res.json({ received: true });
    } catch (error: any) {
      console.error('Error processing webhook:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // Transaction deletion API endpoint (with user ownership verification)
  app.delete("/api/transactions/:id", async (req, res) => {
    const { id } = req.params;
    if (!id) {
      return res.status(400).json({ error: "Transaction ID is required" });
    }

    if (!serverSupabase) {
      console.error('Delete failed: Database not connected. SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is not set.');
      return res.status(500).json({ error: "Database not connected. Please check the SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY environment variables." });
    }

    try {
      // Verify the transaction belongs to the requesting user
      const userId = await userIdFromRequest(req);
      if (!userId) {
        return res.status(401).json({ error: "Authentication required." });
      }

      const { data: txRows } = await serverSupabase.from('transactions').select('user_id').eq('id', id);
      if (!txRows || txRows.length === 0) {
        return res.status(404).json({ error: "Transaction not found." });
      }
      if (txRows[0].user_id !== userId) {
        return res.status(403).json({ error: "You do not have permission to delete this transaction." });
      }

      await serverSupabase.from('transactions').delete().eq('id', id);
      res.json({ success: true });
    } catch (error: any) {
      console.error('Error deleting transaction:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // Vite middleware for development
  if (!isProduction) {
    console.log("Starting Vite in middleware mode...");
    try {
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: "spa",
      });
      app.use(vite.middlewares);
      console.log("Vite middleware attached.");
    } catch (error) {
      console.error("Failed to start Vite server:", error);
    }
  } else {
    const distPath = path.join(process.cwd(), "dist");
    console.log(`Serving static files from ${distPath}`);
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  // Global error handler
  app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    console.error('Unhandled error:', err);
    res.status(500).json({ error: 'Internal server error' });
  });

  const server = app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  }).on('error', (err: any) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`\n❌ Error: Port ${PORT} is already in use.`);
      console.error(`Kill the existing process with: kill -9 $(lsof -t -i:${PORT})\n`);
      process.exit(1);
    }
  });

  // Graceful shutdown
  const shutdown = (signal: string) => {
    console.log(`\n${signal} received. Shutting down gracefully...`);
    server.close(() => {
      console.log('Server closed.');
      process.exit(0);
    });
    setTimeout(() => {
      console.error('Forced shutdown after timeout.');
      process.exit(1);
    }, 10000);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

startServer();
