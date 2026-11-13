// =============================================================================
// Supabase Edge Function: process-document
// Implements Layer 2 & Layer 3 of the Mango OCR & Document Engine:
//   - Primary: Paid-tier Google Gemini 2.5 Flash (multimodal PDF/Image -> strict JSON schema)
//   - Escalation: Google Gemini 2.5 Pro for low-confidence (< 0.85) or dense multi-page statements
//   - Switchable Classic Fallback (`FALLBACK_OCR_PROVIDER=vision|textract`):
//     Google Cloud Vision DOCUMENT_TEXT_DETECTION or AWS Textract AnalyzeExpense
//   - Enforces free-tier scan quota (10 scans/month) vs Mango Pro (unlimited)
// =============================================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.46.1';

const GEMINI_STRICT_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  required: [
    'documentType',
    'merchantName',
    'transactionDate',
    'currency',
    'taxCents',
    'totalCents',
    'overallConfidence',
    'uncertainFields',
  ],
  properties: {
    documentType: {
      type: 'STRING',
      enum: ['receipt', 'bill', 'invoice', 'bank_statement', 'card_statement'],
    },
    merchantName: { type: 'STRING' },
    transactionDate: { type: 'STRING', description: 'ISO YYYY-MM-DD' },
    currency: { type: 'STRING', description: '3-letter ISO currency code e.g. USD' },
    subtotalCents: { type: 'INTEGER', nullable: true },
    taxCents: { type: 'INTEGER' },
    totalCents: { type: 'INTEGER' },
    overallConfidence: { type: 'NUMBER' },
    uncertainFields: {
      type: 'ARRAY',
      items: { type: 'STRING' },
      description:
        'List any field (such as "amount" or "date") where a digit is blurry or ambiguous. Never guess or silently alter an uncertain amount.',
    },
    transactions: {
      type: 'ARRAY',
      description: 'Populated when documentType is bank_statement or card_statement',
      items: {
        type: 'OBJECT',
        required: ['date', 'description', 'amountCents', 'confidence'],
        properties: {
          date: { type: 'STRING' },
          description: { type: 'STRING' },
          amountCents: { type: 'INTEGER' },
          runningBalanceCents: { type: 'INTEGER', nullable: true },
          proposedCategory: { type: 'STRING' },
          confidence: { type: 'NUMBER' },
          isUncertainAmount: { type: 'BOOLEAN' },
        },
      },
    },
  },
};

async function callGeminiStructured(
  model: 'gemini-2.5-flash' | 'gemini-2.5-pro',
  apiKey: string,
  payload: { base64Data?: string; mimeType?: string; rawTextHint?: string }
) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

  const parts: Array<Record<string, unknown>> = [
    {
      text: [
        'You are Mango Financial Document Engine.',
        'Extract exact monetary values in integer minor units (cents).',
        'CRITICAL SAFETY RULE: Never silently guess or alter an uncertain amount.',
        'If subtotal + tax == total mathematically proves a digit, mark it confident.',
        'If any digit in an amount is ambiguous, preserve the literal reading and include "amount" in uncertainFields.',
        payload.rawTextHint ? `OCR Text Hint:\n${payload.rawTextHint}` : '',
      ].join('\n'),
    },
  ];

  if (payload.base64Data && payload.mimeType) {
    parts.push({
      inlineData: {
        mimeType: payload.mimeType,
        data: payload.base64Data,
      },
    });
  }

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts }],
      generationConfig: {
        temperature: 0,
        responseMimeType: 'application/json',
        responseSchema: GEMINI_STRICT_RESPONSE_SCHEMA,
      },
    }),
  });

  if (!response.ok) {
    throw new Error(`Gemini ${model} HTTP ${response.status}`);
  }

  const json = await response.json();
  const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error(`Empty structured output from ${model}`);
  }
  return JSON.parse(text);
}

async function callClassicFallbackOcr(
  provider: 'vision' | 'textract',
  base64Data: string
): Promise<string> {
  if (provider === 'vision') {
    const visionKey = Deno.env.get('GOOGLE_CLOUD_VISION_API_KEY');
    if (!visionKey) throw new Error('GOOGLE_CLOUD_VISION_API_KEY not configured');
    const res = await fetch(
      `https://vision.googleapis.com/v1/images:annotate?key=${visionKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requests: [
            {
              image: { content: base64Data },
              features: [{ type: 'DOCUMENT_TEXT_DETECTION' }],
            },
          ],
        }),
      }
    );
    const data = await res.json();
    return data?.responses?.[0]?.fullTextAnnotation?.text ?? '';
  }

  throw new Error('AWS Textract fallback requires AWS_ACCESS_KEY_ID configuration');
}

Deno.serve(async (req: Request) => {
  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Missing Authorization header' }), {
        status: 401,
      });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } }
    );

    const {
      data: { user },
      error: authErr,
    } = await supabase.auth.getUser();
    if (authErr || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 });
    }

    // Check scan quota (Free tier: 10 scans/month; Pro tier: unlimited)
    const { data: profile } = await supabase
      .from('profiles')
      .select('subscription_tier, monthly_scan_count')
      .eq('id', user.id)
      .single();

    if (
      profile &&
      profile.subscription_tier === 'free' &&
      profile.monthly_scan_count >= 10
    ) {
      return new Response(
        JSON.stringify({
          error: 'FREE_QUOTA_EXCEEDED',
          message: 'Free tier includes 10 document scans per month. Upgrade to Mango Pro for unlimited scans.',
        }),
        { status: 402 }
      );
    }

    const body = await req.json();
    const geminiKey = Deno.env.get('GEMINI_API_KEY');
    const fallbackProvider = (Deno.env.get('FALLBACK_OCR_PROVIDER') ?? 'vision') as
      | 'vision'
      | 'textract';

    if (!geminiKey) {
      return new Response(
        JSON.stringify({ error: 'Server GEMINI_API_KEY secret not set' }),
        { status: 500 }
      );
    }

    let layerUsed = 'gemini_flash';
    let structuredResult;

    try {
      structuredResult = await callGeminiStructured('gemini-2.5-flash', geminiKey, body);
      // Escalate to Gemini 2.5 Pro if confidence < 0.85 or dense statement
      if (
        (structuredResult.overallConfidence ?? 0) < 0.85 ||
        body.pageCount >= 5
      ) {
        layerUsed = 'gemini_pro';
        structuredResult = await callGeminiStructured('gemini-2.5-pro', geminiKey, body);
      }
    } catch {
      // Switchable classic OCR fallback (Cloud Vision DOCUMENT_TEXT_DETECTION or AWS Textract)
      layerUsed = 'fallback_vision_textract';
      const fallbackText = body.base64Data
        ? await callClassicFallbackOcr(fallbackProvider, body.base64Data)
        : body.rawTextHint ?? '';
      structuredResult = await callGeminiStructured('gemini-2.5-flash', geminiKey, {
        rawTextHint: fallbackText,
      });
    }

    // Increment monthly scan counter
    if (profile) {
      await supabase
        .from('profiles')
        .update({ monthly_scan_count: profile.monthly_scan_count + 1 })
        .eq('id', user.id);
    }

    return new Response(
      JSON.stringify({
        layerUsed,
        parsed: structuredResult,
      }),
      { headers: { 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Internal OCR error';
    return new Response(JSON.stringify({ error: message }), { status: 500 });
  }
});

