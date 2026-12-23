# ReceiptEdit

Make invoice and receipt PDFs and EU e-invoices, work out totals, look up US sales tax and check e-invoice files with the free [ReceiptEdit API](https://receiptedit.com/developers).

## Connection

Only Create Invoice PDF and Create Receipt PDF need a key. Sign in at [receiptedit.com](https://receiptedit.com), open [Account > Developer](https://receiptedit.com/account/developer), create a key (it starts with `re_live_`) and paste it into the connection. The free plan makes 300 documents a month. The connection check sends an unfinished request, so it never makes or counts a document.

## Actions

- **Create Invoice PDF:** invoices, quotes, estimates, proforma invoices, credit notes, purchase orders and packing slips as PDF or PNG, or Factur-X, XRechnung and Peppol e-invoices. Returns the file and a download URL that works for 24 hours.
- **Create Receipt PDF:** sales, donation and rent receipts, thermal (80 mm) or full page.
- **Calculate Invoice Totals** and **Calculate Receipt Totals:** the same math as the printed documents, without making a file. No key needed.
- **Get Sales Tax by ZIP:** combined state and local rate for a US ZIP code. No key needed.
- **Get Sales Tax by State:** state rate, average combined rate and grocery tax rules. No key needed.
- **List Layouts:** layouts, document types and label languages. No key needed.
- **Validate E-Invoice:** checks an XML or PDF e-invoice against the official EN 16931, XRechnung, Peppol and Factur-X rules. No key needed, nothing is stored.
- **Custom API Call** for anything else in the API.

Every document request sends an Idempotency-Key (your own or a random one per run), so a retry never makes a second document.
