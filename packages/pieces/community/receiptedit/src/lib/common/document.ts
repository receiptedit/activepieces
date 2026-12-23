import { randomUUID } from 'crypto';
import { HttpMethod } from '@activepieces/pieces-common';
import { FilesService } from '@activepieces/pieces-framework';
import { receipteditClient } from './client';

function buildBody({ values, kind, mode }: BuildBodyParams): Record<string, unknown> {
  const extra = objectOf({ value: values['additionalFields'], label: 'Additional Fields' });
  const seller = party({
    extra: extra['seller'],
    fields: mode === 'document'
      ? {
          name: text(values['sellerName']),
          address: text(values['sellerAddress']),
          email: text(values['sellerEmail']),
          phone: text(values['sellerPhone']),
          website: text(values['sellerWebsite']),
          tax_id: text(values['sellerTaxId']),
        }
      : {},
  });
  const buyer = party({
    extra: extra['buyer'],
    fields: mode === 'document'
      ? {
          name: text(values['buyerName']),
          address: text(values['buyerAddress']),
          email: text(values['buyerEmail']),
          tax_id: text(values['buyerTaxId']),
        }
      : {},
  });
  const einvoiceFormat = kind === 'invoice' ? text(values['einvoiceFormat']) : undefined;
  const extraEinvoice = receipteditClient.isRecord(extra['einvoice']) ? extra['einvoice'] : undefined;
  const einvoice =
    einvoiceFormat && einvoiceFormat !== 'none'
      ? { ...(extraEinvoice ?? {}), format: einvoiceFormat }
      : extraEinvoice;
  const common = compact({
    document_type: text(values['documentType']),
    layout: mode === 'document' ? text(values['layout']) : undefined,
    format: mode === 'document' && !einvoice ? text(values['format']) : undefined,
    language: mode === 'document' ? text(values['language']) : undefined,
    locale: mode === 'document' ? text(values['locale']) : undefined,
    title: mode === 'document' ? text(values['title']) : undefined,
    number: mode === 'document' ? text(values['number']) : undefined,
    date: mode === 'document' ? date({ value: values['date'], label: 'Date' }) : undefined,
    currency: upper(text(values['currency'])),
    tax_rate: number({ value: values['taxRate'], label: 'Tax Rate' }),
    tax_label: text(values['taxLabel']),
    prices_include_tax: values['pricesIncludeTax'] === true ? true : undefined,
    discount: number({ value: values['discount'], label: 'Discount' }),
    discount_percent: number({ value: values['discountPercent'], label: 'Discount Percent' }),
    shipping: number({ value: values['shipping'], label: 'Shipping' }),
    amount_paid: number({ value: values['amountPaid'], label: 'Amount Paid' }),
    notes: mode === 'document' ? text(values['notes']) : undefined,
    accent_color: mode === 'document' ? text(values['accentColor']) : undefined,
    qr_code: mode === 'document' ? text(values['qrCode']) : undefined,
    barcode: mode === 'document' ? text(values['barcode']) : undefined,
    seller,
    buyer,
    items: items({ value: values['items'] }),
  });
  const specific =
    kind === 'invoice'
      ? compact({
          due_date: mode === 'document' ? date({ value: values['dueDate'], label: 'Due Date' }) : undefined,
          valid_until: mode === 'document' ? date({ value: values['validUntil'], label: 'Valid Until' }) : undefined,
          terms: mode === 'document' ? text(values['terms']) : undefined,
          payment_details: mode === 'document' ? text(values['paymentDetails']) : undefined,
          einvoice,
        })
      : compact({
          time: mode === 'document' ? text(values['time']) : undefined,
          payment_method: mode === 'document' ? text(values['paymentMethod']) : undefined,
          tip: number({ value: values['tip'], label: 'Tip' }),
        });
  const rest = Object.fromEntries(Object.entries(extra).filter(([key]) => !MERGED_KEYS.includes(key)));
  return { ...rest, ...common, ...specific };
}

async function createDocument({
  apiKey,
  kind,
  body,
  idempotencyKey,
  files,
}: CreateDocumentParams): Promise<DocumentResult> {
  const link = await receipteditClient.request({
    method: HttpMethod.POST,
    path: kind === 'invoice' ? '/invoices' : '/receipts',
    apiKey,
    body: { ...body, output: 'link' },
    idempotencyKey: text(idempotencyKey) ?? randomKey(),
  });
  const answer = receipteditClient.isRecord(link) ? link : {};
  const downloadUrl = text(answer['download_url']);
  const fileName = safeFileName({ value: text(answer['file_name']), kind });
  const saved = await saveFile({ url: downloadUrl, fileName, files });
  const einvoice = receipteditClient.isRecord(answer['einvoice']) ? answer['einvoice'] : {};
  return {
    file: saved.file,
    file_name: fileName,
    format: text(answer['format']) ?? null,
    download_url: downloadUrl ?? null,
    pdf_download_url: text(answer['pdf_download_url']) ?? null,
    expires_at: text(answer['expires_at']) ?? null,
    document_id: text(answer['document_id']) ?? null,
    einvoice_format: text(einvoice['format']) ?? null,
    einvoice_standard: text(einvoice['standard']) ?? null,
    einvoice_valid: typeof einvoice['valid'] === 'boolean' ? einvoice['valid'] : null,
    remaining_this_month: typeof answer['remaining'] === 'number' ? answer['remaining'] : null,
    download_error: saved.error,
    ...flatTotals({ totals: answer['totals'] }),
  };
}

async function calculateTotals({ kind, body }: { kind: DocumentKind; body: Record<string, unknown> }): Promise<TotalsResult> {
  const answer = await receipteditClient.request({
    method: HttpMethod.POST,
    path: kind === 'invoice' ? '/invoices/totals' : '/receipts/totals',
    body,
  });
  const record = receipteditClient.isRecord(answer) ? answer : {};
  const lines = Array.isArray(record['lines']) ? record['lines'] : [];
  return {
    ...flatTotals({ totals: record['totals'] }),
    lines: lines.filter(receipteditClient.isRecord).map((line) => ({
      description: text(line['description']) ?? '',
      quantity: numberOrNull(line['quantity']),
      unit_price: numberOrNull(line['unit_price']),
      discount: numberOrNull(line['discount']),
      amount: numberOrNull(line['amount']),
      taxes: taxText({ value: line['taxes'] }),
    })),
  };
}

function flatTotals({ totals }: { totals: unknown }): FlatTotals {
  const record = receipteditClient.isRecord(totals) ? totals : {};
  const taxes = Array.isArray(record['taxes']) ? record['taxes'] : [];
  return {
    document_type: text(record['document_type']) ?? null,
    currency: text(record['currency']) ?? null,
    subtotal: numberOrNull(record['subtotal']),
    discount: numberOrNull(record['discount']),
    tax: numberOrNull(record['tax']),
    shipping: numberOrNull(record['shipping']),
    tip: numberOrNull(record['tip']),
    total: numberOrNull(record['total']),
    amount_paid: numberOrNull(record['amount_paid']),
    balance_due: numberOrNull(record['balance_due']),
    prices_include_tax: record['prices_include_tax'] === true,
    taxes: taxes.filter(receipteditClient.isRecord).map((tax) => ({
      label: text(tax['label']) ?? '',
      rate: numberOrNull(tax['rate']),
      amount: numberOrNull(tax['amount']),
      taxable_amount: numberOrNull(tax['taxable_amount']),
    })),
  };
}

async function saveFile({
  url,
  fileName,
  files,
}: {
  url: string | undefined;
  fileName: string;
  files: FilesService;
}): Promise<{ file: string | null; error: string | null }> {
  if (!url) {
    return { file: null, error: 'ReceiptEdit made the document but sent no download link.' };
  }
  try {
    const data = await receipteditClient.download({ url });
    return { file: await files.write({ fileName, data }), error: null };
  } catch (error) {
    return {
      file: null,
      error: `The document was made, but the file could not be saved in this step: ${
        error instanceof Error ? error.message : String(error)
      } Use download_url (valid for 24 hours) to get it.`,
    };
  }
}

function items({ value }: { value: unknown }): Record<string, unknown>[] {
  const list = typeof value === 'string' ? parseJson({ value, label: 'Items' }) : value;
  if (!Array.isArray(list) || list.length === 0) {
    throw new Error('Add at least one item with a description, for example "Logo design", quantity 1, unit price 450.');
  }
  return list.map((entry, index) => {
    if (!receipteditClient.isRecord(entry)) {
      throw new Error(`Item ${index + 1} must be an object with a description, quantity and unit price.`);
    }
    const description = text(entry['description']);
    if (!description) {
      throw new Error(`Item ${index + 1} needs a description.`);
    }
    const label = `Item ${index + 1}`;
    return compact({
      description,
      quantity: number({ value: entry['quantity'], label: `${label} quantity` }),
      unit_price: number({ value: entry['unit_price'], label: `${label} unit price` }),
      unit: text(entry['unit']),
      tax_rate: number({ value: entry['tax_rate'], label: `${label} tax rate` }),
      discount: number({ value: entry['discount'], label: `${label} discount` }),
      discount_percent: number({ value: entry['discount_percent'], label: `${label} discount percent` }),
      taxable: typeof entry['taxable'] === 'boolean' ? entry['taxable'] : undefined,
      tax_category: text(entry['tax_category']),
    });
  });
}

function party({
  extra,
  fields,
}: {
  extra: unknown;
  fields: Record<string, string | undefined>;
}): Record<string, unknown> | undefined {
  const merged = { ...(receipteditClient.isRecord(extra) ? extra : {}), ...compact(fields) };
  return Object.keys(merged).length > 0 ? merged : undefined;
}

function objectOf({ value, label }: { value: unknown; label: string }): Record<string, unknown> {
  if (value === undefined || value === null || value === '') {
    return {};
  }
  const parsed = typeof value === 'string' ? parseJson({ value, label }) : value;
  if (!receipteditClient.isRecord(parsed)) {
    throw new Error(`${label} must be a JSON object, for example {"shipping": 15}.`);
  }
  return parsed;
}

function parseJson({ value, label }: { value: string; label: string }): unknown {
  try {
    const parsed: unknown = JSON.parse(value);
    return parsed;
  } catch {
    throw new Error(`${label} is not valid JSON.`);
  }
}

function compact(record: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(record).filter(([, entry]) => entry !== undefined && entry !== null && entry !== '')
  );
}

function text(value: unknown): string | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value);
  }
  if (typeof value !== 'string') {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
}

function upper(value: string | undefined): string | undefined {
  return value === undefined ? undefined : value.toUpperCase();
}

function number({ value, label }: { value: unknown; label: string }): number | undefined {
  if (value === undefined || value === null || value === '') {
    return undefined;
  }
  const parsed = typeof value === 'number' ? value : Number(String(value).trim());
  if (!Number.isFinite(parsed)) {
    throw new Error(`${label} must be a number, for example 8.25.`);
  }
  return parsed;
}

function numberOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function date({ value, label }: { value: unknown; label: string }): string | undefined {
  const raw = text(value);
  if (raw === undefined) {
    return undefined;
  }
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(raw);
  if (!match) {
    throw new Error(`${label} must be a date like 2026-12-19.`);
  }
  return match[1];
}

function taxText({ value }: { value: unknown }): string {
  if (!Array.isArray(value)) {
    return '';
  }
  return value
    .filter(receipteditClient.isRecord)
    .map((tax) => `${text(tax['label']) ?? 'Tax'} ${numberOrNull(tax['rate']) ?? 0}%`)
    .join(', ');
}

function safeFileName({ value, kind }: { value: string | undefined; kind: DocumentKind }): string {
  const cleaned = (value ?? `${kind}.pdf`).replace(/[^\w.-]+/g, '-');
  return cleaned === '' ? `${kind}.pdf` : cleaned;
}

function randomKey(): string {
  return `activepieces-${randomUUID()}`;
}

const MERGED_KEYS = ['seller', 'buyer', 'einvoice', 'output'];

export const receipteditDocuments = {
  buildBody,
  createDocument,
  calculateTotals,
  text,
};

export type DocumentKind = 'invoice' | 'receipt';

type BuildBodyParams = {
  values: Record<string, unknown>;
  kind: DocumentKind;
  mode: 'document' | 'totals';
};

type CreateDocumentParams = {
  apiKey: string;
  kind: DocumentKind;
  body: Record<string, unknown>;
  idempotencyKey: unknown;
  files: FilesService;
};

type FlatTotals = {
  document_type: string | null;
  currency: string | null;
  subtotal: number | null;
  discount: number | null;
  tax: number | null;
  shipping: number | null;
  tip: number | null;
  total: number | null;
  amount_paid: number | null;
  balance_due: number | null;
  prices_include_tax: boolean;
  taxes: { label: string; rate: number | null; amount: number | null; taxable_amount: number | null }[];
};

type DocumentResult = FlatTotals & {
  file: string | null;
  file_name: string;
  format: string | null;
  download_url: string | null;
  pdf_download_url: string | null;
  expires_at: string | null;
  document_id: string | null;
  einvoice_format: string | null;
  einvoice_standard: string | null;
  einvoice_valid: boolean | null;
  remaining_this_month: number | null;
  download_error: string | null;
};

type TotalsResult = FlatTotals & {
  lines: {
    description: string;
    quantity: number | null;
    unit_price: number | null;
    discount: number | null;
    amount: number | null;
    taxes: string;
  }[];
};
