import { HttpMethod } from '@activepieces/pieces-common';
import { createAction, Property } from '@activepieces/pieces-framework';
import { receipteditAuth } from '../auth';
import { receipteditClient } from '../common/client';
import { receipteditOutputSchemas } from '../output-schemas';

const STATES = [
  'Alabama', 'Alaska', 'Arizona', 'Arkansas', 'California', 'Colorado', 'Connecticut', 'Delaware', 'Florida', 'Georgia',
  'Hawaii', 'Idaho', 'Illinois', 'Indiana', 'Iowa', 'Kansas', 'Kentucky', 'Louisiana', 'Maine', 'Maryland',
  'Massachusetts', 'Michigan', 'Minnesota', 'Mississippi', 'Missouri', 'Montana', 'Nebraska', 'Nevada', 'New Hampshire', 'New Jersey',
  'New Mexico', 'New York', 'North Carolina', 'North Dakota', 'Ohio', 'Oklahoma', 'Oregon', 'Pennsylvania', 'Rhode Island', 'South Carolina',
  'South Dakota', 'Tennessee', 'Texas', 'Utah', 'Vermont', 'Virginia', 'Washington', 'West Virginia', 'Wisconsin', 'Wyoming',
];

export const getSalesTaxByStateAction = createAction({
  auth: receipteditAuth,
  requireAuth: false,
  name: 'get_sales_tax_by_state',
  classification: 'READ',
  displayName: 'Get Sales Tax by State',
  description: 'Get the state sales tax rate, the average combined rate and grocery tax rules for a US state. No API key needed.',
  audience: 'both',
  aiMetadata: {
    description:
      'Return the base state sales tax rate, the population-weighted average combined rate and grocery and lodging tax notes for one of the 50 US states. Accepts a state name, slug or two-letter code. For the rate at a specific place use Get Sales Tax by ZIP instead. Free, needs no key, and safe to repeat.',
    idempotent: true,
  },
  props: {
    state: Property.StaticDropdown({
      displayName: 'State',
      description: 'The US state. A mapped value can be a name (New York), a slug (new-york) or a code (NY).',
      required: true,
      options: { options: STATES.map((name) => ({ label: name, value: slugOf({ value: name }) })) },
    }),
  },
  outputSchema: receipteditOutputSchemas.stateSalesTax,
  async run({ propsValue }) {
    const slug = slugOf({ value: String(propsValue.state ?? '') });
    if (!slug) {
      throw new Error('Pick a state, or map a state name, slug or two-letter code such as "TX".');
    }
    const answer = await receipteditClient.request({
      method: HttpMethod.GET,
      path: `/sales-tax/${encodeURIComponent(slug)}`,
    });
    if (!receipteditClient.isRecord(answer)) {
      return answer;
    }
    return Object.fromEntries(Object.entries(answer).filter(([key]) => !DROPPED_KEYS.includes(key)));
  },
});

function slugOf({ value }: { value: string }): string {
  return value.trim().toLowerCase().replace(/[\s_]+/g, '-');
}

const DROPPED_KEYS = ['lodging_taxes', 'top_cities'];
