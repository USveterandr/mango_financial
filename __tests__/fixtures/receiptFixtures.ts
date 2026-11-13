export const TEST_RECEIPT_FIXTURES = {
  clean_grocery: {
    rawText: [
      'WELCOME TO',
      "TRADER JOE'S #124",
      'AUSTIN TX',
      'Date: 2026-11-05',
      'ORGANIC BANANAS        1.99',
      'ALMOND BUTTER          6.49',
      'SOURDOUGH BREAD        4.49',
      'WILD SALMON FILLET    14.99',
      'SUBTOTAL              27.96',
      'SALES TAX              2.31',
      'TOTAL                $30.27',
    ].join('\n'),
  },
  utility_bill: {
    rawText: [
      'CON EDISON ELECTRIC',
      'Account Statement',
      'Billing Date: 11/04/2026',
      'Supply Charges        58.10',
      'Delivery Charges      44.30',
      'SUBTOTAL             102.40',
      'TAX                    9.12',
      'AMOUNT DUE          $111.52',
    ].join('\n'),
  },
  noisy_ocr_ambiguous: {
    rawText: [
      'BLUE BOTTLE COFFEE',
      '2026-11-05',
      '2x CAPPUCCINO         11.50',
      'ALMOND CROISSANT       6.25',
      'TAX                    1.55',
      'TOTAL                $19.3O',
    ].join('\n'),
  },
} as const;

