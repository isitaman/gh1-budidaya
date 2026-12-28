import { useMutation, useQuery, type QueryKey } from '@tanstack/react-query';
import { post } from './client';

export function useApiQuery<T>(key: QueryKey, action: string, payload: unknown = {}, enabled = true) {
  return useQuery<T>({
    queryKey: key,
    queryFn: () => post<T>(action, payload),
    enabled
  });
}

export function useApiMutation<TData = unknown, TVars = unknown>(
  action: string,
  opts?: { onSuccess?: (data: TData) => void; onError?: (e: Error) => void }
) {
  return useMutation<TData, Error, TVars>({
    mutationFn: (payload: TVars) => post<TData>(action, payload),
    onSuccess: opts?.onSuccess,
    onError: opts?.onError
  });
}

/** Konfirmasi stok minus: bila server menolak dengan STOK_KURANG, tampilkan modal lalu kirim ulang izinkanMinus:true. */
export function isStokKurang(e: unknown): boolean {
  return !!e && typeof e === 'object' && (e as { code?: string }).code === 'STOK_KURANG';
}
