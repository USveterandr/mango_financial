import subprocess
import os

os.makedirs("play-store/screenshots", exist_ok=True)

# 1080 x 2400 (9:20 Phone aspect ratio, Google Play requirement)
screens = [
    {
        "filename": "play-store/screenshots/phone-1-dashboard.png",
        "title": "Smart Financial Intelligence",
        "subtitle": "Track net worth, cash flow and real-time runway in one view",
        "tag": "ALL-IN-ONE OVERVIEW",
        "color1": "#0B1120",
        "color2": "#0F172A",
        "card_bg": "#1E293B",
        "accent": "#F59E0B",
        "accent_text": "#FBBF24",
        "icon_label": "Dashboard",
        "metrics": [
            ("NET WORTH", "$48,250.00", "+12.4% this month"),
            ("MONTHLY CASH FLOW", "+$4,021.00", "Healthy burn rate"),
            ("RUNWAY FREEDOM", "291 Months", "Target: 24+ mo (Safe)")
        ],
        "features": ["Automated Transaction Sync", "Real-Time Cash Burn Velocity", "Smart Category Budgets"]
    },
    {
        "filename": "play-store/screenshots/phone-2-enrique-ai.png",
        "title": "Enrique: AI Financial Copilot",
        "subtitle": "Ask questions, get spending diagnostics and actionable advice",
        "tag": "INTELLIGENT ASSISTANT",
        "color1": "#0B132B",
        "color2": "#1C2541",
        "card_bg": "#1E293B",
        "accent": "#10B981",
        "accent_text": "#34D399",
        "icon_label": "AI Advisor",
        "metrics": [
            ("SAVINGS OPPORTUNITY", "$420 / mo", "Found 3 unused subscriptions"),
            ("SPENDING ALERT", "Publix and Groceries", "18% lower than last month"),
            ("NEXT TAX DEADLINE", "Q2 Estimated", "Estimated $1,005.25 due")
        ],
        "features": ["Instant Chat Assistance", "Custom Spending Action Plans", "24/7 Proactive Alerts"]
    },
    {
        "filename": "play-store/screenshots/phone-3-tax-vault.png",
        "title": "Tax Vault and 1099 Assistant",
        "subtitle": "Automate quarterly estimates, contractor 1099s and audit records",
        "tag": "TAX READINESS",
        "color1": "#18181B",
        "color2": "#27272A",
        "card_bg": "#3F3F46",
        "accent": "#F97316",
        "accent_text": "#FB923C",
        "icon_label": "Tax Center",
        "metrics": [
            ("ESTIMATED TAX LIABILITY", "$3,450.00", "2026 YTD Cumulative"),
            ("DEDUCTIBLE EXPENSES", "$14,820.00", "34 verified tax receipts"),
            ("AUDIT READINESS SCORE", "98 / 100", "Clean audit trails generated")
        ],
        "features": ["Quarterly Tax Liability Estimator", "1-Click 1099-NEC Generation", "Organized Audit Defense Kits"]
    },
    {
        "filename": "play-store/screenshots/phone-4-payroll.png",
        "title": "Enterprise Invoicing and Payroll",
        "subtitle": "Streamline employee payouts, professional invoices and contracts",
        "tag": "BUSINESS &amp; ENTERPRISE",
        "color1": "#090D16",
        "color2": "#111827",
        "card_bg": "#1F2937",
        "accent": "#6366F1",
        "accent_text": "#818CF8",
        "icon_label": "Enterprise Suite",
        "metrics": [
            ("PAID INVOICES", "$18,500.00", "5 invoices cleared this cycle"),
            ("TEAM PAYROLL", "$6,200.00", "3 team members on schedule"),
            ("NET REVENUE RETENTION", "94.2%", "Zero uncollected balances")
        ],
        "features": ["Client Invoicing with Stripe", "Contractor and Employee Roster", "Direct Export to PDF and CSV"]
    }
]

for s in screens:
    svg_content = f"""<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="2400" viewBox="0 0 1080 2400">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="{s['color1']}" />
      <stop offset="100%" stop-color="{s['color2']}" />
    </linearGradient>
    <linearGradient id="accentG" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="{s['accent']}" />
      <stop offset="100%" stop-color="{s['accent_text']}" />
    </linearGradient>
    <linearGradient id="mangoG" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FBBF24" />
      <stop offset="60%" stop-color="#F59E0B" />
      <stop offset="100%" stop-color="#EA580C" />
    </linearGradient>
    <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="16" stdDeviation="24" flood-color="#000000" flood-opacity="0.45" />
    </filter>
  </defs>

  <!-- Background -->
  <rect width="1080" height="2400" fill="url(#bg)" />

  <!-- Top App Brand Header -->
  <g transform="translate(80, 120)">
    <!-- Mango Logo Mini -->
    <ellipse cx="40" cy="40" rx="34" ry="40" fill="url(#mangoG)"/>
    <path d="M 40,2 C 40,-12 48,-18 54,-24 C 62,-18 64,-8 60,0 Z" fill="#10B981" />
    <text x="96" y="52" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="44" font-weight="900" letter-spacing="1">Mango</text>
    <text x="250" y="52" fill="{s['accent_text']}" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="24" font-weight="700" letter-spacing="2">FINANCIAL</text>
  </g>

  <!-- Tag Pill -->
  <g transform="translate(80, 240)">
    <rect width="320" height="48" rx="24" fill="{s['accent']}" fill-opacity="0.18" stroke="{s['accent']}" stroke-width="2"/>
    <text x="160" y="31" fill="{s['accent_text']}" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="20" font-weight="800" text-anchor="middle" letter-spacing="1.5">{s['tag']}</text>
  </g>

  <!-- Title & Subtitle -->
  <text x="80" y="370" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="58" font-weight="900" letter-spacing="-1">{s['title']}</text>
  <text x="80" y="430" fill="#94A3B8" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="28" font-weight="500">{s['subtitle']}</text>

  <!-- Mockup Phone Canvas Container -->
  <g transform="translate(80, 520)" filter="url(#shadow)">
    <!-- Device Frame -->
    <rect width="920" height="1740" rx="64" fill="#030712" stroke="#334155" stroke-width="8"/>
    <!-- Screen Viewport -->
    <rect x="20" y="20" width="880" height="1700" rx="48" fill="{s['card_bg']}" />

    <!-- Status Bar / Notch -->
    <rect x="340" y="36" width="240" height="36" rx="18" fill="#000000" />
    <circle cx="530" cy="54" r="6" fill="#1E293B" />

    <!-- App Top Bar Inside Screen -->
    <g transform="translate(50, 110)">
      <rect width="780" height="80" rx="20" fill="#0B132B" opacity="0.6"/>
      <ellipse cx="50" cy="40" rx="20" ry="24" fill="url(#mangoG)"/>
      <text x="85" y="48" fill="#FFFFFF" font-family="sans-serif" font-size="28" font-weight="bold">Mango Financial</text>
      <rect x="660" y="24" width="90" height="34" rx="17" fill="{s['accent']}" />
      <text x="705" y="47" fill="#FFFFFF" font-family="sans-serif" font-size="16" font-weight="bold" text-anchor="middle">LIVE</text>
    </g>

    <!-- Highlighted Metric Cards -->
    <g transform="translate(50, 230)">
"""
    y_off = 0
    for label, val, sub in s['metrics']:
        svg_content += f"""
      <g transform="translate(0, {y_off})">
        <rect width="780" height="160" rx="24" fill="#0F172A" stroke="#1E293B" stroke-width="2"/>
        <line x1="0" y1="0" x2="0" y2="160" stroke="{s['accent']}" stroke-width="12" rx="6" />
        <text x="40" y="48" fill="#64748B" font-family="sans-serif" font-size="18" font-weight="700" letter-spacing="1">{label}</text>
        <text x="40" y="105" fill="#FFFFFF" font-family="sans-serif" font-size="44" font-weight="900">{val}</text>
        <text x="40" y="138" fill="{s['accent_text']}" font-family="sans-serif" font-size="20" font-weight="600">{sub}</text>
      </g>
"""
        y_off += 190

    # Key Features checklist inside phone
    svg_content += f"""
      <g transform="translate(0, 620)">
        <rect width="780" height="340" rx="24" fill="#0F172A" stroke="#1E293B" stroke-width="2"/>
        <text x="40" y="55" fill="#FFFFFF" font-family="sans-serif" font-size="28" font-weight="800">Key Capabilities</text>
"""
    fy = 110
    for feat in s['features']:
        svg_content += f"""
        <g transform="translate(40, {fy})">
          <circle cx="16" cy="16" r="16" fill="{s['accent']}" fill-opacity="0.2"/>
          <text x="16" y="23" fill="{s['accent']}" font-family="sans-serif" font-size="20" font-weight="bold" text-anchor="middle">&#x2713;</text>
          <text x="48" y="23" fill="#E2E8F0" font-family="sans-serif" font-size="24" font-weight="600">{feat}</text>
        </g>
"""
        fy += 70

    svg_content += f"""
      </g>
    </g>
  </g>
</svg>
"""
    tmp_svg = s['filename'].replace(".png", ".svg")
    with open(tmp_svg, "w") as f:
        f.write(svg_content)
    
    subprocess.run(["/opt/homebrew/bin/rsvg-convert", "-w", "1080", "-h", "2400", tmp_svg, "-o", s['filename']], check=True)
    os.remove(tmp_svg)
    print(f"Generated screenshot: {s['filename']}")

print("All screenshots generated successfully!")
