import { HttpMethod } from '@activepieces/pieces-common';
import { createAction, Property } from '@activepieces/pieces-framework';
import { receipteditAuth } from '../auth';
import { receipteditClient } from '../common/client';
import { receipteditOutputSchemas } from '../output-schemas';

export const getSalesTaxByZipAction = createAction({
  auth: receipteditAuth,
  requireAuth: false,
  name: 'get_sales_tax_by_zip',
  classification: 'READ',
  displayName: 'Get Sales Tax by ZIP',
  description: 'Look up the combined state and local sales tax rate for a US ZIP code. No API key needed.',
  audience: 'both',
  aiMetadata: {
    description:
      'Return the combined US sales tax rate (state plus county, city and special districts) for a 5-digit ZIP or ZIP+4, with the rate parts, accuracy and the date of the rates. Use Get Sales Tax by State when only the state is known. Free, needs no key, and safe to repeat.',
    idempotent: true,
  },
  props: {
    zip: Property.ShortText({
      displayName: 'ZIP Code',
      description: 'A US ZIP code, 5 digits or ZIP+4, for example 98101 or 98101-2034.',
      required: true,
      placeholder: '98101',
    }),
  },
  outputSchema: receipteditOutputSchemas.zipSalesTax,
  async run({ propsValue }) {
    const zip = String(propsValue.zip ?? '').trim();
    if (!/^\d{5}(-?\d{4})?$/.test(zip)) {
      throw new Error('ZIP Code must be a 5-digit US ZIP code, for example 98101 or 98101-2034.');
    }
    return await receipteditClient.request({
      method: HttpMethod.GET,
      path: `/sales-tax/zip/${encodeURIComponent(zip)}`,
    });
  },
});
