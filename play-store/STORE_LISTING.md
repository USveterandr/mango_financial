# Mango — Google Play listing (matches the app as of Dec 15, 2026)

Paste these into Play Console. Every sentence describes something the app does today.

## App details
- **App name** (30 max): Mango Budget Tracker
- **Package**: com.mangofinance.app
- **Short description** (80 max): Snap receipts, see where your money went, stay on budget. English y español.

## Full description (English)
Where did my money go? Mango tells you, without linking your bank.

• Scan receipts: take a photo and Mango reads the store, date and total.
• Upload statements: add a bank or card statement PDF and Mango pulls out every purchase, skipping ones you already have.
• One monthly answer: set a budget per category and see what's left this month, or how far over you are.
• Dollars and pesos kept separate: USD and DOP are never added together.
• English or Spanish, your choice.
• Ask Enrique, the AI assistant, about your spending.
• Download all your data, or delete your account, any time from Settings.

Mango: $9.97 a month or $83.75 a year, with a 7-day free trial. A free plan lets you add 9 transactions a month by hand.

Coming in 2027: family sharing, and invoices and reports for small businesses.

Mango organizes your money. It does not give financial, tax or investment advice, and its AI can misread a receipt, so check important numbers.

## Descripción completa (español)
¿En qué se me fue el dinero? Mango te lo dice, sin conectar tu banco.

• Escanea recibos: toma una foto y Mango lee la tienda, la fecha y el total.
• Sube estados de cuenta: agrega el PDF de tu banco o tarjeta y Mango saca cada compra, sin repetir las que ya tienes.
• Una respuesta al mes: pon un presupuesto por categoría y mira cuánto te queda este mes, o cuánto te pasaste.
• Dólares y pesos por separado: USD y DOP nunca se suman.
• En español o inglés.
• Pregúntale a Enrique, el asistente de IA, sobre tus gastos.
• Descarga tus datos o elimina tu cuenta cuando quieras desde Ajustes.

Mango: $9.97 al mes o $83.75 al año, con 7 días gratis. El plan gratis permite 9 transacciones al mes a mano.

## Subscription in Play Console
- Product: `mango_pro` (Mango). Base plans: `monthly` ($9.97) and `annual` ($83.75). Give each a 7-day free-trial offer.
- The app asks for exactly these ids (src/lib/play-billing.ts). If a base plan id differs in Play Console, purchases fail with "No active offer found".

## Data safety answers (what the app really does)
- **Collected**: email address and name (account), financial info: purchase history you enter or scan (app functionality), photos and files you choose to scan (app functionality; kept in your account so you can see them again, deleted with your account), app interactions in server logs (security).
- **Shared**: none for advertising. Processors: Supabase (storage), Cloudflare (hosting), OpenRouter → Google Gemini (reads scanned documents), Stripe (web billing), Google Play (Android billing), Resend (email).
- **Encrypted in transit**: yes.
- **Deletion**: yes, in the app (Settings → Currency & region → Delete my account) and by email. Deletion URL for the form: https://mango.isaac-trinidad.work/privacy.html
- **No ads, no ad ID** (AD_ID permission removed in the manifest).

## Policy & contact links
- Privacy Policy: https://mango.isaac-trinidad.work/privacy.html
- Terms of Service: https://mango.isaac-trinidad.work/terms.html
- Website: https://mango.isaac-trinidad.work/landing
