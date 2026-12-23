import { createAction, Property } from '@activepieces/pieces-framework';
import { receipteditAuth } from '../auth';
import { receipteditDocuments } from '../common/document';
import { receipteditProps } from '../common/props';
import { receipteditOutputSchemas } from '../output-schemas';

export const calculateReceiptTotalsAction = createAction({
  auth: receipteditAuth,
  requireAuth: false,
  name: 'calculate_receipt_totals',
  classification: 'READ',
  displayName: 'Calculate Receipt Totals',
  description: 'Work out the subtotal, tax, tip and total of a receipt without making a file. No API key needed.',
  audience: 'both',
  aiMetadata: {
    description:
      'Compute receipt amounts (line amounts, subtotal, discount, tax, tip, total, amount paid) with the same rules ReceiptEdit uses on the printed receipt, without making or counting a document. Use before Create Receipt PDF to check numbers, or alone as a calculator. Free, needs no key, and safe to repeat.',
    idempotent: true,
  },
  props: {
    items: receipteditProps.items(),
    ...receipteditProps.pricing({ kind: 'receipt' }),
    tip: Property.Number({
      displayName: 'Tip',
      description: 'Tip added to the total, for example 5.',
      required: false,
      advanced: true,
    }),
    documentType: receipteditProps.documentType({ kind: 'receipt' }),
    additionalFields: receipteditProps.additionalFields({ kind: 'receipt' }),
  },
  outputSchema: receipteditOutputSchemas.totals,
  async run({ propsValue }) {
    return await receipteditDocuments.calculateTotals({
      kind: 'receipt',
      body: receipteditDocuments.buildBody({ values: propsValue, kind: 'receipt', mode: 'totals' }),
    });
  },
});
