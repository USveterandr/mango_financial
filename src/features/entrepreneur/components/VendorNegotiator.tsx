import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  MessageSquare, Send, Copy, Check, RefreshCw, Sparkles, Loader2,
  TrendingDown, DollarSign, AlertCircle, ChevronDown, ChevronUp,
  Building2, Lightbulb
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface Vendor {
  id: string;
  name: string;
  category: string;
  currentPrice: number;
  contractEnd?: string;
  relationship: 'new' | 'good' | 'at-risk' | 'long-term';
}

interface VendorNegotiatorProps {
  vendors?: Vendor[];
  currencySymbol?: string;
  theme?: any;
  onGenerateEmail?: (vendor: Vendor, template: NegotiationEmail) => void;
}

interface NegotiationEmail {
  subject: string;
  body: string;
  strategy: string;
  tips: string[];
  suggestedDiscount: number;
}

const VENDOR_CATEGORIES = [
  'Software/SaaS', 'Insurance', 'Office Space', 'Marketing', 
  'Accounting', 'Legal', 'Utilities', 'Supplies', 'Equipment', 'Other'
];

const NEGOTIATION_STRATEGIES = [
  { id: 'volume', name: 'Volume Commitment', icon: '📦', description: 'Offer longer contract for discount' },
  { id: 'loyalty', name: 'Loyalty Discount', icon: '🤝', description: 'Request discount for long-term relationship' },
  { id: 'market', name: 'Market Rate', icon: '📊', description: 'Reference competitor pricing' },
  { id: 'bundle', name: 'Bundle Services', icon: '🎁', description: 'Combine services for better deal' },
  { id: 'payment', name: 'Prepayment', icon: '💰', description: 'Pay upfront for discount' },
  { id: 'downgrade', name: 'Strategic Downgrade', icon: '📉', description: 'Reduce tier temporarily' },
];

const EMAIL_TEMPLATES: Record<string, (vendor: Vendor, discount: number) => { subject: string; body: string; tips: string[] }> = {
  volume: (vendor, discount) => ({
    subject: `Exploring a longer partnership with ${vendor.name}`,
    body: `Hi [Contact Name],

I hope this message finds you well. We've been working with ${vendor.name} for some time now and have been pleased with your services.

As we plan our budget for the upcoming year, I'm exploring opportunities to optimize our spending while strengthening our vendor relationships. We'd be interested in discussing a longer-term commitment in exchange for more favorable pricing.

Specifically, we'd like to explore:
• A ${discount}% reduction in our current rate
• A [12/24/36]-month contract extension
• Any additional benefits for prepaid annual billing

We value our partnership and believe a mutually beneficial arrangement is possible. Would you be available for a brief call this week to discuss?

Best regards,
[Your Name]`,
    tips: [
      'Research their average contract length before negotiating',
      'Mention specific metrics showing your usage/value',
      'Be prepared to commit to at least 12 months',
      'Ask about annual vs monthly pricing differences'
    ]
  }),
  loyalty: (vendor, discount) => ({
    subject: `Loyalty appreciation & pricing discussion`,
    body: `Hi [Contact Name],

I wanted to reach out regarding our account with ${vendor.name}. We've been a loyal customer for [X years/months] and have consistently paid on time while growing our usage.

As we review our annual budget, we're evaluating all vendor relationships. Given our history together, we'd like to request a loyalty discount to reflect our commitment as a long-term partner.

Would you consider:
• A ${discount}% loyalty discount on our recurring charges
• Priority support or additional features at our current price
• A rate lock for the next [12/24] months

I believe this arrangement benefits both of us. What do you think?

Looking forward to your response,
[Your Name]`,
    tips: [
      'Quantify your loyalty (years, total spend, payment history)',
      'Mention specific people you work with if possible',
      'Be appreciative but firm about budget constraints',
      'Suggest a call rather than email for sensitive negotiations'
    ]
  }),
  market: (vendor, discount) => ({
    subject: `Pricing Review - Market Comparison`,
    body: `Hi [Contact Name],

I'm conducting our annual vendor review and wanted to discuss our current pricing arrangement with ${vendor.name}.

In reviewing the market, we've noticed that comparable services are available at approximately ${discount}% lower than our current rate. While we value your service quality, we need to ensure competitive pricing for our budget approval.

We'd like to discuss:
• Price matching or getting closer to market rates
• Service improvements to justify the current pricing
• Alternative plans or tiers that might offer better value

Could we schedule a call to explore options that work for both of us?

Best,
[Your Name]`,
    tips: [
      'Actually research competitor prices before sending',
      'Be specific about what competitors offer at lower prices',
      'Don\'t threaten to leave immediately - leave room for negotiation',
      'Ask about price match guarantees'
    ]
  }),
  bundle: (vendor, discount) => ({
    subject: `Exploring service bundling opportunities`,
    body: `Hi [Contact Name],

We've been evaluating our vendor relationships and noticed we use multiple services that might be available through ${vendor.name}.

We're currently using [your current service] and are also considering [related service you need]. Would you be able to offer a bundled pricing that provides savings compared to purchasing these separately?

We're thinking:
• ${discount}% combined discount for bundled services
• Single point of contact for support
• Integrated billing and management

This could simplify our operations while providing better value. Are you open to discussing this?

Best regards,
[Your Name]`,
    tips: [
      'Research all services the vendor offers',
      'Calculate what you would pay separately first',
      'Ask about enterprise or business bundles',
      'Negotiate implementation or migration support'
    ]
  }),
  payment: (vendor, discount) => ({
    subject: `Prepayment inquiry for better rates`,
    body: `Hi [Contact Name],

As part of our budget optimization efforts, we're exploring prepayment options to reduce costs.

We're prepared to consider paying for [6/12/24] months upfront in exchange for a discount. Based on our current spend, would you be able to offer:

• A ${discount}% discount for annual prepayment
• Any additional benefits for prepaying (e.g., priority support)
• A payment plan if full upfront payment isn't feasible

We have budget allocated and are ready to commit if terms are favorable. What prepayment options do you offer?

Best,
[Your Name]`,
    tips: [
      'Ensure you have budget approval before offering prepayment',
      'Ask for a formal quote with prepayment terms',
      'Clarify refund policy if service is terminated early',
      'Consider the opportunity cost of tying up capital'
    ]
  }),
  downgrade: (vendor, discount) => ({
    subject: `Exploring plan options - budget review`,
    body: `Hi [Contact Name],

Due to budget constraints, we're reviewing all our subscriptions and may need to make some adjustments.

We've been on [current plan] with ${vendor.name}, but we're considering whether a lower tier might work for our current needs. However, we'd prefer to maintain our current level if pricing can be adjusted.

Options we'd like to discuss:
• A ${discount}% discount to keep our current plan
• Downgrading to a lower tier with credit toward future services
• Pausing our subscription temporarily

Is there a way we can work together to reduce costs while maintaining our relationship?

Best,
[Your Name]`,
    tips: [
      'Only mention downgrade if you\'re genuinely considering it',
      'Be specific about features you might not need',
      'Ask about downgrade and upgrade flexibility',
      'Mention budget constraints rather than dissatisfaction'
    ]
  })
};

export function VendorNegotiator({ 
  vendors = [],
  currencySymbol = '$',
  theme,
  onGenerateEmail 
}: VendorNegotiatorProps) {
  const [selectedVendor, setSelectedVendor] = useState<Vendor | null>(null);
  const [strategy, setStrategy] = useState<string>('volume');
  const [discountPercent, setDiscountPercent] = useState(15);
  const [generatedEmail, setGeneratedEmail] = useState<NegotiationEmail | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showVendorDropdown, setShowVendorDropdown] = useState(false);

  const suggestedDiscount = useMemo(() => {
    if (!selectedVendor) return 15;
    if (selectedVendor.relationship === 'new') return 10;
    if (selectedVendor.relationship === 'long-term') return 20;
    if (selectedVendor.relationship === 'at-risk') return 25;
    return 15;
  }, [selectedVendor]);

  const generateEmail = async () => {
    if (!selectedVendor) return;
    
    setIsGenerating(true);
    
    // Simulate AI generation delay
    await new Promise(resolve => setTimeout(resolve, 1500));
    
    const template = EMAIL_TEMPLATES[strategy];
    if (template) {
      const generated = template(selectedVendor, discountPercent);
      const email: NegotiationEmail = {
        ...generated,
        strategy: NEGOTIATION_STRATEGIES.find(s => s.id === strategy)?.name || strategy,
        suggestedDiscount: discountPercent
      };
      setGeneratedEmail(email);
      onGenerateEmail?.(selectedVendor, email);
    }
    
    setIsGenerating(false);
  };

  const copyToClipboard = async () => {
    if (!generatedEmail) return;
    const fullEmail = `Subject: ${generatedEmail.subject}\n\n${generatedEmail.body}`;
    await navigator.clipboard.writeText(fullEmail);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const calculateSavings = () => {
    if (!selectedVendor) return { monthly: 0, annual: 0 };
    const monthly = selectedVendor.currentPrice * (discountPercent / 100);
    return {
      monthly,
      annual: monthly * 12
    };
  };

  const savings = calculateSavings();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-violet-50 to-purple-50 rounded-2xl p-6 border border-violet-100">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-12 h-12 rounded-xl bg-violet-500 flex items-center justify-center">
            <MessageSquare size={24} className="text-white" />
          </div>
          <div>
            <h3 className="font-bold text-lg text-violet-900">AI Vendor Negotiator</h3>
            <p className="text-sm text-violet-700">Generate professional negotiation emails with AI</p>
          </div>
        </div>
        <div className="bg-white/60 rounded-xl p-3">
          <div className="flex items-center gap-2 text-sm text-violet-800">
            <Lightbulb size={16} />
            <span>Select a vendor, choose a negotiation strategy, and generate a customized email template.</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Configuration */}
        <div className="space-y-4">
          {/* Vendor Selection */}
          <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 block">Select Vendor</label>
            <div className="relative">
              <button
                onClick={() => setShowVendorDropdown(!showVendorDropdown)}
                className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 text-left flex items-center justify-between hover:bg-gray-100 transition-colors"
              >
                {selectedVendor ? (
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-violet-100 flex items-center justify-center">
                      <Building2 size={18} className="text-violet-600" />
                    </div>
                    <div>
                      <p className="font-semibold">{selectedVendor.name}</p>
                      <p className="text-xs text-gray-500">{selectedVendor.category} • {currencySymbol}{selectedVendor.currentPrice}/mo</p>
                    </div>
                  </div>
                ) : (
                  <span className="text-gray-400">Choose a vendor to negotiate with...</span>
                )}
                <ChevronDown size={18} className={cn("transition-transform", showVendorDropdown && "rotate-180")} />
              </button>
              
              <AnimatePresence>
                {showVendorDropdown && (
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="absolute z-20 w-full mt-1 bg-white rounded-xl border border-gray-200 shadow-lg max-h-60 overflow-y-auto"
                  >
                    {vendors.map(vendor => (
                      <button
                        key={vendor.id}
                        onClick={() => { setSelectedVendor(vendor); setShowVendorDropdown(false); }}
                        className="w-full px-4 py-3 text-left hover:bg-violet-50 flex items-center gap-3 transition-colors"
                      >
                        <div className="w-10 h-10 rounded-lg bg-gray-100 flex items-center justify-center">
                          <Building2 size={18} className="text-gray-500" />
                        </div>
                        <div className="flex-1">
                          <p className="font-medium text-sm">{vendor.name}</p>
                          <p className="text-xs text-gray-500">{vendor.category}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-bold text-sm text-violet-600">{currencySymbol}{vendor.currentPrice}</p>
                          <p className="text-xs text-gray-400">/month</p>
                        </div>
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* Strategy Selection */}
          <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3 block">Negotiation Strategy</label>
            <div className="grid grid-cols-2 gap-2">
              {NEGOTIATION_STRATEGIES.map(strat => (
                <button
                  key={strat.id}
                  onClick={() => setStrategy(strat.id)}
                  className={cn(
                    "p-3 rounded-xl border-2 text-left transition-all",
                    strategy === strat.id 
                      ? "border-violet-500 bg-violet-50" 
                      : "border-gray-200 hover:border-gray-300 hover:bg-gray-50"
                  )}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-lg">{strat.icon}</span>
                    <span className="font-semibold text-sm">{strat.name}</span>
                  </div>
                  <p className="text-xs text-gray-500">{strat.description}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Discount Slider */}
          <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Target Discount</label>
              <span className="px-3 py-1 bg-violet-100 text-violet-700 rounded-lg font-bold">{discountPercent}%</span>
            </div>
            <input
              type="range"
              min="5"
              max="40"
              value={discountPercent}
              onChange={(e) => setDiscountPercent(parseInt(e.target.value))}
              className="w-full accent-violet-500"
            />
            <div className="flex justify-between text-xs text-gray-500 mt-1">
              <span>5%</span>
              <span className="text-violet-600 font-medium">Suggested: {suggestedDiscount}%</span>
              <span>40%</span>
            </div>
            
            {selectedVendor && (
              <div className="mt-4 p-3 bg-emerald-50 rounded-xl">
                <div className="flex items-center gap-2 mb-1">
                  <TrendingDown size={16} className="text-emerald-600" />
                  <span className="text-sm font-semibold text-emerald-800">Potential Savings</span>
                </div>
                <p className="text-xl font-bold text-emerald-700">
                  {currencySymbol}{savings.monthly.toFixed(2)}/mo ({currencySymbol}{savings.annual.toFixed(2)}/yr)
                </p>
              </div>
            )}
          </div>

          {/* Generate Button */}
          <button
            onClick={generateEmail}
            disabled={!selectedVendor || isGenerating}
            className="w-full py-4 bg-gradient-to-r from-violet-500 to-purple-600 text-white rounded-xl font-bold flex items-center justify-center gap-2 disabled:opacity-50 transition-all shadow-lg hover:shadow-xl"
          >
            {isGenerating ? (
              <>
                <Loader2 size={20} className="animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <Sparkles size={20} />
                Generate Negotiation Email
              </>
            )}
          </button>
        </div>

        {/* Right: Generated Email */}
        <div className="space-y-4">
          {generatedEmail ? (
            <>
              <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <h4 className="font-bold text-gray-900 flex items-center gap-2">
                    <Send size={18} className="text-violet-600" />
                    Generated Email
                  </h4>
                  <button
                    onClick={copyToClipboard}
                    className="flex items-center gap-2 px-3 py-1.5 text-sm bg-violet-50 text-violet-700 rounded-lg hover:bg-violet-100 transition-colors"
                  >
                    {copied ? <Check size={16} /> : <Copy size={16} />}
                    {copied ? 'Copied!' : 'Copy'}
                  </button>
                </div>

                <div className="space-y-4">
                  <div>
                    <p className="text-xs text-gray-500 mb-1">Subject</p>
                    <p className="font-semibold text-gray-900 bg-gray-50 p-3 rounded-lg">{generatedEmail.subject}</p>
                  </div>
                  
                  <div>
                    <p className="text-xs text-gray-500 mb-1">Email Body</p>
                    <pre className="text-sm text-gray-700 bg-gray-50 p-4 rounded-xl whitespace-pre-wrap font-sans leading-relaxed">
                      {generatedEmail.body}
                    </pre>
                  </div>
                </div>
              </div>

              <div className="bg-amber-50 rounded-2xl p-5 border border-amber-100">
                <h4 className="font-bold text-amber-800 mb-3 flex items-center gap-2">
                  <AlertCircle size={18} />
                  Pro Tips
                </h4>
                <ul className="space-y-2">
                  {generatedEmail.tips.map((tip, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-amber-700">
                      <span className="font-bold">{i + 1}.</span>
                      {tip}
                    </li>
                  ))}
                </ul>
              </div>
            </>
          ) : (
            <div className="bg-gray-50 rounded-2xl p-12 text-center border border-gray-200 border-dashed">
              <MessageSquare size={48} className="mx-auto mb-4 text-gray-300" />
              <p className="font-semibold text-gray-500 mb-2">No email generated yet</p>
              <p className="text-sm text-gray-400">Select a vendor and strategy, then click generate.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default VendorNegotiator;