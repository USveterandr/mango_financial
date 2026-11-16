# Google Play Console — Mango Financial Submission Checklist

Follow this exact step-by-step walkthrough to submit **Mango Financial** in your Google Play Console. All required graphical assets, store copy, privacy policies, and release configs are already generated and verified in your repository.

---

## 1. Store Assets Ready in Repository

| Asset | File Location | Dimensions / Specs | Verified |
|---|---|---|---|
| **App Icon** | [`play-store/app-icon-512.png`](file:///Users/isaactrinidad/Antigravity/mango-financial/play-store/app-icon-512.png) | 512 x 512 px, PNG (32-bit) | ✅ Ready |
| **Feature Graphic** | [`play-store/feature-graphic.png`](file:///Users/isaactrinidad/Antigravity/mango-financial/play-store/feature-graphic.png) | 1024 x 500 px, PNG | ✅ Ready |
| **Phone Screenshot 1 (Dashboard)** | [`play-store/screenshots/phone-1-dashboard.png`](file:///Users/isaactrinidad/Antigravity/mango-financial/play-store/screenshots/phone-1-dashboard.png) | 1080 x 2400 px, PNG | ✅ Ready |
| **Phone Screenshot 2 (Enrique AI)** | [`play-store/screenshots/phone-2-enrique-ai.png`](file:///Users/isaactrinidad/Antigravity/mango-financial/play-store/screenshots/phone-2-enrique-ai.png) | 1080 x 2400 px, PNG | ✅ Ready |
| **Phone Screenshot 3 (Tax Vault)** | [`play-store/screenshots/phone-3-tax-vault.png`](file:///Users/isaactrinidad/Antigravity/mango-financial/play-store/screenshots/phone-3-tax-vault.png) | 1080 x 2400 px, PNG | ✅ Ready |
| **Phone Screenshot 4 (Payroll)** | [`play-store/screenshots/phone-4-payroll.png`](file:///Users/isaactrinidad/Antigravity/mango-financial/play-store/screenshots/phone-4-payroll.png) | 1080 x 2400 px, PNG | ✅ Ready |

---

## 2. Store Listing Text Copy (Copy & Paste)

Found in [`play-store/STORE_LISTING.md`](file:///Users/isaactrinidad/Antigravity/mango-financial/play-store/STORE_LISTING.md):

- **App name (max 30 chars)**:  
  `Mango: Smart Finance & Taxes`
- **Short description (max 80 chars)**:  
  `Smart runway tracking, AI advisor, 1099 tax tools, invoicing, and payroll.`
- **Full description**:  
  See [`play-store/STORE_LISTING.md`](file:///Users/isaactrinidad/Antigravity/mango-financial/play-store/STORE_LISTING.md#full-description).

### Mandatory URLs:
- **Privacy Policy URL**: `https://mango.isaac-trinidad.work/privacy.html`
- **Terms of Service URL**: `https://mango.isaac-trinidad.work/terms.html`
- **Support Email**: `isaactrinidadllc@gmail.com`

---

## 3. App Content & Declaration Questionnaires

In the Google Play Console sidebar, go to **Policy and programs** > **App content**:

1. **Privacy Policy**:  
   Paste `https://mango.isaac-trinidad.work/privacy.html`
2. **Ads**:  
   Select: **"No, my app does not contain ads."**
3. **App Access**:  
   Select: **"All functionality is available without special access"** (or provide test credentials if required).
4. **Content Ratings**:  
   Category: **Utility / Productivity / Financial**.  
   Rating: **Everyone (PEGI 3 / ESRB Everyone)**.
5. **Target Audience**:  
   Select **18 and over**. Select **"No"** for unintentionally appeal to children.
6. **Financial Features Declaration**:  
   Select: **Personal finance management / Financial planning / Budgeting**.  
   (Mango does not issue loans or handle direct banking custody).
7. **Data Safety**:
   - Data collection: Email address (for authentication), Financial info (transactions input by user for budgeting).
   - Encrypted in transit: **Yes (HTTPS / TLS 1.3)**.
   - User account deletion request mechanism: **Yes** (link to privacy policy / support email).

---

## 4. Building & Uploading the Release AAB

Run the build script to compile the signed production Android App Bundle:

```bash
# 1. Provide keystore configuration (if you haven't already):
cp android/keystore.properties.example android/keystore.properties
# Edit with your actual keystore path, alias, and password

# 2. Build the bundle:
./build-play-store.sh
```

The resulting file:
`android/app/build/outputs/bundle/release/app-release.aab`

Upload this file to **Production** (or **Closed Testing**) in Google Play Console!

---

## 5. Promotional AI Agent

The promotion engine is configured in:
- OpenCode: `opencode --agent growth-marketer`
- Scripts: `node scripts/growth-engine.mjs`
- Marketing kit: [`play-store/marketing/PROMOTION_PLAYBOOK.md`](file:///Users/isaactrinidad/Antigravity/mango-financial/play-store/marketing/PROMOTION_PLAYBOOK.md)
