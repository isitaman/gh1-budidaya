export type ApiErrorCode =
  | 'VALIDASI'
  | 'STOK_KURANG'
  | 'AKSES_DITOLAK'
  | 'TOKEN_KEDALUWARSA'
  | 'DATA_BERUBAH'
  | 'NOT_FOUND'
  | 'INTERNAL'
  | 'JARINGAN';

export class ApiError extends Error {
  code: ApiErrorCode | string;
  action: string;

  constructor(code: ApiErrorCode | string, message: string, action = '') {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.action = action;
  }
}
