import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.VITE_SUPABASE_URL || 'https://tblltpsyidnidyokbtoj.supabase.co';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;

const supabase = createClient(supabaseUrl, supabaseServiceKey || '', {
  auth: { persistSession: false }
});

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const page = parseInt(searchParams.get('page') || '1');
  const limit = parseInt(searchParams.get('limit') || '10');
  const status = searchParams.get('status');
  const search = searchParams.get('search');
  const startDate = searchParams.get('startDate');
  const endDate = searchParams.get('endDate');
  const clientId = searchParams.get('clientId');

  const offset = (page - 1) * limit;

  try {
    let query = supabase
      .from('invoices')
      .select('*, client:clients(id, name, email)', { count: 'exact' })
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (status && status !== 'all') {
      query = query.eq('status', status);
    }

    if (search) {
      query = query.or(`invoice_number.ilike.%${search}%,client.name.ilike.%${search}%`);
    }

    if (startDate) {
      query = query.gte('issue_date', startDate);
    }

    if (endDate) {
      query = query.lte('issue_date', endDate);
    }

    if (clientId) {
      query = query.eq('client_id', clientId);
    }

    const { data: invoices, error, count } = await query;

    if (error) {
      return NextResponse.json({ error: 'Failed to fetch invoices' }, { status: 500 });
    }

    return NextResponse.json({
      invoices: invoices || [],
      total: count || 0,
      page,
      limit,
      totalPages: Math.ceil((count || 0) / limit)
    });
  } catch (error) {
    console.error('Error fetching invoices:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { 
      client_id, 
      invoice_number, 
      issue_date, 
      due_date, 
      currency, 
      items, 
      notes, 
      terms,
      discount_amount = 0
    } = body;

    if (!client_id) {
      return NextResponse.json({ error: 'Client is required' }, { status: 400 });
    }

    if (!items || items.length === 0) {
      return NextResponse.json({ error: 'At least one line item is required' }, { status: 400 });
    }

    const validItems = items.filter(item => item.description && item.quantity > 0 && item.unit_price >= 0);
    if (validItems.length === 0) {
      return NextResponse.json({ error: 'At least one valid line item is required' }, { status: 400 });
    }

    const subtotal = validItems.reduce((sum: number, item: any) => 
      sum + (item.quantity * item.unit_price), 0);
    const taxAmount = validItems.reduce((sum: number, item: any) => 
      sum + (item.quantity * item.unit_price * (item.tax_rate || 0) / 100), 0);
    const totalAmount = subtotal + taxAmount - discount_amount;

    const invoiceNum = invoice_number || `INV-${Date.now().toString().slice(-8)}`;

    const { data: invoice, error: invoiceError } = await supabase
      .from('invoices')
      .insert({
        invoice_number: invoiceNum,
        client_id,
        issue_date,
        due_date,
        currency: currency || 'USD',
        subtotal,
        tax_amount: taxAmount,
        discount_amount,
        total_amount: totalAmount,
        notes,
        terms,
        status: 'draft'
      })
      .select()
      .single();

    if (invoiceError) {
      console.error('Invoice creation error:', invoiceError);
      return NextResponse.json({ error: 'Failed to create invoice' }, { status: 500 });
    }

    const lineItems = validItems.map((item: any) => ({
      invoice_id: invoice.id,
      description: item.description,
      quantity: item.quantity,
      unit_price: item.unit_price,
      tax_rate: item.tax_rate || 0,
      amount: item.quantity * item.unit_price
    }));

    const { error: itemsError } = await supabase
      .from('invoice_items')
      .insert(lineItems);

    if (itemsError) {
      console.error('Line items creation error:', itemsError);
      await supabase.from('invoices').delete().eq('id', invoice.id);
      return NextResponse.json({ error: 'Failed to create line items' }, { status: 500 });
    }

    const { data: fullInvoice } = await supabase
      .from('invoices')
      .select('*, client:clients(*), items:invoice_items(*)')
      .eq('id', invoice.id)
      .single();

    return NextResponse.json(fullInvoice, { status: 201 });
  } catch (error) {
    console.error('Error creating invoice:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}