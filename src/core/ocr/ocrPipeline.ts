import * as FileSystem from 'expo-file-system/legacy';
import {
  parseReceiptText,
  type ParsedReceiptFields,
} from '@/core/parsers/receiptParser';
import { supabase, isSupabaseConfigured } from '@/services/supabase';

export interface DocumentScanResult {
  layerUsed: 'mlkit_layer1' | 'gemini_flash' | 'gemini_pro' | 'fallback_vision_textract';
  parsed: ParsedReceiptFields;
  rawText: string;
}

/**
 * Runs the production 3-Layer Reading Pipeline on a captured or imported image URI:
 *   - Layer 1: On-device Google ML Kit Text Recognition (Latin script).
 *   - Gate: Checks confidence >= 0.85 and mathematical reconciliation (`subtotal + tax == total`).
 *   - Layer 2: When Layer 1 confidence is low or unavailable, encodes the image and invokes
 *     the backend `process-document` Edge Function (Gemini 2.5 Flash -> Gemini 2.5 Pro -> Cloud Vision/Textract).
 *   - Layer 3: Normalizes structured fields and preserves uncertain-amount flags for user review.
 */
export async function runThreeLayerDocumentPipeline(
  imageUri: string
): Promise<DocumentScanResult> {
  let rawOcrText = '';
  let layer1Succeeded = false;

  // Layer 1: On-device Google ML Kit Text Recognition
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const MlKitTextRecognition = require('@react-native-ml-kit/text-recognition').default;
    if (MlKitTextRecognition && typeof MlKitTextRecognition.recognize === 'function') {
      const mlResult = await MlKitTextRecognition.recognize(imageUri);
      if (mlResult?.text && mlResult.text.trim().length > 0) {
        rawOcrText = mlResult.text;
        layer1Succeeded = true;
      }
    }
  } catch {
    layer1Succeeded = false;
  }

  if (layer1Succeeded && rawOcrText.trim().length > 0) {
    const layer1Parsed = parseReceiptText(rawOcrText, 0.94);

    // If Layer 1 is high-confidence and mathematically reconciled, return immediately (Free & Private)
    if (!layer1Parsed.shouldEscalateToLayer2) {
      return {
        layerUsed: 'mlkit_layer1',
        parsed: layer1Parsed,
        rawText: rawOcrText,
      };
    }
  }

  // Layer 2: Escalate to Cloud Gemini 2.5 Flash / Pro via our Supabase Edge Function
  if (isSupabaseConfigured) {
    let base64Data: string | undefined;
    try {
      if (imageUri.startsWith('file://') || imageUri.startsWith('content://')) {
        base64Data = await FileSystem.readAsStringAsync(imageUri, {
          encoding: FileSystem.EncodingType.Base64,
        });
      }
    } catch {
      base64Data = undefined;
    }

    const { data, error } = await supabase.functions.invoke('process-document', {
      body: {
        base64Data,
        mimeType: 'image/jpeg',
        rawTextHint: rawOcrText || undefined,
        sourceType: 'receipt',
      },
    });

    if (error) {
      const status = (error as { context?: { status?: number } }).context?.status;
      if (status === 402) throw new Error('SCAN_QUOTA_EXCEEDED');
      throw new Error(error.message || 'Cloud OCR service returned an error.');
    }

    if (data?.parsed) {
      const p = data.parsed as {
        merchantName?: string;
        transactionDate?: string;
        subtotalCents?: number | null;
        taxCents?: number;
        totalCents?: number;
        currency?: string;
        overallConfidence?: number;
        uncertainFields?: string[];
      };
      const uncertain = Array.isArray(p.uncertainFields) ? p.uncertainFields : [];
      return {
        layerUsed: data.layerUsed ?? 'gemini_flash',
        rawText: rawOcrText,
        parsed: {
          merchantName: p.merchantName || 'Receipt',
          transactionDate:
            p.transactionDate || new Date().toISOString().slice(0, 10),
          subtotalCents: p.subtotalCents ?? null,
          taxCents: p.taxCents ?? 0,
          totalCents: p.totalCents ?? 0,
          currency: p.currency || 'USD',
          overallConfidence: p.overallConfidence ?? 0.9,
          shouldEscalateToLayer2: false,
          escalationReason: null,
          fieldConfidences: {
            merchant: p.overallConfidence ?? 0.9,
            date: p.overallConfidence ?? 0.9,
            amount: uncertain.includes('amount') ? 0.55 : (p.overallConfidence ?? 0.95),
            tax: p.overallConfidence ?? 0.9,
            uncertain_fields: uncertain,
          },
        },
      };
    }
  }

  // If Layer 1 extracted text (even with low confidence) and Cloud Layer 2 is not configured yet,
  // return Layer 1's parsed fields with `uncertain_fields` flagged so the user can review and confirm side-by-side.
  if (rawOcrText.trim().length > 0) {
    const parsedWithSafety = parseReceiptText(rawOcrText, 0.75);
    return {
      layerUsed: 'mlkit_layer1',
      parsed: parsedWithSafety,
      rawText: rawOcrText,
    };
  }

  // Neither on-device ML Kit native binary nor Cloud Layer 2 backend was reachable;
  // open the side-by-side review screen with empty/uncertain fields so the user can still file the attached photo.
  return {
    layerUsed: 'mlkit_layer1',
    rawText: '',
    parsed: {
      merchantName: '',
      transactionDate: new Date().toISOString().slice(0, 10),
      subtotalCents: null,
      taxCents: 0,
      totalCents: 0,
      currency: 'USD',
      overallConfidence: 0,
      shouldEscalateToLayer2: true,
      escalationReason: 'Native ML Kit or Cloud OCR backend required for automatic text extraction',
      fieldConfidences: {
        merchant: 0,
        date: 1.0,
        amount: 0,
        tax: 0,
        uncertain_fields: ['amount'],
      },
    },
  };
}
