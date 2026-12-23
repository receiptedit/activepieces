import { HttpMethod } from '@activepieces/pieces-common';
import { createAction } from '@activepieces/pieces-framework';
import { receipteditAuth } from '../auth';
import { receipteditClient } from '../common/client';
import { receipteditOutputSchemas } from '../output-schemas';

export const listLayoutsAction = createAction({
  auth: receipteditAuth,
  requireAuth: false,
  name: 'list_layouts',
  classification: 'SEARCH',
  displayName: 'List Layouts',
  description: 'List the invoice and receipt layouts, document types and label languages. No API key needed.',
  audience: 'both',
  aiMetadata: {
    description:
      'Return every invoice and receipt layout with its ID and description, the document types each kind supports and the label languages. Use it to pick valid values for Create Invoice PDF and Create Receipt PDF. Free, needs no key, and safe to repeat.',
    idempotent: true,
  },
  props: {},
  outputSchema: receipteditOutputSchemas.layouts,
  async run() {
    const answer = await receipteditClient.request({ method: HttpMethod.GET, path: '/layouts' });
    const record = receipteditClient.isRecord(answer) ? answer : {};
    const types = receipteditClient.isRecord(record['document_types']) ? record['document_types'] : {};
    return {
      invoice_layouts: listOf({ value: record['invoice'] }),
      receipt_layouts: listOf({ value: record['receipt'] }),
      invoice_document_types: listOf({ value: types['invoice'] }),
      receipt_document_types: listOf({ value: types['receipt'] }),
      languages: listOf({ value: record['languages'] }),
    };
  },
});

function listOf({ value }: { value: unknown }): unknown[] {
  return Array.isArray(value) ? value : [];
}
