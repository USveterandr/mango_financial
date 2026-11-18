import { jsPDF } from 'jspdf';
import { Invoice, Client, InvoiceItem } from '../components/invoices/types';

interface InvoicePDFOptions {
  companyName?: string;
  companyLogo?: string;
  companyAddress?: string;
  companyEmail?: string;
  companyPhone?: string;
  accentColor?: string;
}

export async function generateInvoicePDF(
  invoice: Invoice,
  items: InvoiceItem[],
  client: Client,
  options: InvoicePDFOptions = {}
): Promise<Blob> {
  const {
    companyName = 'Your Business',
    companyLogo,
    companyAddress = '',
    companyEmail = '',
    companyPhone = '',
    accentColor = '#10b981',
  } = options;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 20;
  const contentWidth = pageWidth - margin * 2;
  let y = margin;

  doc.setFillColor(16, 185, 129);
  doc.rect(0, 0, pageWidth, 45, 'F');
  
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(24);
  doc.setFont('helvetica', 'bold');
  doc.text('INVOICE', margin, 25);
  
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(companyName, margin, 35);
  
  doc.text(`Invoice #: ${invoice.invoice_number}`, pageWidth - margin, 18, { align: 'right' });
  doc.text(`Date: ${formatDate(invoice.issue_date)}`, pageWidth - margin, 25, { align: 'right' });
  doc.text(`Due: ${formatDate(invoice.due_date)}`, pageWidth - margin, 32, { align: 'right' });

  y = 55;

  if (companyLogo) {
    try {
      doc.addImage(companyLogo, 'PNG', margin, y, 30, 15);
    } catch {}
  }

  doc.setTextColor(100, 100, 100);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.text('FROM', margin, y + 5);
  doc.setFont('helvetica', 'normal');
  doc.text(companyName, margin, y + 11);
  if (companyAddress) doc.text(companyAddress, margin, y + 16);
  if (companyPhone) doc.text(companyPhone, margin, y + 21);
  if (companyEmail) doc.text(companyEmail, margin, y + 26);

  const billToX = pageWidth / 2 + 10;
  doc.setFont('helvetica', 'bold');
  doc.text('BILL TO', billToX, y + 5);
  doc.setFont('helvetica', 'normal');
  doc.text(client.name, billToX, y + 11);
  if (client.address_line1) doc.text(client.address_line1, billToX, y + 16);
  const cityLine = [client.city, client.state, client.postal_code].filter(Boolean).join(', ');
  if (cityLine) doc.text(cityLine, billToX, y + 21);
  if (client.email) doc.text(client.email, billToX, y + 26);

  y = 95;

  doc.setFillColor(245, 245, 245);
  doc.rect(margin, y, contentWidth, 10, 'F');
  
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(100, 100, 100);
  
  const colWidths = [contentWidth * 0.4, 15, 22, 18, 22];
  let x = margin + 2;
  
  doc.text('Description', x, y + 7);
  x += colWidths[0];
  doc.text('Qty', x, y + 7);
  x += colWidths[1];
  doc.text('Price', x, y + 7);
  x += colWidths[2];
  doc.text('Tax', x, y + 7);
  x += colWidths[3];
  doc.text('Amount', x, y + 7);

  y += 12;
  doc.setDrawColor(200, 200, 200);
  doc.setLineWidth(0.1);
  doc.line(margin, y - 2, pageWidth - margin, y - 2);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(50, 50, 50);
  doc.setFontSize(9);

  items.forEach((item, index) => {
    x = margin + 2;
    
    const descriptionLines = doc.splitTextToSize(item.description || 'Item', colWidths[0] - 4);
    doc.text(descriptionLines.slice(0, 2), x, y + 5);
    const lineHeight = Math.min(descriptionLines.length, 2) * 5 + 2;
    
    x += colWidths[0];
    doc.text(item.quantity.toString(), x, y + 5);
    
    x += colWidths[1];
    doc.text(formatCurrency(item.unit_price, invoice.currency), x, y + 5);
    
    x += colWidths[2];
    doc.text(`${item.tax_rate}%`, x, y + 5);
    
    x += colWidths[3];
    const amount = item.quantity * item.unit_price * (1 + item.tax_rate / 100);
    doc.text(formatCurrency(amount, invoice.currency), x, y + 5);
    
    y += Math.max(lineHeight, 10);
    
    if (index < items.length - 1) {
      doc.setDrawColor(230, 230, 230);
      doc.line(margin, y - 2, pageWidth - margin, y - 2);
    }
  });

  y += 8;

  const totalsX = pageWidth - margin - 70;
  
  doc.setTextColor(100, 100, 100);
  doc.text('Subtotal:', totalsX, y);
  doc.text(formatCurrency(invoice.subtotal || 0, invoice.currency), pageWidth - margin, y, { align: 'right' });
  
  y += 7;
  doc.text('Tax:', totalsX, y);
  doc.text(formatCurrency(invoice.tax_amount || 0, invoice.currency), pageWidth - margin, y, { align: 'right' });
  
  if ((invoice.discount_amount || 0) > 0) {
    y += 7;
    doc.setTextColor(16, 185, 129);
    doc.text('Discount:', totalsX, y);
    doc.text(`-${formatCurrency(invoice.discount_amount || 0, invoice.currency)}`, pageWidth - margin, y, { align: 'right' });
  }
  
  y += 10;
  doc.setDrawColor(16, 185, 129);
  doc.setLineWidth(0.5);
  doc.line(totalsX, y - 3, pageWidth - margin, y - 3);
  
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(30, 30, 30);
  doc.text('Total:', totalsX, y + 3);
  doc.setTextColor(16, 185, 129);
  doc.text(formatCurrency(invoice.total_amount || 0, invoice.currency), pageWidth - margin, y + 3, { align: 'right' });

  y += 20;

  if (invoice.notes) {
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(100, 100, 100);
    doc.text('Notes:', margin, y);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(80, 80, 80);
    const noteLines = doc.splitTextToSize(invoice.notes, contentWidth);
    doc.text(noteLines.slice(0, 4), margin, y + 6);
    y += 6 + Math.min(noteLines.length, 4) * 4;
  }

  if (invoice.terms) {
    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(100, 100, 100);
    doc.text('Terms & Conditions:', margin, y);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(80, 80, 80);
    const termLines = doc.splitTextToSize(invoice.terms, contentWidth);
    doc.text(termLines.slice(0, 3), margin, y + 5);
  }

  const pageHeight = doc.internal.pageSize.getHeight();
  doc.setFontSize(8);
  doc.setTextColor(150, 150, 150);
  doc.text('Thank you for your business!', pageWidth / 2, pageHeight - 15, { align: 'center' });

  return doc.output('blob');
}

export async function downloadInvoicePDF(
  invoice: Invoice,
  items: InvoiceItem[],
  client: Client,
  options: InvoicePDFOptions = {}
): Promise<void> {
  const blob = await generateInvoicePDF(invoice, items, client, options);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Invoice_${invoice.invoice_number}.pdf`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function getInvoicePDFBase64(
  invoice: Invoice,
  items: InvoiceItem[],
  client: Client,
  options: InvoicePDFOptions = {}
): Promise<string> {
  const blob = await generateInvoicePDF(invoice, items, client, options);
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64 = reader.result as string;
      resolve(base64.split(',')[1]);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export interface CpaReportData {
  periodStart: string;
  periodEnd: string;
  generatedOn: string;
  currencySymbol: string;
  totalIncome: number;
  totalExpenses: number;
  net: number;
  taxReserve: number;
  categoryTotals: { category: string; total: number }[];
  payees1099: { payee: string; total: number }[];
  transactionCount: number;
  labels: {
    title: string;
    period: string;
    generatedOn: string;
    income: string;
    expenses: string;
    net: string;
    taxReserve: string;
    categoryTotals: string;
    payees1099: string;
    thresholdNote: string;
    notTaxAdvice: string;
  };
}

// Printable CPA summary: a one- or two-page overview for the user's
// accountant. The full detail lives in the CSV export (see CpaReport.tsx).
export async function generateCpaReportPDF(data: CpaReportData): Promise<Blob> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 20;
  const contentWidth = pageWidth - margin * 2;
  let y = margin;

  const money = (n: number) => `${data.currencySymbol}${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const addPageIfNeeded = (needed: number) => {
    if (y + needed > pageHeight - 20) {
      doc.addPage();
      y = margin;
    }
  };

  doc.setFillColor(16, 185, 129);
  doc.rect(0, 0, pageWidth, 32, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text('Mango', margin, 20);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'normal');
  doc.text(data.labels.title, pageWidth - margin, 20, { align: 'right' });

  y = 44;
  doc.setTextColor(50, 50, 50);
  doc.setFontSize(10);
  doc.text(`${data.labels.period}: ${data.periodStart} — ${data.periodEnd}`, margin, y);
  y += 6;
  doc.text(`${data.labels.generatedOn}: ${data.generatedOn}`, margin, y);
  y += 6;
  doc.text(`Transactions: ${data.transactionCount}`, margin, y);
  y += 12;

  // Summary
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text(data.labels.title, margin, y);
  y += 8;
  const summaryRows: [string, number][] = [
    [data.labels.income, data.totalIncome],
    [data.labels.expenses, -data.totalExpenses],
    [data.labels.net, data.net],
    [data.labels.taxReserve, data.taxReserve],
  ];
  doc.setFontSize(10);
  for (const [label, value] of summaryRows) {
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(80, 80, 80);
    doc.text(label, margin, y);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(30, 30, 30);
    doc.text(money(value), pageWidth - margin, y, { align: 'right' });
    y += 7;
  }
  y += 6;

  // Category totals
  if (data.categoryTotals.length > 0) {
    addPageIfNeeded(20);
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(50, 50, 50);
    doc.text(data.labels.categoryTotals, margin, y);
    y += 8;
    doc.setFontSize(10);
    for (const row of data.categoryTotals.slice(0, 30)) {
      addPageIfNeeded(8);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(80, 80, 80);
      doc.text(row.category, margin, y);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(30, 30, 30);
      doc.text(money(row.total), pageWidth - margin, y, { align: 'right' });
      y += 7;
    }
    y += 6;
  }

  // 1099 candidates
  if (data.payees1099.length > 0) {
    addPageIfNeeded(20);
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(50, 50, 50);
    doc.text(data.labels.payees1099, margin, y);
    y += 8;
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 100, 100);
    const noteLines = doc.splitTextToSize(data.labels.thresholdNote, contentWidth);
    doc.text(noteLines, margin, y);
    y += noteLines.length * 5 + 4;
    doc.setFontSize(10);
    for (const row of data.payees1099.slice(0, 30)) {
      addPageIfNeeded(8);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(80, 80, 80);
      doc.text(row.payee, margin, y);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(30, 30, 30);
      doc.text(money(row.total), pageWidth - margin, y, { align: 'right' });
      y += 7;
    }
    y += 6;
  }

  // Footer note
  addPageIfNeeded(16);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(150, 150, 150);
  const footerLines = doc.splitTextToSize(data.labels.notTaxAdvice, contentWidth);
  doc.text(footerLines, margin, pageHeight - 15 - (footerLines.length - 1) * 4);

  return doc.output('blob');
}

export async function downloadCpaReportPDF(data: CpaReportData, fileName: string): Promise<void> {
  const blob = await generateCpaReportPDF(data);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function formatDate(dateStr: string): string {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function formatCurrency(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency || 'USD',
    }).format(amount);
  } catch {
    return `$${amount.toFixed(2)}`;
  }
}
