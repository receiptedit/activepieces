import { Property } from '@activepieces/pieces-framework';

function items() {
  return Property.Array({
    displayName: 'Items',
    description:
      'The line items. Each needs a description; quantity defaults to 1. Up to 100 items. To map a list from an earlier step, pass objects with description, quantity, unit_price, and optionally unit and tax_rate.',
    required: true,
    properties: {
      description: Property.ShortText({
        displayName: 'Description',
        description: 'What was sold, for example "Logo design". Up to 200 characters.',
        required: true,
      }),
      quantity: Property.Number({
        displayName: 'Quantity',
        description: 'How many, for example 2. Defaults to 1.',
        required: false,
      }),
      unit_price: Property.Number({
        displayName: 'Unit Price',
        description: 'Price for one, for example 450 or 12.99. Leave out on packing slips.',
        required: false,
      }),
      unit: Property.ShortText({
        displayName: 'Unit',
        description: 'Optional unit printed after the quantity, for example "hours".',
        required: false,
      }),
      tax_rate: Property.Number({
        displayName: 'Line Tax Rate (%)',
        description: 'Only when this line has its own tax rate, for example 7 for 7% VAT. Leave empty to use the document Tax Rate.',
        required: false,
      }),
    },
  });
}

function pricing({ kind }: { kind: 'invoice' | 'receipt' }) {
  return {
    taxRate: Property.Number({
      displayName: 'Tax Rate (%)',
      description: 'One tax for the whole document, in percent from 0 to 100, for example 8.25. Use Get Sales Tax by ZIP to find a US rate.',
      required: false,
    }),
    currency: Property.ShortText({
      displayName: 'Currency',
      description: 'ISO 4217 code, for example USD, EUR or INR. Defaults to USD.',
      required: false,
      placeholder: 'USD',
    }),
    taxLabel: Property.ShortText({
      displayName: 'Tax Label',
      description: 'Name of the tax printed on the document, for example "Sales tax", "VAT" or "GST". Defaults to "Tax".',
      required: false,
      advanced: true,
    }),
    pricesIncludeTax: Property.Checkbox({
      displayName: 'Prices Include Tax',
      description: 'Turn on when unit prices already include tax (common with VAT and GST). The tax is worked out from the prices.',
      required: false,
      defaultValue: false,
      advanced: true,
    }),
    discount: Property.Number({
      displayName: 'Discount',
      description: 'Amount taken off the subtotal before tax, for example 20.',
      required: false,
      advanced: true,
    }),
    discountPercent: Property.Number({
      displayName: 'Discount Percent',
      description: 'Percent taken off the subtotal before tax, for example 10. Use instead of Discount.',
      required: false,
      advanced: true,
    }),
    shipping: Property.Number({
      displayName: 'Shipping',
      description: 'Added after tax and not taxed, for example 15.',
      required: false,
      advanced: true,
    }),
    amountPaid: Property.Number({
      displayName: 'Amount Paid',
      description:
        kind === 'invoice'
          ? 'Amount already paid, for example 100. The balance due is the total minus this.'
          : 'Amount paid. Defaults to the full total on receipts.',
      required: false,
      advanced: true,
    }),
  };
}

function documentType({ kind }: { kind: 'invoice' | 'receipt' }) {
  return Property.StaticDropdown({
    displayName: 'Document Type',
    description:
      kind === 'invoice'
        ? 'The kind of document. Quotes, estimates, proforma invoices and purchase orders print no balance; packing slips print no prices. Defaults to Invoice.'
        : 'The kind of receipt. Defaults to Receipt.',
    required: false,
    defaultValue: kind,
    options: {
      options: kind === 'invoice' ? INVOICE_DOCUMENT_TYPES : RECEIPT_DOCUMENT_TYPES,
    },
  });
}

function seller() {
  return {
    sellerName: Property.ShortText({
      displayName: 'Your Business Name',
      description:
        'Your business name, printed at the top, for example "Northwind Studio". Names of brands from the ReceiptEdit template catalog are refused.',
      required: true,
    }),
    sellerAddress: Property.LongText({
      displayName: 'Your Address',
      description: 'Up to 6 lines, for example "12 Harbor Road" and "Portland, OR 97201" on separate lines.',
      required: false,
    }),
    sellerEmail: Property.ShortText({
      displayName: 'Your Email',
      description: 'Printed under your address, for example billing@northwind.example.',
      required: false,
    }),
    sellerPhone: Property.ShortText({
      displayName: 'Your Phone',
      description: 'Printed under your address, for example +1 503 555 0100.',
      required: false,
      advanced: true,
    }),
    sellerWebsite: Property.ShortText({
      displayName: 'Your Website',
      description: 'For example northwind.example.',
      required: false,
      advanced: true,
    }),
    sellerTaxId: Property.ShortText({
      displayName: 'Your Tax ID',
      description: 'VAT, GST, EIN or other tax number to print, for example DE123456789.',
      required: false,
      advanced: true,
    }),
  };
}

function buyer() {
  return {
    buyerName: Property.ShortText({
      displayName: 'Customer Name',
      description: 'The customer, for example "Contoso Ltd".',
      required: false,
    }),
    buyerAddress: Property.LongText({
      displayName: 'Customer Address',
      description: 'Up to 6 lines, for example "400 Market Street" and "Denver, CO 80202" on separate lines.',
      required: false,
    }),
    buyerEmail: Property.ShortText({
      displayName: 'Customer Email',
      description: 'Printed on the document, for example accounts@contoso.example. Nothing is emailed.',
      required: false,
    }),
    buyerTaxId: Property.ShortText({
      displayName: 'Customer Tax ID',
      description: 'The customer VAT or tax number, for example FR40303265045.',
      required: false,
      advanced: true,
    }),
  };
}

function documentDetails({ kind }: { kind: 'invoice' | 'receipt' }) {
  return {
    number: Property.ShortText({
      displayName: kind === 'invoice' ? 'Invoice Number' : 'Receipt Number',
      description: `Up to 40 characters, for example ${kind === 'invoice' ? 'INV-1001' : 'R-2041'}.`,
      required: false,
    }),
    date: Property.ShortText({
      displayName: 'Date',
      description: 'Document date as YYYY-MM-DD, for example 2026-12-19. Defaults to today.',
      required: false,
      placeholder: '2026-12-19',
    }),
    language: Property.StaticDropdown({
      displayName: 'Language',
      description: 'Language of the printed labels. Your own text prints as you send it. Defaults to English.',
      required: false,
      defaultValue: 'en',
      options: { options: LANGUAGES },
    }),
    format: Property.StaticDropdown({
      displayName: 'File Format',
      description: 'PDF or PNG image. Defaults to PDF.',
      required: false,
      defaultValue: 'pdf',
      options: {
        options: [
          { label: 'PDF', value: 'pdf' },
          { label: 'PNG image', value: 'png' },
        ],
      },
    }),
    layout: Property.StaticDropdown({
      displayName: 'Layout',
      description:
        kind === 'invoice'
          ? 'Look of the invoice. Use List Layouts to see each one. Defaults to Classic.'
          : 'Look of the receipt. Use List Layouts to see each one. Defaults to Thermal.',
      required: false,
      defaultValue: kind === 'invoice' ? 'classic' : 'thermal',
      options: { options: kind === 'invoice' ? INVOICE_LAYOUTS : RECEIPT_LAYOUTS },
    }),
    notes: Property.LongText({
      displayName: 'Notes',
      description: 'Text printed at the bottom, up to 1000 characters, for example "Thank you for your business."',
      required: false,
    }),
    title: Property.ShortText({
      displayName: 'Title',
      description: 'Heading printed on the document. Defaults to the document type in the chosen language.',
      required: false,
      advanced: true,
    }),
    locale: Property.ShortText({
      displayName: 'Number and Date Format',
      description: 'Locale for numbers and dates, for example en-US or de-DE. Defaults to one that fits the language.',
      required: false,
      advanced: true,
    }),
    accentColor: Property.ShortText({
      displayName: 'Accent Color',
      description: 'Hex color for headings and lines, for example #0f766e.',
      required: false,
      advanced: true,
    }),
    qrCode: Property.ShortText({
      displayName: 'QR Code',
      description: 'A payment link, website or any text up to 1000 characters to print as a QR code.',
      required: false,
      advanced: true,
    }),
    barcode: Property.ShortText({
      displayName: 'Barcode',
      description: 'Code 128 barcode text, for example the receipt number.',
      required: false,
      advanced: true,
    }),
  };
}

function additionalFields({ kind }: { kind: 'invoice' | 'receipt' }) {
  return Property.Json({
    displayName: 'Additional Fields',
    description:
      kind === 'invoice'
        ? 'Any other request fields from the API reference (https://receiptedit.com/developers), as a JSON object. Fields set above win. E-invoices need the seller and buyer street, city, postal_code and country here, for example {"seller": {"street": "Hauptstr. 1", "city": "Berlin", "postal_code": "10115", "country": "DE"}, "einvoice": {"buyer_reference": "991-01234-56", "payment": {"iban": "DE02120300000000202051"}}}.'
        : 'Any other request fields from the API reference (https://receiptedit.com/developers), as a JSON object, for example {"custom_fields": [{"label": "Table", "value": "12"}]}. Fields set above win.',
    required: false,
    advanced: true,
  });
}

function idempotencyKey() {
  return Property.ShortText({
    displayName: 'Idempotency Key',
    description:
      'Any unique value up to 100 characters, for example your order ID. The same key and body within 24 hours return the same document and do not count again. A random key is used when empty.',
    required: false,
    advanced: true,
  });
}

const INVOICE_DOCUMENT_TYPES = [
  { label: 'Invoice', value: 'invoice' },
  { label: 'Quote', value: 'quote' },
  { label: 'Estimate', value: 'estimate' },
  { label: 'Proforma Invoice', value: 'proforma' },
  { label: 'Credit Note', value: 'credit_note' },
  { label: 'Purchase Order', value: 'purchase_order' },
  { label: 'Packing Slip', value: 'packing_slip' },
];

const RECEIPT_DOCUMENT_TYPES = [
  { label: 'Receipt', value: 'receipt' },
  { label: 'Donation Receipt', value: 'donation_receipt' },
  { label: 'Rent Receipt', value: 'rent_receipt' },
];

const INVOICE_LAYOUTS = [
  { label: 'Classic', value: 'classic' },
  { label: 'Modern', value: 'modern' },
];

const RECEIPT_LAYOUTS = [
  { label: 'Thermal (80 mm till roll)', value: 'thermal' },
  { label: 'Simple (full page)', value: 'simple' },
];

const LANGUAGES = [
  { label: 'English', value: 'en' },
  { label: 'Spanish', value: 'es' },
  { label: 'French', value: 'fr' },
  { label: 'German', value: 'de' },
  { label: 'Portuguese', value: 'pt' },
  { label: 'Italian', value: 'it' },
  { label: 'Dutch', value: 'nl' },
  { label: 'Hindi', value: 'hi' },
  { label: 'Arabic', value: 'ar' },
  { label: 'Chinese (Simplified)', value: 'zh' },
  { label: 'Japanese', value: 'ja' },
];

const EINVOICE_FORMATS = [
  { label: 'None (plain PDF or PNG)', value: 'none' },
  { label: 'Factur-X / ZUGFeRD 2 PDF', value: 'facturx' },
  { label: 'XRechnung 3.0 (UBL XML)', value: 'xrechnung' },
  { label: 'XRechnung 3.0 (CII XML)', value: 'xrechnung_cii' },
  { label: 'Peppol BIS Billing 3.0 (UBL XML)', value: 'peppol' },
];

export const receipteditProps = {
  items,
  pricing,
  documentType,
  seller,
  buyer,
  documentDetails,
  additionalFields,
  idempotencyKey,
  EINVOICE_FORMATS,
};
