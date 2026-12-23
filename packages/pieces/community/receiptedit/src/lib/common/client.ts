import { HttpError, HttpMethod, httpClient } from '@activepieces/pieces-common';

let verifiedTlsAgent: Promise<unknown> | undefined;

async function request({
  method,
  path,
  apiKey,
  body,
  contentType,
  idempotencyKey,
  timeout,
}: RequestParams): Promise<unknown> {
  const key = apiKey === undefined ? undefined : keyOrThrow({ apiKey });
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'User-Agent': USER_AGENT,
  };
  if (body !== undefined) {
    headers['Content-Type'] = contentType ?? 'application/json';
  }
  if (key) {
    headers['Authorization'] = `Bearer ${key}`;
  }
  if (idempotencyKey) {
    headers['Idempotency-Key'] = idempotencyKey;
  }
  const dispatcher = await verifiedTls();
  for (let attempt = 0; ; attempt += 1) {
    try {
      const response = await httpClient.sendRequest(
        {
          method,
          url: `${API_BASE_URL}${path}`,
          headers,
          body,
          timeout: timeout ?? REQUEST_TIMEOUT_MS,
          followRedirects: false,
          redactBodyInErrors: true,
          retries: 0,
        },
        { dispatcher }
      );
      if (response.status >= 300) {
        throw new ReceiptEditError({
          message: `ReceiptEdit answered with an unexpected redirect (HTTP ${response.status}).`,
          status: response.status,
          code: 'UNEXPECTED_REDIRECT',
        });
      }
      return response.body;
    } catch (error) {
      const apiError = toReceiptEditError({ error, apiKey: key });
      if (attempt < MAX_RETRIES && isRetryable({ error: apiError })) {
        await wait({ ms: RETRY_DELAY_MS * (attempt + 1) });
        continue;
      }
      throw apiError;
    }
  }
}

async function download({ url }: { url: string }): Promise<Buffer> {
  const parsed = downloadUrlOrThrow({ url });
  const dispatcher = await verifiedTls();
  try {
    const response = await httpClient.sendRequest(
      {
        method: HttpMethod.GET,
        url: parsed.toString(),
        headers: { Accept: '*/*', 'User-Agent': USER_AGENT },
        responseType: 'arraybuffer',
        timeout: DOWNLOAD_TIMEOUT_MS,
        retries: 1,
      },
      { dispatcher }
    );
    const data: unknown = response.body;
    if (!Buffer.isBuffer(data) || data.length === 0) {
      throw new Error('ReceiptEdit returned an empty file.');
    }
    return data;
  } catch (error) {
    if (error instanceof HttpError) {
      throw new Error(
        `Downloading the file failed with HTTP ${error.response.status}. The download link works for 24 hours.`
      );
    }
    throw error;
  }
}

async function checkKey({ apiKey }: { apiKey: string }): Promise<KeyCheck> {
  const key = apiKey.trim();
  if (!key) {
    return { valid: false, error: 'Enter your ReceiptEdit API key.' };
  }
  try {
    await request({
      method: HttpMethod.POST,
      path: '/invoices',
      apiKey: key,
      body: '{',
    });
    return { valid: true };
  } catch (error) {
    if (!(error instanceof ReceiptEditError)) {
      return { valid: false, error: 'Could not reach ReceiptEdit. Try again in a minute.' };
    }
    if (error.status === 400) {
      return { valid: true };
    }
    if (error.status === 401 || error.status === 403) {
      return {
        valid: false,
        error: `${KEY_MESSAGES[error.code] ?? 'This API key was refused.'} Get a free key at https://receiptedit.com/account/developer.`,
      };
    }
    if (error.status === 429) {
      return { valid: false, error: 'Too many requests. Wait a minute and try again.' };
    }
    return { valid: false, error: error.message };
  }
}

function apiKeyOf({ auth }: { auth: unknown }): string {
  const raw = isRecord(auth) ? auth['secret_text'] : auth;
  return keyOrThrow({ apiKey: typeof raw === 'string' ? raw : '' });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function keyOrThrow({ apiKey }: { apiKey: string }): string {
  const key = apiKey.trim();
  if (!key) {
    throw new ReceiptEditError({
      message:
        'This action needs a ReceiptEdit API key. Get a free key at https://receiptedit.com/account/developer and add it to the connection.',
      status: 401,
      code: 'KEY_REQUIRED',
    });
  }
  return key;
}

function verifiedTls(): Promise<unknown> {
  verifiedTlsAgent ??= import('undici').then(
    ({ Agent }) => new Agent({ connect: { rejectUnauthorized: true } })
  );
  return verifiedTlsAgent;
}

function downloadUrlOrThrow({ url }: { url: string }): URL {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error('ReceiptEdit returned a download link that is not a valid URL.');
  }
  const host = parsed.hostname.toLowerCase();
  if (
    parsed.protocol !== 'https:' ||
    !(host === 'receiptedit.com' || host.endsWith('.receiptedit.com'))
  ) {
    throw new Error('ReceiptEdit returned a download link outside receiptedit.com, so it was not opened.');
  }
  return parsed;
}

function toReceiptEditError({
  error,
  apiKey,
}: {
  error: unknown;
  apiKey: string | undefined;
}): ReceiptEditError {
  if (error instanceof ReceiptEditError) {
    return error;
  }
  if (error instanceof HttpError) {
    const status = error.response.status;
    const detail = errorDetail({ body: parseBody({ body: error.response.body }) });
    const fallback = `ReceiptEdit request failed with HTTP ${status}.`;
    const parts = [
      detail.message ?? fallback,
      detail.field ? `Field: ${detail.field}.` : undefined,
      detail.rules ? `Failed rules: ${detail.rules}` : undefined,
      hintFor({ status, code: detail.code }),
    ].filter((part): part is string => Boolean(part));
    return new ReceiptEditError({
      message: redact({ value: parts.join(' '), apiKey }),
      status,
      code: detail.code ?? `HTTP_${status}`,
      field: detail.field,
    });
  }
  if (error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')) {
    return new ReceiptEditError({
      message: 'ReceiptEdit did not answer in time. Try again in a minute.',
      status: 0,
      code: 'TIMEOUT',
    });
  }
  const message = error instanceof Error ? error.message : String(error);
  return new ReceiptEditError({
    message: redact({ value: `Could not reach ReceiptEdit: ${message}`, apiKey }),
    status: 0,
    code: 'NETWORK_ERROR',
  });
}

function parseBody({ body }: { body: unknown }): unknown {
  if (typeof body !== 'string') {
    return body;
  }
  try {
    const parsed: unknown = JSON.parse(body);
    return parsed;
  } catch {
    return body;
  }
}

function errorDetail({ body }: { body: unknown }): ErrorDetail {
  if (!isRecord(body)) {
    return {};
  }
  const error = body['error'];
  if (typeof error === 'string') {
    const message = body['message'];
    return {
      code: error.toUpperCase(),
      message: typeof message === 'string' ? message : undefined,
    };
  }
  if (!isRecord(error)) {
    return {};
  }
  const code = error['code'];
  const message = error['message'];
  const field = error['field'];
  const details = error['details'];
  return {
    code: typeof code === 'string' ? code : undefined,
    message: typeof message === 'string' ? message : undefined,
    field: typeof field === 'string' ? field : undefined,
    rules: Array.isArray(details) ? ruleList({ details }) : undefined,
  };
}

function ruleList({ details }: { details: unknown[] }): string | undefined {
  const lines = details.flatMap((item) => {
    if (!isRecord(item)) {
      return [];
    }
    const rule = typeof item['rule'] === 'string' ? item['rule'] : undefined;
    const message = typeof item['message'] === 'string' ? item['message'] : undefined;
    if (!rule && !message) {
      return [];
    }
    return [[rule, message].filter(Boolean).join(': ')];
  });
  return lines.length > 0 ? lines.join('; ') : undefined;
}

function hintFor({ status, code }: { status: number; code: string | undefined }): string | undefined {
  if (code && KEY_MESSAGES[code]) {
    return 'Check the API key in your ReceiptEdit connection.';
  }
  if (status === 429) {
    return 'Wait a minute and try again, or check your monthly document limit at https://receiptedit.com/account/developer.';
  }
  if (status === 503) {
    return 'ReceiptEdit is busy. Try again in a minute.';
  }
  return undefined;
}

function isRetryable({ error }: { error: ReceiptEditError }): boolean {
  return (
    (error.status === 503 && error.code === 'BUSY') ||
    (error.status === 409 && error.code === 'IDEMPOTENCY_IN_PROGRESS')
  );
}

function redact({ value, apiKey }: { value: string; apiKey: string | undefined }): string {
  const withoutKey = apiKey ? value.split(apiKey).join('[redacted]') : value;
  return withoutKey.replace(/re_(live|test)_[A-Za-z0-9_-]+/g, '[redacted]');
}

function wait({ ms }: { ms: number }): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

class ReceiptEditError extends Error {
  readonly status: number;
  readonly code: string;
  readonly field: string | undefined;

  constructor({ message, status, code, field }: ReceiptEditErrorParams) {
    super(message);
    this.name = 'ReceiptEditError';
    this.status = status;
    this.code = code;
    this.field = field;
  }
}

const API_BASE_URL = 'https://receiptedit.com/api/v1';
const USER_AGENT = 'activepieces-receiptedit';
const REQUEST_TIMEOUT_MS = 60000;
const DOWNLOAD_TIMEOUT_MS = 60000;
const MAX_RETRIES = 2;
const RETRY_DELAY_MS = 2000;
const KEY_MESSAGES: Record<string, string> = {
  INVALID_KEY: 'This API key is not valid.',
  KEY_REVOKED: 'This API key was revoked.',
  KEY_BLOCKED: 'This API key is blocked.',
  KEY_REQUIRED: 'Enter your API key.',
};

export const receipteditClient = {
  request,
  download,
  checkKey,
  apiKeyOf,
  isRecord,
  API_BASE_URL,
};

export { ReceiptEditError };

type RequestParams = {
  method: HttpMethod;
  path: string;
  apiKey?: string;
  body?: unknown;
  contentType?: string;
  idempotencyKey?: string;
  timeout?: number;
};

type ReceiptEditErrorParams = {
  message: string;
  status: number;
  code: string;
  field?: string;
};

type ErrorDetail = {
  code?: string;
  message?: string;
  field?: string;
  rules?: string;
};

type KeyCheck = { valid: true } | { valid: false; error: string };
