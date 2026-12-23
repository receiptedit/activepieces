import { createAction, Property } from '@activepieces/pieces-framework';
import { receipteditAuth } from '../auth';
import { receipteditClient } from '../common/client';
import { receipteditDocuments } from '../common/document';
import { receipteditProps } from '../common/props';
import { receipteditOutputSchemas } from '../output-schemas';

export const createReceiptAction = createAction({
  auth: receipteditAuth,
  name: 'create_receipt',
  classification: 'WRITE',
  displayName: 'Create Receipt PDF',
  description: 'Make a sales, donation or rent receipt for your business as a PDF or PNG, in a till-roll or full-page layout.',
  audience: 'both',
  aiMetadata: {
    description:
      'Make a new receipt (sales, donation or rent) for the seller and return the file plus a download URL valid for 24 hours. Use Create Invoice PDF for invoices and quotes, and Calculate Receipt Totals to only work out amounts. Each call makes and counts a new document unless the same Idempotency Key and body are sent again within 24 hours.',
    idempotent: false,
  },
  props: {
    ...receipteditProps.seller(),
    ...receipteditProps.buyer(),
    items: receipteditProps.items(),
    ...receipteditProps.pricing({ kind: 'receipt' }),
    tip: Property.Number({
      displayName: 'Tip',
      description: 'Tip added to the total, for example 5.',
      required: false,
      advanced: true,
    }),
    documentType: receipteditProps.documentType({ kind: 'receipt' }),
    ...receipteditProps.documentDetails({ kind: 'receipt' }),
    time: Property.ShortText({
      displayName: 'Time',
      description: 'Time printed on the receipt as HH:MM, for example 14:05.',
      required: false,
      placeholder: '14:05',
    }),
    paymentMethod: Property.ShortText({
      displayName: 'Payment Method',
      description: 'How the customer paid, up to 60 characters, for example "Card" or "Cash".',
      required: false,
    }),
    additionalFields: receipteditProps.additionalFields({ kind: 'receipt' }),
    idempotencyKey: receipteditProps.idempotencyKey(),
  },
  propertyGroups: [
    { key: 'seller', display: 'section', label: 'Your business', props: ['sellerName', 'sellerAddress', 'sellerEmail'] },
    { key: 'buyer', display: 'section', label: 'Customer', props: ['buyerName', 'buyerAddress', 'buyerEmail'] },
    { key: 'lines', display: 'section', label: 'Items and tax', props: ['items', 'taxRate', 'currency'] },
    {
      key: 'document',
      display: 'section',
      label: 'Receipt',
      props: ['documentType', 'number', 'date', 'time', 'paymentMethod', 'language', 'format', 'layout', 'notes'],
    },
  ],
  outputSchema: receipteditOutputSchemas.createdDocument,
  async run({ auth, propsValue, files }) {
    const body = receipteditDocuments.buildBody({ values: propsValue, kind: 'receipt', mode: 'document' });
    return await receipteditDocuments.createDocument({
      apiKey: receipteditClient.apiKeyOf({ auth }),
      kind: 'receipt',
      body,
      idempotencyKey: propsValue.idempotencyKey,
      files,
    });
  },
});
