import { createAction, Property } from '@activepieces/pieces-framework';
import { receipteditAuth } from '../auth';
import { receipteditClient } from '../common/client';
import { receipteditDocuments } from '../common/document';
import { receipteditProps } from '../common/props';
import { receipteditOutputSchemas } from '../output-schemas';

export const createInvoiceAction = createAction({
  auth: receipteditAuth,
  name: 'create_invoice',
  classification: 'WRITE',
  displayName: 'Create Invoice PDF',
  description:
    'Make an invoice, quote, estimate, credit note, purchase order or packing slip as a PDF or PNG, or an EU e-invoice.',
  audience: 'both',
  aiMetadata: {
    description:
      'Make a new invoice-type document (invoice, quote, estimate, proforma, credit note, purchase order or packing slip) for the seller and return the file plus a download URL valid for 24 hours. Can also make Factur-X, XRechnung or Peppol e-invoices. Use Calculate Invoice Totals to only work out amounts without making a file. Each call makes and counts a new document unless the same Idempotency Key and body are sent again within 24 hours.',
    idempotent: false,
  },
  props: {
    ...receipteditProps.seller(),
    ...receipteditProps.buyer(),
    items: receipteditProps.items(),
    ...receipteditProps.pricing({ kind: 'invoice' }),
    documentType: receipteditProps.documentType({ kind: 'invoice' }),
    ...receipteditProps.documentDetails({ kind: 'invoice' }),
    dueDate: Property.ShortText({
      displayName: 'Due Date',
      description: 'Due date (or delivery date on purchase orders) as YYYY-MM-DD, for example 2027-01-18.',
      required: false,
      placeholder: '2027-01-18',
    }),
    paymentDetails: Property.LongText({
      displayName: 'Payment Details',
      description: 'How to pay, up to 500 characters, for example bank details or a payment link.',
      required: false,
      advanced: true,
    }),
    terms: Property.LongText({
      displayName: 'Terms',
      description: 'Payment terms printed on the invoice, for example "Net 30".',
      required: false,
      advanced: true,
    }),
    validUntil: Property.ShortText({
      displayName: 'Valid Until',
      description: 'For quotes, estimates and proforma invoices, as YYYY-MM-DD, for example 2027-01-31.',
      required: false,
      advanced: true,
    }),
    einvoiceFormat: Property.StaticDropdown({
      displayName: 'E-Invoice Format',
      description:
        'Make an EU e-invoice instead of a plain file. E-invoices need net prices, a number, a date, and the seller and buyer street, city, postal code and country (set them in Additional Fields). XRechnung also needs a buyer reference and payment details. Every file is checked against the official rules.',
      required: false,
      defaultValue: 'none',
      advanced: true,
      options: { options: receipteditProps.EINVOICE_FORMATS },
    }),
    additionalFields: receipteditProps.additionalFields({ kind: 'invoice' }),
    idempotencyKey: receipteditProps.idempotencyKey(),
  },
  propertyGroups: [
    { key: 'seller', display: 'section', label: 'Your business', props: ['sellerName', 'sellerAddress', 'sellerEmail'] },
    { key: 'buyer', display: 'section', label: 'Customer', props: ['buyerName', 'buyerAddress', 'buyerEmail'] },
    { key: 'lines', display: 'section', label: 'Items and tax', props: ['items', 'taxRate', 'currency'] },
    {
      key: 'document',
      display: 'section',
      label: 'Document',
      props: ['documentType', 'number', 'date', 'dueDate', 'language', 'format', 'layout', 'notes'],
    },
  ],
  outputSchema: receipteditOutputSchemas.createdDocument,
  async run({ auth, propsValue, files }) {
    const body = receipteditDocuments.buildBody({ values: propsValue, kind: 'invoice', mode: 'document' });
    return await receipteditDocuments.createDocument({
      apiKey: receipteditClient.apiKeyOf({ auth }),
      kind: 'invoice',
      body,
      idempotencyKey: propsValue.idempotencyKey,
      files,
    });
  },
});
