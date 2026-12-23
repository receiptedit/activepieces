import { createCustomApiCallAction } from '@activepieces/pieces-common';
import { createPiece, PieceCategory } from '@activepieces/pieces-framework';
import { calculateInvoiceTotalsAction } from './lib/actions/calculate-invoice-totals';
import { calculateReceiptTotalsAction } from './lib/actions/calculate-receipt-totals';
import { createInvoiceAction } from './lib/actions/create-invoice';
import { createReceiptAction } from './lib/actions/create-receipt';
import { getSalesTaxByStateAction } from './lib/actions/get-sales-tax-by-state';
import { getSalesTaxByZipAction } from './lib/actions/get-sales-tax-by-zip';
import { listLayoutsAction } from './lib/actions/list-layouts';
import { validateEinvoiceAction } from './lib/actions/validate-einvoice';
import { receipteditAuth } from './lib/auth';
import { receipteditClient } from './lib/common/client';

export const receiptedit = createPiece({
  displayName: 'ReceiptEdit',
  description:
    'Make invoice and receipt PDFs and EU e-invoices, work out totals, look up US sales tax and check e-invoice files with the free ReceiptEdit API.',
  auth: receipteditAuth,
  minimumSupportedRelease: '0.92.0',
  logoUrl: 'https://cdn.activepieces.com/pieces/receiptedit.png',
  categories: [PieceCategory.ACCOUNTING, PieceCategory.CONTENT_AND_FILES],
  authors: ['receiptedit'],
  actions: [
    createInvoiceAction,
    createReceiptAction,
    calculateInvoiceTotalsAction,
    calculateReceiptTotalsAction,
    getSalesTaxByZipAction,
    getSalesTaxByStateAction,
    listLayoutsAction,
    validateEinvoiceAction,
    createCustomApiCallAction({
      auth: receipteditAuth,
      baseUrl: () => receipteditClient.API_BASE_URL,
      authMapping: async (auth) => ({
        Authorization: `Bearer ${receipteditClient.apiKeyOf({ auth })}`,
      }),
    }),
  ],
  triggers: [],
});
