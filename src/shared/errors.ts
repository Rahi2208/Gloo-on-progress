import type { ErrorCode, PublicError } from './contracts';

const messages: Record<ErrorCode, string> = {
  invalid_input: 'Instruksi atau data masukan tidak valid.',
  missing_context: 'Gloo membutuhkan informasi tambahan.',
  ambiguous_target: 'Pilih target yang dimaksud.',
  invalid_path: 'File berada di luar cakupan sesi.',
  unsupported_pdf: 'Gloo tidak dapat membaca struktur PDF ini.',
  connector_unavailable: 'Konektor sedang tidak tersedia.',
  oauth_expired: 'Hubungkan ulang akun konektor.',
  quota_exceeded: 'Kuota AI Gloo habis.',
  execution_failed: 'Gloo gagal menyelesaikan tindakan.',
  execution_uncertain: 'Hasil tindakan belum dapat dipastikan.',
  cancelled: 'Tindakan dibatalkan.',
  api_unavailable: 'Gloo tidak dapat menghubungi layanan AI.',
  invalid_token: 'Akses AI Gloo tidak valid atau sudah kedaluwarsa.',
  rate_limited: 'Terlalu banyak permintaan. Coba lagi nanti.',
  provider_error: 'Penyedia model sedang mengalami gangguan.',
  timeout: 'Layanan AI melewati batas waktu.',
  malformed_response: 'Respons layanan AI tidak sesuai kontrak.',
};

export class GlooError extends Error {
  constructor(readonly code: ErrorCode) {
    super(messages[code]);
    this.name = 'GlooError';
  }

  toJSON(): PublicError {
    return { code: this.code, message: this.message };
  }
}

export function publicError(error: unknown): PublicError {
  return error instanceof GlooError ? error.toJSON() : new GlooError('execution_failed').toJSON();
}
