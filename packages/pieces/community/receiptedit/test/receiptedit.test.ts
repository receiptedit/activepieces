import { HttpError, httpClient } from '@activepieces/pieces-common';
import { AppConnectionType, createMockActionContext } from '@activepieces/pieces-framework';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { receiptedit } from '../src';
import { calculateInvoiceTotalsAction } from '../src/lib/actions/calculate-invoice-totals';
import { calculateReceiptTotalsAction } from '../src/lib/actions/calculate-receipt-totals';
import { createInvoiceAction } from '../src/lib/actions/create-invoice';
import { createReceiptAction } from '../src/lib/actions/create-receipt';
import { getSalesTaxByStateAction } from '../src/lib/actions/get-sales-tax-by-state';
import { getSalesTaxByZipAction } from '../src/lib/actions/get-sales-tax-by-zip';
import { listLayoutsAction } from '../src/lib/actions/list-layouts';
import { validateEinvoiceAction } from '../src/lib/actions/validate-einvoice';
import { receipteditClient } from '../src/lib/common/client';

const KEY = 're_live_' + 'a'.repeat(32);
const auth = { type: AppConnectionType.SECRET_TEXT, secret_text: ` ${KEY} ` };

const TOTALS = {
  document_type: 'invoice',
  currency: 'USD',
  subtotal: 690,
  discount: 0,
  tax: 56.93,
  taxes: [{ label: 'Tax', rate: 8.25, amount: 56.93, taxable_amount: 690 }],
  prices_include_tax: false,
  shipping: 15,
  tip: 0,
  total: 761.93,
  amount_paid: 0,
  balance_due: 761.93,
};

const LINK = {
  document_id: '6f1c2f0e-1111-4222-8333-944455556666',
  download_url: 'https://receiptedit.com/api/v1/files/abc123',
  expires_at: '2026-12-24T10:00:00.000Z',
  file_name: 'invoice-INV-1001.pdf',
  format: 'pdf',
  totals: TOTALS,
  remaining: 299,
};

type Call = {
  method: string;
  url: string;
  body: unknown;
  headers: Record<string, unknown>;
  responseType: unknown;
  followRedirects: unknown;
};

type Route = {
  method: string;
  url: string;
  status?: number;
  body?: unknown;
  times?: number;
};

function mockRoutes(routes: Route[]): Call[] {
  const calls: Call[] = [];
  const used = new Map<Route, number>();
  vi.spyOn(httpClient, 'sendRequest').mockImplementation(async (request) => {
    calls.push({
      method: request.method,
      url: request.url,
      body: request.body,
      headers: { ...(request.headers ?? {}) },
      responseType: request.responseType,
      followRedirects: request.followRedirects,
    });
    const route = routes.find(
      (r) =>
        r.method === request.method &&
        r.url === request.url &&
        (r.times === undefined || (used.get(r) ?? 0) < r.times)
    );
    if (!route) {
      throw new Error(`unexpected ${request.method} ${request.url}`);
    }
    used.set(route, (used.get(route) ?? 0) + 1);
    const status = route.status ?? 200;
    if (status >= 400) {
      throw new HttpError(request.body, { status, responseBody: route.body });
    }
    return { status, headers: {}, body: route.body };
  });
  return calls;
}

function context<T>({ propsValue, withAuth = true }: { propsValue: T; withAuth?: boolean }) {
  const written: { fileName: string; data: Buffer }[] = [];
  const base = createMockActionContext({ propsValue });
  return {
    written,
    ctx: {
      ...base,
      auth: withAuth ? auth : undefined,
      files: {
        ...base.files,
        write: async ({ fileName, data }: { fileName: string; data: Buffer }) => {
          written.push({ fileName, data });
          return `file://${fileName}`;
        },
      },
    },
  };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('piece definition', () => {
  it('lists every action plus Custom API Call', () => {
    expect(Object.keys(receiptedit.actions()).sort()).toEqual(
      [
        'calculate_invoice_totals',
        'calculate_receipt_totals',
        'create_invoice',
        'create_receipt',
        'custom_api_call',
        'get_sales_tax_by_state',
        'get_sales_tax_by_zip',
        'list_layouts',
        'validate_einvoice',
      ].sort()
    );
  });

  it('marks the free actions as not needing a connection', () => {
    for (const action of [
      calculateInvoiceTotalsAction,
      calculateReceiptTotalsAction,
      getSalesTaxByZipAction,
      getSalesTaxByStateAction,
      listLayoutsAction,
      validateEinvoiceAction,
    ]) {
      expect(action.requireAuth).toBe(false);
    }
    expect(createInvoiceAction.requireAuth).toBe(true);
    expect(createReceiptAction.requireAuth).toBe(true);
  });
});

describe('connection check', () => {
  it('accepts a key when the unfinished body is refused with 400', async () => {
    const calls = mockRoutes([
      {
        method: 'POST',
        url: 'https://receiptedit.com/api/v1/invoices',
        status: 400,
        body: { error: { code: 'INVALID_INPUT', message: 'Body is not valid JSON.' } },
      },
    ]);
    await expect(receipteditClient.checkKey({ apiKey: ` ${KEY} ` })).resolves.toEqual({ valid: true });
    expect(calls[0].body).toBe('{');
    expect(calls[0].headers['Authorization']).toBe(`Bearer ${KEY}`);
    expect(calls[0].followRedirects).toBe(false);
  });

  it('refuses a wrong key with a clear message', async () => {
    mockRoutes([
      {
        method: 'POST',
        url: 'https://receiptedit.com/api/v1/invoices',
        status: 401,
        body: { error: { code: 'INVALID_KEY', message: 'Unknown key' } },
      },
    ]);
    const result = await receipteditClient.checkKey({ apiKey: KEY });
    expect(result.valid).toBe(false);
    expect(JSON.stringify(result)).toContain('This API key is not valid.');
    expect(JSON.stringify(result)).not.toContain(KEY);
  });

  it('refuses an empty key without a request', async () => {
    const calls = mockRoutes([]);
    expect((await receipteditClient.checkKey({ apiKey: '  ' })).valid).toBe(false);
    expect(calls).toHaveLength(0);
  });
});

describe('Create Invoice PDF', () => {
  it('makes a link, saves the file and returns flat totals', async () => {
    const pdf = Buffer.from('%PDF-1.7 test');
    const calls = mockRoutes([
      { method: 'POST', url: 'https://receiptedit.com/api/v1/invoices', body: LINK },
      { method: 'GET', url: LINK.download_url, body: pdf },
    ]);
    const { ctx, written } = context({
      propsValue: {
        sellerName: 'Northwind Studio',
        sellerAddress: '12 Harbor Road\nPortland, OR 97201',
        buyerName: 'Contoso Ltd',
        items: [
          { description: 'Logo design', quantity: 1, unit_price: 450 },
          { description: 'Hours', quantity: '3', unit_price: '80', unit: 'hours' },
        ],
        taxRate: 8.25,
        shipping: 15,
        currency: 'usd',
        documentType: 'invoice',
        number: 'INV-1001',
        date: '2026-12-19T00:00:00.000Z',
        dueDate: '2027-01-18',
        format: 'pdf',
        einvoiceFormat: 'none',
        additionalFields: { accent_color: '#0f766e', seller: { phone: '+1 503 555 0100' } },
      },
    });
    const result = await createInvoiceAction.run(ctx);

    expect(calls[0].body).toEqual({
      accent_color: '#0f766e',
      document_type: 'invoice',
      format: 'pdf',
      number: 'INV-1001',
      date: '2026-12-19',
      currency: 'USD',
      tax_rate: 8.25,
      shipping: 15,
      seller: { phone: '+1 503 555 0100', name: 'Northwind Studio', address: '12 Harbor Road\nPortland, OR 97201' },
      buyer: { name: 'Contoso Ltd' },
      items: [
        { description: 'Logo design', quantity: 1, unit_price: 450 },
        { description: 'Hours', quantity: 3, unit_price: 80, unit: 'hours' },
      ],
      due_date: '2027-01-18',
      output: 'link',
    });
    expect(calls[0].headers['Authorization']).toBe(`Bearer ${KEY}`);
    expect(String(calls[0].headers['Idempotency-Key'])).toMatch(/^activepieces-[0-9a-f-]{36}$/);
    expect(calls[1].headers['Authorization']).toBeUndefined();
    expect(calls[1].responseType).toBe('arraybuffer');
    expect(written).toEqual([{ fileName: 'invoice-INV-1001.pdf', data: pdf }]);
    expect(result).toMatchObject({
      file: 'file://invoice-INV-1001.pdf',
      file_name: 'invoice-INV-1001.pdf',
      download_url: LINK.download_url,
      document_id: LINK.document_id,
      total: 761.93,
      tax: 56.93,
      balance_due: 761.93,
      remaining_this_month: 299,
      download_error: null,
    });
  });

  it('sends an e-invoice without the plain file format and merges e-invoice fields', async () => {
    const calls = mockRoutes([
      {
        method: 'POST',
        url: 'https://receiptedit.com/api/v1/invoices',
        body: {
          ...LINK,
          file_name: 'invoice-RE-1.xml',
          format: 'xml',
          pdf_download_url: 'https://receiptedit.com/api/v1/files/pdf1',
          einvoice: { format: 'xrechnung', standard: 'XRechnung 3.0', valid: true },
        },
      },
      { method: 'GET', url: LINK.download_url, body: Buffer.from('<Invoice/>') },
    ]);
    const { ctx } = context({
      propsValue: {
        sellerName: 'Lindenhof Druckerei GmbH',
        items: [{ description: 'Print run', quantity: 1, unit_price: 615 }],
        taxRate: 19,
        format: 'pdf',
        einvoiceFormat: 'xrechnung',
        idempotencyKey: 'order-1001',
        additionalFields: JSON.stringify({
          seller: { street: 'Hauptstr. 1', city: 'Berlin', postal_code: '10115', country: 'DE' },
          einvoice: { buyer_reference: '991-01234-56', format: 'peppol' },
        }),
      },
    });
    const result = await createInvoiceAction.run(ctx);
    const body = calls[0].body;
    expect(body).not.toHaveProperty('format');
    expect(body).toMatchObject({
      seller: { street: 'Hauptstr. 1', city: 'Berlin', postal_code: '10115', country: 'DE', name: 'Lindenhof Druckerei GmbH' },
      einvoice: { buyer_reference: '991-01234-56', format: 'xrechnung' },
    });
    expect(calls[0].headers['Idempotency-Key']).toBe('order-1001');
    expect(result).toMatchObject({
      einvoice_format: 'xrechnung',
      einvoice_valid: true,
      pdf_download_url: 'https://receiptedit.com/api/v1/files/pdf1',
      file_name: 'invoice-RE-1.xml',
    });
  });

  it('keeps the result when the download link is outside receiptedit.com', async () => {
    const calls = mockRoutes([
      {
        method: 'POST',
        url: 'https://receiptedit.com/api/v1/invoices',
        body: { ...LINK, download_url: 'https://files.example.com/x.pdf' },
      },
    ]);
    const { ctx, written } = context({
      propsValue: { sellerName: 'Northwind Studio', items: [{ description: 'Logo design', unit_price: 450 }] },
    });
    const result = await createInvoiceAction.run(ctx);
    expect(calls).toHaveLength(1);
    expect(written).toHaveLength(0);
    expect(result).toMatchObject({ file: null, document_id: LINK.document_id });
    expect(String(Reflect.get(Object(result), 'download_error'))).toContain('outside receiptedit.com');
  });

  it('shows the failed rules and never the key', async () => {
    mockRoutes([
      {
        method: 'POST',
        url: 'https://receiptedit.com/api/v1/invoices',
        status: 422,
        body: {
          error: {
            code: 'EINVOICE_RULES_FAILED',
            message: `The e-invoice broke 1 rule (key ${KEY}).`,
            details: [{ rule: 'BR-DE-15', message: 'Buyer reference is missing.' }],
          },
        },
      },
    ]);
    const { ctx } = context({
      propsValue: { sellerName: 'Northwind Studio', items: [{ description: 'Logo design', unit_price: 450 }] },
    });
    const error = await createInvoiceAction.run(ctx).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    const message = error instanceof Error ? error.message : '';
    expect(message).toContain('BR-DE-15: Buyer reference is missing.');
    expect(message).not.toContain(KEY);
  });

  it('retries a busy answer with the same Idempotency-Key', async () => {
    vi.useFakeTimers();
    const calls = mockRoutes([
      {
        method: 'POST',
        url: 'https://receiptedit.com/api/v1/invoices',
        status: 503,
        times: 1,
        body: { error: { code: 'BUSY', message: 'Busy' } },
      },
      { method: 'POST', url: 'https://receiptedit.com/api/v1/invoices', body: LINK },
      { method: 'GET', url: LINK.download_url, body: Buffer.from('%PDF') },
    ]);
    const { ctx } = context({
      propsValue: { sellerName: 'Northwind Studio', items: [{ description: 'Logo design', unit_price: 450 }] },
    });
    const running = createInvoiceAction.run(ctx);
    await vi.advanceTimersByTimeAsync(3000);
    await running;
    expect(calls.filter((c) => c.method === 'POST')).toHaveLength(2);
    expect(calls[0].headers['Idempotency-Key']).toBe(calls[1].headers['Idempotency-Key']);
  });

  it('refuses items without a description before calling the API', async () => {
    const calls = mockRoutes([]);
    const { ctx } = context({ propsValue: { sellerName: 'Northwind Studio', items: [{ unit_price: 4 }] } });
    await expect(createInvoiceAction.run(ctx)).rejects.toThrow('Item 1 needs a description.');
    expect(calls).toHaveLength(0);
  });
});

describe('Create Receipt PDF', () => {
  it('sends receipt fields and the receipt endpoint', async () => {
    const calls = mockRoutes([
      { method: 'POST', url: 'https://receiptedit.com/api/v1/receipts', body: { ...LINK, file_name: 'receipt-R-2041.pdf' } },
      { method: 'GET', url: LINK.download_url, body: Buffer.from('%PDF') },
    ]);
    const { ctx } = context({
      propsValue: {
        sellerName: 'Harbor Coffee',
        items: [{ description: 'Latte', quantity: 2, unit_price: 4.5 }],
        taxRate: 10,
        tip: 2,
        time: '14:05',
        paymentMethod: 'Card',
        layout: 'thermal',
        documentType: 'receipt',
        dueDate: '2027-01-01',
      },
    });
    await createReceiptAction.run(ctx);
    expect(calls[0].body).toMatchObject({
      document_type: 'receipt',
      layout: 'thermal',
      tip: 2,
      time: '14:05',
      payment_method: 'Card',
      output: 'link',
    });
    expect(calls[0].body).not.toHaveProperty('due_date');
  });
});

describe('totals', () => {
  it('works out invoice totals without a key', async () => {
    const calls = mockRoutes([
      {
        method: 'POST',
        url: 'https://receiptedit.com/api/v1/invoices/totals',
        body: {
          document_type: 'invoice',
          currency: 'USD',
          totals: TOTALS,
          lines: [{ description: 'Logo design', quantity: 1, unit_price: 450, discount: 0, amount: 450, taxes: [{ label: 'Tax', rate: 8.25 }] }],
        },
      },
    ]);
    const { ctx } = context({
      withAuth: false,
      propsValue: { items: [{ description: 'Logo design', quantity: 1, unit_price: 450 }], taxRate: 8.25, discountPercent: '' },
    });
    const result = await calculateInvoiceTotalsAction.run(ctx);
    expect(calls[0].headers['Authorization']).toBeUndefined();
    expect(calls[0].body).toEqual({ tax_rate: 8.25, items: [{ description: 'Logo design', quantity: 1, unit_price: 450 }] });
    expect(result).toMatchObject({
      total: 761.93,
      taxes: [{ label: 'Tax', rate: 8.25, amount: 56.93, taxable_amount: 690 }],
      lines: [{ description: 'Logo design', amount: 450, taxes: 'Tax 8.25%' }],
    });
  });

  it('sends the tip on receipt totals', async () => {
    const calls = mockRoutes([
      { method: 'POST', url: 'https://receiptedit.com/api/v1/receipts/totals', body: { totals: { ...TOTALS, tip: 2 }, lines: [] } },
    ]);
    const { ctx } = context({
      withAuth: false,
      propsValue: { items: [{ description: 'Latte', quantity: 2, unit_price: 4.5 }], tip: 2 },
    });
    const result = await calculateReceiptTotalsAction.run(ctx);
    expect(calls[0].body).toEqual({ items: [{ description: 'Latte', quantity: 2, unit_price: 4.5 }], tip: 2 });
    expect(result).toMatchObject({ tip: 2, lines: [] });
  });
});

describe('sales tax', () => {
  it('checks the ZIP format before calling', async () => {
    const calls = mockRoutes([]);
    const { ctx } = context({ withAuth: false, propsValue: { zip: '9810' } });
    await expect(getSalesTaxByZipAction.run(ctx)).rejects.toThrow('5-digit');
    expect(calls).toHaveLength(0);
  });

  it('looks up a ZIP code', async () => {
    const answer = { zip: '98101', state: 'Washington', state_code: 'WA', rate_pct: 10.55, rates: [] };
    const calls = mockRoutes([
      { method: 'GET', url: 'https://receiptedit.com/api/v1/sales-tax/zip/98101-2034', body: answer },
    ]);
    const { ctx } = context({ withAuth: false, propsValue: { zip: ' 98101-2034 ' } });
    expect(await getSalesTaxByZipAction.run(ctx)).toEqual(answer);
    expect(calls[0].headers['Authorization']).toBeUndefined();
  });

  it('accepts a state code and drops the always-empty lists', async () => {
    mockRoutes([
      {
        method: 'GET',
        url: 'https://receiptedit.com/api/v1/sales-tax/tx',
        body: { state: 'Texas', state_sales_tax_pct: 6.25, lodging_taxes: [], top_cities: [] },
      },
    ]);
    const { ctx } = context({ withAuth: false, propsValue: { state: 'TX' } });
    expect(await getSalesTaxByStateAction.run(ctx)).toEqual({ state: 'Texas', state_sales_tax_pct: 6.25 });
  });

  it('turns a state name into a slug and maps the 404', async () => {
    mockRoutes([
      {
        method: 'GET',
        url: 'https://receiptedit.com/api/v1/sales-tax/new-york',
        status: 404,
        body: { error: 'state_not_found', message: 'No state called new-york.' },
      },
    ]);
    const { ctx } = context({ withAuth: false, propsValue: { state: 'New York' } });
    await expect(getSalesTaxByStateAction.run(ctx)).rejects.toThrow('No state called new-york.');
  });
});

describe('List Layouts', () => {
  it('returns flat lists', async () => {
    mockRoutes([
      {
        method: 'GET',
        url: 'https://receiptedit.com/api/v1/layouts',
        body: {
          invoice: [{ id: 'classic', name: 'Classic invoice', description: 'Clean invoice.' }],
          receipt: [{ id: 'thermal', name: 'Thermal receipt', description: '80 mm.' }],
          document_types: { invoice: ['invoice', 'quote'], receipt: ['receipt'] },
          languages: [{ code: 'en', name: 'English' }],
          docs: 'https://receiptedit.com/developers',
        },
      },
    ]);
    const { ctx } = context({ withAuth: false, propsValue: {} });
    expect(await listLayoutsAction.run(ctx)).toEqual({
      invoice_layouts: [{ id: 'classic', name: 'Classic invoice', description: 'Clean invoice.' }],
      receipt_layouts: [{ id: 'thermal', name: 'Thermal receipt', description: '80 mm.' }],
      invoice_document_types: ['invoice', 'quote'],
      receipt_document_types: ['receipt'],
      languages: [{ code: 'en', name: 'English' }],
    });
  });
});

describe('Validate E-Invoice', () => {
  it('sends a PDF as application/pdf and counts the problems', async () => {
    const calls = mockRoutes([
      {
        method: 'POST',
        url: 'https://receiptedit.com/api/v1/einvoices/validate',
        body: {
          valid: false,
          format: 'Factur-X',
          syntax: 'CII',
          from_pdf: true,
          errors: [{ rule: 'BR-CO-15', message: 'Totals do not add up.' }],
          warnings: [],
          checks: [{ check: 'EN 16931', passed: false, errors: 1, warnings: 0 }],
          stored: false,
        },
      },
    ]);
    const { ctx } = context({
      withAuth: false,
      propsValue: { file: { filename: 'invoice.pdf', extension: 'pdf', data: Buffer.from('%PDF-1.7 data') } },
    });
    const result = await validateEinvoiceAction.run(ctx);
    expect(calls[0].headers['Content-Type']).toBe('application/pdf');
    expect(calls[0].headers['Authorization']).toBeUndefined();
    expect(result).toMatchObject({ valid: false, format: 'Factur-X', from_pdf: true, error_count: 1, warning_count: 0 });
  });

  it('sends XML as application/xml', async () => {
    const calls = mockRoutes([
      { method: 'POST', url: 'https://receiptedit.com/api/v1/einvoices/validate', body: { valid: true, errors: [], warnings: [] } },
    ]);
    const { ctx } = context({
      withAuth: false,
      propsValue: { file: { filename: 'invoice.xml', extension: 'xml', data: Buffer.from('<Invoice/>') } },
    });
    expect(await validateEinvoiceAction.run(ctx)).toMatchObject({ valid: true, error_count: 0 });
    expect(calls[0].headers['Content-Type']).toBe('application/xml');
  });
});
