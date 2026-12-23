import { createAction } from '@activepieces/pieces-framework';
import { receipteditAuth } from '../auth';
import { receipteditDocuments } from '../common/document';
import { receipteditProps } from '../common/props';
import { receipteditOutputSchemas } from '../output-schemas';

export const calculateInvoiceTotalsAction = createAction({
  auth: receipteditAuth,
  requireAuth: false,
  name: 'calculate_invoice_totals',
  classification: 'READ',
  displayName: 'Calculate Invoice Totals',
  description: 'Work out the subtotal, discount, tax and total of an invoice without making a file. No API key needed.',
  audience: 'both',
  aiMetadata: {
    description:
      'Compute invoice amounts (line amounts, subtotal, discount, each tax, shipping, total, balance due) with the same rules ReceiptEdit uses on the printed invoice, without making or counting a document. Use before Create Invoice PDF to check numbers, or alone as a tax and total calculator. Free, needs no key, and safe to repeat.',
    idempotent: true,
  },
  props: {
    items: receipteditProps.items(),
    ...receipteditProps.pricing({ kind: 'invoice' }),
    documentType: receipteditProps.documentType({ kind: 'invoice' }),
    additionalFields: receipteditProps.additionalFields({ kind: 'invoice' }),
  },
  outputSchema: receipteditOutputSchemas.totals,
  async run({ propsValue }) {
    return await receipteditDocuments.calculateTotals({
      kind: 'invoice',
      body: receipteditDocuments.buildBody({ values: propsValue, kind: 'invoice', mode: 'totals' }),
    });
  },
});
