// Invoice Email Templates
// Compatible with all email clients (Gmail, Outlook, Apple Mail, etc.)

interface InvoiceEmailVariables {
  companyName: string;
  companyLogo?: string;
  clientName: string;
  invoiceNumber: string;
  invoiceAmount: string;
  dueDate: string;
  invoiceLink: string;
  supportEmail: string;
  companyAddress: string;
  items?: Array<{ description: string; quantity: number; unitPrice: string; amount: string }>;
}

// Invoice Sent Email Template
export function getInvoiceSentEmailTemplate(vars: InvoiceEmailVariables): { subject: string; html: string; text: string } {
  const subject = `Invoice ${vars.invoiceNumber} from ${vars.companyName} - ${vars.invoiceAmount} due by ${vars.dueDate}`;
  
  const itemsHtml = vars.items?.map(item => `
    <tr>
      <td style="padding: 12px; border-bottom: 1px solid #e5e7eb;">${item.description}</td>
      <td style="padding: 12px; border-bottom: 1px solid #e5e7eb; text-align: center;">${item.quantity}</td>
      <td style="padding: 12px; border-bottom: 1px solid #e5e7eb; text-align: right;">${item.unitPrice}</td>
      <td style="padding: 12px; border-bottom: 1px solid #e5e7eb; text-align: right; font-weight: 600;">${item.amount}</td>
    </tr>
  `).join('') || '';

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Invoice ${vars.invoiceNumber}</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f3f4f6; line-height: 1.5;">
  
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 600px; margin: 0 auto; background-color: #ffffff;">
    <!-- Header -->
    <tr>
      <td style="padding: 32px 32px 24px 32px; background-color: #10b981;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
          <tr>
            <td>
              ${vars.companyLogo ? `<img src="${vars.companyLogo}" alt="${vars.companyName}" style="height: 40px; width: auto;">` : `<h1 style="margin: 0; font-size: 24px; font-weight: 700; color: #ffffff;">${vars.companyName}</h1>`}
            </td>
            <td style="text-align: right;">
              <span style="font-size: 14px; color: rgba(255,255,255,0.9); font-weight: 600; background-color: rgba(255,255,255,0.2); padding: 6px 12px; border-radius: 6px;">INVOICE</span>
            </td>
          </tr>
        </table>
      </td>
    </tr>

    <!-- Invoice Details -->
    <tr>
      <td style="padding: 32px 32px 24px 32px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
          <tr>
            <td style="vertical-align: top;">
              <p style="margin: 0 0 4px 0; font-size: 12px; color: #6b7280; text-transform: uppercase; letter-spacing: 0.5px;">Invoice To</p>
              <p style="margin: 0 0 4px 0; font-size: 16px; font-weight: 600; color: #111827;">${vars.clientName}</p>
            </td>
            <td style="text-align: right; vertical-align: top;">
              <table role="presentation" cellspacing="0" cellpadding="0" style="margin-left: auto;">
                <tr>
                  <td style="padding: 0 0 4px 0;">
                    <span style="font-size: 12px; color: #6b7280;">Invoice Number</span>
                  </td>
                  <td style="padding: 0 0 4px 24px; text-align: right;">
                    <span style="font-size: 14px; font-weight: 600; color: #111827; font-family: monospace;">${vars.invoiceNumber}</span>
                  </td>
                </tr>
                <tr>
                  <td style="padding: 0 0 4px 0;">
                    <span style="font-size: 12px; color: #6b7280;">Due Date</span>
                  </td>
                  <td style="padding: 0 0 4px 24px; text-align: right;">
                    <span style="font-size: 14px; font-weight: 600; color: #dc2626;">${vars.dueDate}</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </td>
    </tr>

    <!-- Amount Due Banner -->
    <tr>
      <td style="padding: 0 32px 32px 32px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background: linear-gradient(135deg, #10b981 0%, #059669 100%); border-radius: 12px;">
          <tr>
            <td style="padding: 24px; text-align: center;">
              <p style="margin: 0 0 4px 0; font-size: 14px; color: rgba(255,255,255,0.9);">Amount Due</p>
              <p style="margin: 0; font-size: 36px; font-weight: 800; color: #ffffff;">${vars.invoiceAmount}</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>

    ${vars.items && vars.items.length > 0 ? `
    <!-- Line Items -->
    <tr>
      <td style="padding: 0 32px 24px 32px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden;">
          <thead>
            <tr style="background-color: #f9fafb;">
              <th style="padding: 12px; text-align: left; font-size: 12px; font-weight: 600; color: #6b7280; text-transform: uppercase; letter-spacing: 0.5px;">Description</th>
              <th style="padding: 12px; text-align: center; font-size: 12px; font-weight: 600; color: #6b7280; text-transform: uppercase; letter-spacing: 0.5px;">Qty</th>
              <th style="padding: 12px; text-align: right; font-size: 12px; font-weight: 600; color: #6b7280; text-transform: uppercase; letter-spacing: 0.5px;">Price</th>
              <th style="padding: 12px; text-align: right; font-size: 12px; font-weight: 600; color: #6b7280; text-transform: uppercase; letter-spacing: 0.5px;">Amount</th>
            </tr>
          </thead>
          <tbody>
            ${itemsHtml}
          </tbody>
        </table>
      </td>
    </tr>
    ` : ''}

    <!-- CTA Button -->
    <tr>
      <td style="padding: 0 32px 32px 32px; text-align: center;">
        <a href="${vars.invoiceLink}" target="_blank" style="display: inline-block; padding: 16px 32px; background-color: #10b981; color: #ffffff; font-size: 16px; font-weight: 700; text-decoration: none; border-radius: 8px; box-shadow: 0 4px 6px -1px rgba(16, 185, 129, 0.3);">
          Pay Invoice Now →
        </a>
        <p style="margin: 16px 0 0 0; font-size: 12px; color: #6b7280;">
          Or copy and paste this link into your browser:<br>
          <a href="${vars.invoiceLink}" style="color: #10b981; word-break: break-all;">${vars.invoiceLink}</a>
        </p>
      </td>
    </tr>

    <!-- Footer -->
    <tr>
      <td style="padding: 32px; background-color: #f9fafb; border-top: 1px solid #e5e7eb;">
        <p style="margin: 0 0 8px 0; font-size: 14px; color: #111827; font-weight: 600;">Need help?</p>
        <p style="margin: 0 0 16px 0; font-size: 14px; color: #6b7280;">
          Contact us at <a href="mailto:${vars.supportEmail}" style="color: #10b981;">${vars.supportEmail}</a>
        </p>
        <p style="margin: 0; font-size: 12px; color: #9ca3af;">
          ${vars.companyAddress}
        </p>
      </td>
    </tr>
  </table>

</body>
</html>
`;

  const text = `
INVOICE ${vars.invoiceNumber}

From: ${vars.companyName}
To: ${vars.clientName}
Invoice Number: ${vars.invoiceNumber}
Due Date: ${vars.dueDate}

Amount Due: ${vars.invoiceAmount}

Pay your invoice now by visiting:
${vars.invoiceLink}

Need help? Contact us at ${vars.supportEmail}

${vars.companyAddress}
`;

  return { subject, html, text };
}

// Payment Reminder Email Template
export function getPaymentReminderEmailTemplate(vars: InvoiceEmailVariables & { daysOverdue: number }): { subject: string; html: string; text: string } {
  const subject = `Reminder: Invoice ${vars.invoiceNumber} from ${vars.companyName} is ${vars.daysOverdue} days overdue`;
  
  const urgentLevel = vars.daysOverdue >= 30 ? 'URGENT' : vars.daysOverdue >= 14 ? 'Important' : 'Reminder';

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Payment Reminder - Invoice ${vars.invoiceNumber}</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f3f4f6; line-height: 1.5;">
  
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 600px; margin: 0 auto; background-color: #ffffff;">
    <!-- Header -->
    <tr>
      <td style="padding: 32px 32px 24px 32px; background-color: #dc2626;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
          <tr>
            <td>
              ${vars.companyLogo ? `<img src="${vars.companyLogo}" alt="${vars.companyName}" style="height: 40px; width: auto;">` : `<h1 style="margin: 0; font-size: 24px; font-weight: 700; color: #ffffff;">${vars.companyName}</h1>`}
            </td>
            <td style="text-align: right;">
              <span style="font-size: 14px; color: rgba(255,255,255,0.9); font-weight: 700; background-color: rgba(255,255,255,0.2); padding: 6px 12px; border-radius: 6px; text-transform: uppercase;">${urgentLevel}</span>
            </td>
          </tr>
        </table>
      </td>
    </tr>

    <!-- Overdue Notice -->
    <tr>
      <td style="padding: 32px 32px 24px 32px; text-align: center;">
        <div style="display: inline-block; width: 80px; height: 80px; background-color: #fef2f2; border-radius: 50%; margin-bottom: 16px;">
          <span style="font-size: 40px; line-height: 80px;">⚠️</span>
        </div>
        <h1 style="margin: 0 0 8px 0; font-size: 24px; font-weight: 700; color: #111827;">Payment Overdue</h1>
        <p style="margin: 0; font-size: 16px; color: #6b7280;">
          Invoice <strong>${vars.invoiceNumber}</strong> was due on <strong>${vars.dueDate}</strong> and is now <strong style="color: #dc2626;">${vars.daysOverdue} days overdue</strong>.
        </p>
      </td>
    </tr>

    <!-- Amount Due Banner -->
    <tr>
      <td style="padding: 0 32px 32px 32px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background: linear-gradient(135deg, #dc2626 0%, #b91c1c 100%); border-radius: 12px;">
          <tr>
            <td style="padding: 24px; text-align: center;">
              <p style="margin: 0 0 4px 0; font-size: 14px; color: rgba(255,255,255,0.9);">Outstanding Balance</p>
              <p style="margin: 0; font-size: 36px; font-weight: 800; color: #ffffff;">${vars.invoiceAmount}</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>

    <!-- CTA Buttons -->
    <tr>
      <td style="padding: 0 32px 32px 32px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
          <tr>
            <td style="padding: 0 8px 0 0; width: 50%;">
              <a href="${vars.invoiceLink}" target="_blank" style="display: block; padding: 16px; background-color: #10b981; color: #ffffff; font-size: 14px; font-weight: 700; text-decoration: none; border-radius: 8px; text-align: center; box-shadow: 0 4px 6px -1px rgba(16, 185, 129, 0.3);">
                Pay Now →
              </a>
            </td>
            <td style="padding: 0 0 0 8px; width: 50%;">
              <a href="mailto:${vars.supportEmail}?subject=Invoice ${vars.invoiceNumber} - Payment Issue" target="_blank" style="display: block; padding: 16px; background-color: #f3f4f6; color: #374151; font-size: 14px; font-weight: 600; text-decoration: none; border-radius: 8px; text-align: center; border: 1px solid #e5e7eb;">
                Contact Us
              </a>
            </td>
          </tr>
        </table>
      </td>
    </tr>

    <!-- Message -->
    <tr>
      <td style="padding: 0 32px 32px 32px;">
        <div style="background-color: #fefce8; border: 1px solid #fef08a; border-radius: 8px; padding: 16px;">
          <p style="margin: 0; font-size: 14px; color: #854d0e;">
            <strong>Need more time or have questions?</strong><br>
            If you're experiencing difficulties with this payment or need to discuss a payment plan, please contact us immediately. We're here to help and want to work with you to resolve this matter.
          </p>
        </div>
      </td>
    </tr>

    <!-- Invoice Details -->
    <tr>
      <td style="padding: 0 32px 32px 32px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden;">
          <tr>
            <td style="padding: 16px; background-color: #f9fafb; border-bottom: 1px solid #e5e7eb;">
              <p style="margin: 0; font-size: 14px; color: #111827;"><strong>Invoice Number:</strong> ${vars.invoiceNumber}</p>
            </td>
          </tr>
          <tr>
            <td style="padding: 16px; background-color: #f9fafb; border-bottom: 1px solid #e5e7eb;">
              <p style="margin: 0; font-size: 14px; color: #111827;"><strong>Original Due Date:</strong> ${vars.dueDate}</p>
            </td>
          </tr>
          <tr>
            <td style="padding: 16px; background-color: #f9fafb;">
              <p style="margin: 0; font-size: 14px; color: #111827;"><strong>Amount Due:</strong> <span style="color: #dc2626; font-weight: 700;">${vars.invoiceAmount}</span></p>
            </td>
          </tr>
        </table>
      </td>
    </tr>

    <!-- Footer -->
    <tr>
      <td style="padding: 32px; background-color: #f9fafb; border-top: 1px solid #e5e7eb;">
        <p style="margin: 0 0 8px 0; font-size: 14px; color: #111827; font-weight: 600;">Need help?</p>
        <p style="margin: 0 0 16px 0; font-size: 14px; color: #6b7280;">
          Contact us at <a href="mailto:${vars.supportEmail}" style="color: #10b981;">${vars.supportEmail}</a>
        </p>
        <p style="margin: 0; font-size: 12px; color: #9ca3af;">
          ${vars.companyAddress}
        </p>
        <p style="margin: 16px 0 0 0; font-size: 12px; color: #9ca3af;">
          This is an automated reminder. If you have already paid this invoice, please disregard this message.
        </p>
      </td>
    </tr>
  </table>

</body>
</html>
`;

  const text = `
PAYMENT REMINDER - Invoice ${vars.invoiceNumber}

This is ${urgentLevel.toLowerCase()}: Invoice ${vars.invoiceNumber} from ${vars.companyName} is ${vars.daysOverdue} days overdue.

Invoice Details:
- Invoice Number: ${vars.invoiceNumber}
- Original Due Date: ${vars.dueDate}
- Outstanding Balance: ${vars.invoiceAmount}

Pay your invoice now:
${vars.invoiceLink}

Need more time or have questions?
If you're experiencing difficulties with this payment, please contact us immediately at ${vars.supportEmail}.

${vars.companyAddress}

---
This is an automated reminder. If you have already paid this invoice, please disregard this message.
`;

  return { subject, html, text };
}

// Payment Confirmation Email Template
export function getPaymentConfirmationEmailTemplate(vars: InvoiceEmailVariables): { subject: string; html: string; text: string } {
  const subject = `Payment Confirmed - Invoice ${vars.invoiceNumber} from ${vars.companyName}`;
  
  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Payment Confirmed - Invoice ${vars.invoiceNumber}</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f3f4f6; line-height: 1.5;">
  
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 600px; margin: 0 auto; background-color: #ffffff;">
    <!-- Header -->
    <tr>
      <td style="padding: 32px 32px 24px 32px; background-color: #10b981;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
          <tr>
            <td>
              ${vars.companyLogo ? `<img src="${vars.companyLogo}" alt="${vars.companyName}" style="height: 40px; width: auto;">` : `<h1 style="margin: 0; font-size: 24px; font-weight: 700; color: #ffffff;">${vars.companyName}</h1>`}
            </td>
            <td style="text-align: right;">
              <span style="font-size: 14px; color: rgba(255,255,255,0.9); font-weight: 700; background-color: rgba(255,255,255,0.2); padding: 6px 12px; border-radius: 6px;">PAID</span>
            </td>
          </tr>
        </table>
      </td>
    </tr>

    <!-- Success Message -->
    <tr>
      <td style="padding: 32px 32px 24px 32px; text-align: center;">
        <div style="display: inline-block; width: 80px; height: 80px; background-color: #d1fae5; border-radius: 50%; margin-bottom: 16px;">
          <span style="font-size: 40px; line-height: 80px;">✓</span>
        </div>
        <h1 style="margin: 0 0 8px 0; font-size: 24px; font-weight: 700; color: #111827;">Payment Received!</h1>
        <p style="margin: 0; font-size: 16px; color: #6b7280;">
          Thank you, <strong>${vars.clientName}</strong>! We have received your payment of <strong>${vars.invoiceAmount}</strong> for invoice <strong>${vars.invoiceNumber}</strong>.
        </p>
      </td>
    </tr>

    <!-- Payment Details -->
    <tr>
      <td style="padding: 0 32px 32px 32px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 12px;">
          <tr>
            <td style="padding: 24px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="padding: 0 0 12px 0; border-bottom: 1px solid #dcfce7;">
                    <p style="margin: 0; font-size: 14px; color: #6b7280;">Invoice Number</p>
                    <p style="margin: 4px 0 0 0; font-size: 16px; font-weight: 600; color: #111827; font-family: monospace;">${vars.invoiceNumber}</p>
                  </td>
                </tr>
                <tr>
                  <td style="padding: 12px 0 12px 0; border-bottom: 1px solid #dcfce7;">
                    <p style="margin: 0; font-size: 14px; color: #6b7280;">Amount Paid</p>
                    <p style="margin: 4px 0 0 0; font-size: 24px; font-weight: 800; color: #10b981;">${vars.invoiceAmount}</p>
                  </td>
                </tr>
                <tr>
                  <td style="padding: 12px 0 0 0;">
                    <p style="margin: 0; font-size: 14px; color: #6b7280;">Date Paid</p>
                    <p style="margin: 4px 0 0 0; font-size: 16px; font-weight: 600; color: #111827;">${new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </td>
    </tr>

    <!-- Message -->
    <tr>
      <td style="padding: 0 32px 32px 32px;">
        <p style="margin: 0; font-size: 14px; color: #6b7280; text-align: center;">
          A receipt for your records has been attached to this email. Thank you for your business!
        </p>
      </td>
    </tr>

    <!-- CTA Button -->
    <tr>
      <td style="padding: 0 32px 32px 32px; text-align: center;">
        <a href="${vars.invoiceLink}" target="_blank" style="display: inline-block; padding: 16px 32px; background-color: #10b981; color: #ffffff; font-size: 16px; font-weight: 700; text-decoration: none; border-radius: 8px; box-shadow: 0 4px 6px -1px rgba(16, 185, 129, 0.3);">
          View Invoice →
        </a>
      </td>
    </tr>

    <!-- Footer -->
    <tr>
      <td style="padding: 32px; background-color: #f9fafb; border-top: 1px solid #e5e7eb;">
        <p style="margin: 0 0 8px 0; font-size: 14px; color: #111827; font-weight: 600;">Questions?</p>
        <p style="margin: 0 0 16px 0; font-size: 14px; color: #6b7280;">
          Contact us at <a href="mailto:${vars.supportEmail}" style="color: #10b981;">${vars.supportEmail}</a>
        </p>
        <p style="margin: 0; font-size: 12px; color: #9ca3af;">
          ${vars.companyAddress}
        </p>
      </td>
    </tr>
  </table>

</body>
</html>
`;

  const text = `
PAYMENT CONFIRMED - Invoice ${vars.invoiceNumber}

Thank you, ${vars.clientName}!

We have received your payment of ${vars.invoiceAmount} for invoice ${vars.invoiceNumber}.

Payment Details:
- Invoice Number: ${vars.invoiceNumber}
- Amount Paid: ${vars.invoiceAmount}
- Date Paid: ${new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}

A receipt for your records has been sent with this confirmation.

View your invoice:
${vars.invoiceLink}

Questions? Contact us at ${vars.supportEmail}

${vars.companyAddress}

Thank you for your business!
`;

  return { subject, html, text };
}
