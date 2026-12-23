import type { OutputSchema, OutputSchemaField } from '@activepieces/pieces-framework';

const totalsFields: OutputSchemaField[] = [
  { key: 'document_type', label: 'Document type' },
  { key: 'currency', label: 'Currency' },
  { key: 'subtotal', label: 'Subtotal', format: 'number' },
  { key: 'discount', label: 'Discount', format: 'number' },
  { key: 'tax', label: 'Tax', format: 'number' },
  { key: 'shipping', label: 'Shipping', format: 'number' },
  { key: 'tip', label: 'Tip', format: 'number' },
  { key: 'total', label: 'Total', format: 'number' },
  { key: 'amount_paid', label: 'Amount paid', format: 'number' },
  { key: 'balance_due', label: 'Balance due', format: 'number' },
  { key: 'prices_include_tax', label: 'Prices include tax', format: 'boolean' },
  {
    key: 'taxes',
    label: 'Taxes',
    labelKey: 'label',
    listItems: [
      { key: 'label', label: 'Label' },
      { key: 'rate', label: 'Rate (%)', format: 'number' },
      { key: 'amount', label: 'Amount', format: 'number' },
      { key: 'taxable_amount', label: 'Taxable amount', format: 'number' },
    ],
  },
];

const createdDocument: OutputSchema = {
  fields: [
    { key: 'file', label: 'File', description: 'The PDF, PNG or e-invoice XML, ready for email or storage steps.' },
    { key: 'file_name', label: 'File name' },
    { key: 'format', label: 'Format' },
    { key: 'download_url', label: 'Download URL', format: 'url', description: 'Works for 24 hours.' },
    { key: 'pdf_download_url', label: 'Readable PDF URL', format: 'url', description: 'Only for XML e-invoices.' },
    { key: 'expires_at', label: 'Link expires at', format: 'datetime' },
    { key: 'document_id', label: 'Document ID' },
    { key: 'einvoice_format', label: 'E-invoice format' },
    { key: 'einvoice_standard', label: 'E-invoice standard' },
    { key: 'einvoice_valid', label: 'E-invoice passed the rules', format: 'boolean' },
    { key: 'remaining_this_month', label: 'Documents left this month', format: 'number' },
    { key: 'download_error', label: 'Download error', description: 'Set only when the file could not be saved in this step.' },
    ...totalsFields,
  ],
};

const totals: OutputSchema = {
  fields: [
    ...totalsFields,
    {
      key: 'lines',
      label: 'Lines',
      labelKey: 'description',
      listItems: [
        { key: 'description', label: 'Description' },
        { key: 'quantity', label: 'Quantity', format: 'number' },
        { key: 'unit_price', label: 'Unit price', format: 'number' },
        { key: 'discount', label: 'Discount', format: 'number' },
        { key: 'amount', label: 'Amount', format: 'number' },
        { key: 'taxes', label: 'Taxes' },
      ],
    },
  ],
};

const zipSalesTax: OutputSchema = {
  fields: [
    { key: 'zip', label: 'ZIP code' },
    { key: 'state', label: 'State' },
    { key: 'state_code', label: 'State code' },
    { key: 'rate_pct', label: 'Combined rate (%)', format: 'number', description: 'The rate for most of the ZIP code.' },
    { key: 'zip5_rate_pct', label: 'Official 5-digit ZIP rate (%)', format: 'number' },
    { key: 'mixed', label: 'Rates differ inside the ZIP', format: 'boolean' },
    { key: 'local_taxes_included', label: 'Local taxes included', format: 'boolean' },
    { key: 'accuracy', label: 'Accuracy' },
    { key: 'accuracy_note', label: 'Accuracy note' },
    { key: 'rates_as_of', label: 'Rates as of', format: 'date' },
    { key: 'note', label: 'Note' },
    { key: 'attribution', label: 'Attribution' },
    {
      key: 'rates',
      label: 'Rates',
      labelKey: 'jurisdiction',
      listItems: [
        { key: 'jurisdiction', label: 'Jurisdiction' },
        { key: 'combined_rate_pct', label: 'Combined rate (%)', format: 'number' },
        { key: 'state_rate_pct', label: 'State rate (%)', format: 'number' },
        { key: 'county_rate_pct', label: 'County rate (%)', format: 'number' },
        { key: 'city_rate_pct', label: 'City rate (%)', format: 'number' },
        { key: 'special_rate_pct', label: 'Special rate (%)', format: 'number' },
        { key: 'share', label: 'Share of the ZIP', format: 'number' },
      ],
    },
  ],
};

const stateSalesTax: OutputSchema = {
  fields: [
    { key: 'state', label: 'State' },
    { key: 'state_code', label: 'State code' },
    { key: 'state_sales_tax_pct', label: 'State rate (%)', format: 'number' },
    { key: 'avg_combined_sales_tax_pct', label: 'Average combined rate (%)', format: 'number', description: 'Population-weighted average of state and local rates, not an address rate.' },
    { key: 'rate_note', label: 'Rate note' },
    { key: 'rates_as_of', label: 'Rates as of', format: 'date' },
    { key: 'grocery_tax_status', label: 'Grocery tax' },
    { key: 'grocery_tax_note', label: 'Grocery tax note' },
    { key: 'lodging_tax_note', label: 'Lodging tax note' },
    { key: 'official_source', label: 'Official source', format: 'url' },
    { key: 'attribution', label: 'Attribution' },
  ],
};

const layouts: OutputSchema = {
  fields: [
    {
      key: 'invoice_layouts',
      label: 'Invoice layouts',
      labelKey: 'name',
      listItems: [
        { key: 'id', label: 'ID' },
        { key: 'name', label: 'Name' },
        { key: 'description', label: 'Description' },
      ],
    },
    {
      key: 'receipt_layouts',
      label: 'Receipt layouts',
      labelKey: 'name',
      listItems: [
        { key: 'id', label: 'ID' },
        { key: 'name', label: 'Name' },
        { key: 'description', label: 'Description' },
      ],
    },
    { key: 'invoice_document_types', label: 'Invoice document types' },
    { key: 'receipt_document_types', label: 'Receipt document types' },
    {
      key: 'languages',
      label: 'Languages',
      labelKey: 'name',
      listItems: [
        { key: 'code', label: 'Code' },
        { key: 'name', label: 'Name' },
      ],
    },
  ],
};

const issueFields: OutputSchemaField[] = [
  { key: 'rule', label: 'Rule' },
  { key: 'message', label: 'Message' },
  { key: 'location', label: 'Location' },
  { key: 'source', label: 'Source' },
];

const einvoiceReport: OutputSchema = {
  fields: [
    { key: 'valid', label: 'Valid', format: 'boolean' },
    { key: 'format', label: 'Format' },
    { key: 'syntax', label: 'Syntax' },
    { key: 'customization_id', label: 'Customization ID' },
    { key: 'from_pdf', label: 'Read from a PDF', format: 'boolean' },
    { key: 'error_count', label: 'Errors', format: 'number' },
    { key: 'warning_count', label: 'Warnings', format: 'number' },
    { key: 'errors', label: 'Error details', labelKey: 'rule', listItems: issueFields },
    { key: 'warnings', label: 'Warning details', labelKey: 'rule', listItems: issueFields },
    {
      key: 'checks',
      label: 'Checks',
      labelKey: 'check',
      listItems: [
        { key: 'check', label: 'Check' },
        { key: 'passed', label: 'Passed', format: 'boolean' },
        { key: 'errors', label: 'Errors', format: 'number' },
        { key: 'warnings', label: 'Warnings', format: 'number' },
      ],
    },
    { key: 'rules', label: 'Rule sets' },
  ],
};

export const receipteditOutputSchemas = {
  createdDocument,
  totals,
  zipSalesTax,
  stateSalesTax,
  layouts,
  einvoiceReport,
};
