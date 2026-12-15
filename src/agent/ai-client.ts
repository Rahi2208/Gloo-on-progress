import { z } from 'zod';
import {
  inferenceRequestSchema,
  inferenceResponseSchema,
  type ErrorCode,
  type InferenceRequest,
  type InferenceResponse,
} from '../shared/contracts';
import { GlooError } from '../shared/errors';

const maxResponseBytes = 64 * 1024;
const serviceErrorSchema = z.strictObject({
  error: z.strictObject({ code: z.enum(['quota_exceeded', 'rate_limited']) }),
});

type ClientOptions = {
  endpoint: string;
  token: string;
  timeoutMs?: number;
  fetch?: typeof fetch;
};

async function readJSON(response: Response): Promise<unknown> {
  if (!response.body) throw new GlooError('malformed_response');
  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let bytes = 0;
  let body = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxResponseBytes) throw new GlooError('malformed_response');
      body += decoder.decode(value, { stream: true });
    }
    return JSON.parse(body + decoder.decode());
  } catch (error) {
    void reader.cancel().catch(() => {});
    throw error;
  } finally {
    reader.releaseLock();
  }
}

function fallbackCode(status: number): ErrorCode {
  if (status === 401 || status === 403) return 'invalid_token';
  if (status === 429) return 'rate_limited';
  if (status === 504) return 'timeout';
  if (status >= 500) return 'provider_error';
  return 'malformed_response';
}

export class GlooAIClient {
  private readonly endpoint: string;
  readonly #token: string;
  private readonly timeoutMs: number;
  private readonly request: typeof fetch;

  constructor(options: ClientOptions) {
    const endpoint = URL.parse(options.endpoint);
    if (!endpoint || endpoint.protocol !== 'https:' || endpoint.username || endpoint.password ||
        endpoint.search || endpoint.hash) {
      throw new GlooError('invalid_input');
    }
    if (!/^[A-Za-z0-9._~+/-]+=*$/.test(options.token)) throw new GlooError('invalid_token');
    const timeoutMs = options.timeoutMs ?? 20_000;
    if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 120_000) {
      throw new GlooError('invalid_input');
    }

    this.endpoint = endpoint.href;
    this.#token = options.token;
    this.timeoutMs = timeoutMs;
    this.request = options.fetch ?? globalThis.fetch;
  }

  async infer(input: InferenceRequest, signal?: AbortSignal): Promise<InferenceResponse> {
    const validated = inferenceRequestSchema.safeParse(input);
    if (!validated.success) throw new GlooError('invalid_input');
    const timeout = AbortSignal.timeout(this.timeoutMs);
    const requestSignal = signal ? AbortSignal.any([signal, timeout]) : timeout;

    try {
      requestSignal.throwIfAborted();
      const response = await this.request(this.endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.#token}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(validated.data),
        redirect: 'manual',
        signal: requestSignal,
      });

      if (response.status !== 200 && response.status !== 429) {
        void response.body?.cancel().catch(() => {});
        throw new GlooError(fallbackCode(response.status));
      }

      let body: unknown;
      try {
        body = await readJSON(response);
      } catch {
        requestSignal.throwIfAborted();
        if (response.ok) throw new GlooError('malformed_response');
      }

      if (response.status !== 200) {
        const parsed = serviceErrorSchema.safeParse(body);
        throw new GlooError(parsed.success ? parsed.data.error.code : 'rate_limited');
      }

      const result = inferenceResponseSchema.safeParse(body);
      if (!result.success || result.data.session_id !== validated.data.instruction.session_id) {
        throw new GlooError('malformed_response');
      }

      return result.data;
    } catch (error) {
      if (signal?.aborted) throw new GlooError('cancelled');
      if (timeout.aborted) throw new GlooError('timeout');
      if (error instanceof GlooError) throw error;
      throw new GlooError('api_unavailable');
    }
  }
}
