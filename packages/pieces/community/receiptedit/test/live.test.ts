import { createMockActionContext } from '@activepieces/pieces-framework';
import { describe, expect, it } from 'vitest';
import { calculateInvoiceTotalsAction } from '../src/lib/actions/calculate-invoice-totals';
import { calculateReceiptTotalsAction } from '../src/lib/actions/calculate-receipt-totals';
import { getSalesTaxByStateAction } from '../src/lib/actions/get-sales-tax-by-state';
import { getSalesTaxByZipAction } from '../src/lib/actions/get-sales-tax-by-zip';
import { listLayoutsAction } from '../src/lib/actions/list-layouts';

const live = process.env['RECEIPTEDIT_LIVE'] === '1';

function pause(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 2000));
}

describe.skipIf(!live)('live free endpoints (RECEIPTEDIT_LIVE=1)', () => {
  it('lists layouts', async () => {
    const result = await listLayoutsAction.run(createMockActionContext({ propsValue: {} }));
    expect(result).toMatchObject({ invoice_document_types: expect.arrayContaining(['invoice', 'quote']) });
    expect(JSON.stringify(result)).toContain('thermal');
  });

  it('looks up sales tax for a ZIP code', async () => {
    await pause();
    const result = await getSalesTaxByZipAction.run(createMockActionContext({ propsValue: { zip: '98101' } }));
    expect(result).toMatchObject({ zip: '98101', state_code: 'WA' });
    expect(typeof Reflect.get(Object(result), 'rate_pct')).toBe('number');
  });

  it('looks up sales tax for a state by code', async () => {
    await pause();
    const result = await getSalesTaxByStateAction.run(createMockActionContext({ propsValue: { state: 'TX' } }));
    expect(result).toMatchObject({ state: 'Texas', state_code: 'TX', state_sales_tax_pct: 6.25 });
  });

  it('works out invoice totals', async () => {
    await pause();
    const result = await calculateInvoiceTotalsAction.run(
      createMockActionContext({
        propsValue: {
          items: [
            { description: 'Logo design', quantity: 1, unit_price: 450 },
            { description: 'Hours', quantity: 3, unit_price: 80 },
          ],
          taxRate: 8.25,
          shipping: 15,
        },
      })
    );
    expect(result).toMatchObject({ subtotal: 690, tax: 56.93, total: 761.93, balance_due: 761.93 });
  });

  it('works out receipt totals with a tip', async () => {
    await pause();
    const result = await calculateReceiptTotalsAction.run(
      createMockActionContext({
        propsValue: { items: [{ description: 'Latte', quantity: 2, unit_price: 4.5 }], taxRate: 10, tip: 2 },
      })
    );
    expect(result).toMatchObject({ subtotal: 9, tax: 0.9, tip: 2, total: 11.9 });
  });
}, 60000);
