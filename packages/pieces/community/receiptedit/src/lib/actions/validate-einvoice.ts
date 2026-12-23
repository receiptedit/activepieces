import { HttpMethod } from '@activepieces/pieces-common';
import { createAction, Property } from '@activepieces/pieces-framework';
import { receipteditAuth } from '../auth';
import { receipteditClient } from '../common/client';
import { receipteditOutputSchemas } from '../output-schemas';

export const validateEinvoiceAction = createAction({
  auth: receipteditAuth,
  requireAuth: false,
  name: 'validate_einvoice',
  classification: 'READ',
  displayName: 'Validate E-Invoice',
  description:
    'Check an XRechnung, Peppol, UBL or CII XML file, or a Factur-X or ZUGFeRD PDF, against the official EN 16931 rules. No API key needed.',
  audience: 'both',
  aiMetadata: {
    description:
      'Check one e-invoice file (XML or PDF, up to 10 MB) against the XSD schema and the official Schematron rules (EN 16931, XRechnung, Peppol BIS 3.0, Factur-X) and return valid, the detected format and every error and warning with its rule ID. Use before sending or after receiving an e-invoice. The file is not stored. Free, needs no key, 20 checks a minute, and safe to repeat.',
    idempotent: true,
  },
  props: {
    file: Property.File({
      displayName: 'E-Invoice File',
      description: 'The XML or PDF e-invoice, for example the File output of Create Invoice PDF or an email attachment. Up to 10 MB.',
      required: true,
    }),
  },
  outputSchema: receipteditOutputSchemas.einvoiceReport,
  async run({ propsValue }) {
    const data = propsValue.file?.data;
    if (!data || data.length === 0) {
      throw new Error('The e-invoice file is empty.');
    }
    if (data.length > MAX_BYTES) {
      throw new Error('The e-invoice file is larger than 10 MB.');
    }
    const isPdf = data.subarray(0, 4).toString('latin1') === '%PDF';
    const answer = await receipteditClient.request({
      method: HttpMethod.POST,
      path: '/einvoices/validate',
      body: data,
      contentType: isPdf ? 'application/pdf' : 'application/xml',
    });
    const record = receipteditClient.isRecord(answer) ? answer : {};
    const errors = Array.isArray(record['errors']) ? record['errors'] : [];
    const warnings = Array.isArray(record['warnings']) ? record['warnings'] : [];
    return {
      valid: record['valid'] === true,
      format: record['format'] ?? null,
      syntax: record['syntax'] ?? null,
      document: record['document'] ?? null,
      customization_id: record['customization_id'] ?? null,
      from_pdf: record['from_pdf'] === true,
      attachment: record['attachment'] ?? null,
      error_count: errors.length,
      warning_count: warnings.length,
      errors,
      warnings,
      checks: Array.isArray(record['checks']) ? record['checks'] : [],
      rules: record['rules'] ?? null,
    };
  },
});

const MAX_BYTES = 10 * 1024 * 1024;
