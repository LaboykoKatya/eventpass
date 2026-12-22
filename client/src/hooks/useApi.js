import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/client';

// Завантаження даних з API зі станами loading / error і можливістю перезавантажити
export function useApi(path, options) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(Boolean(path));
  const key = path + JSON.stringify(options?.query || {});

  const load = useCallback(async () => {
    if (!path) return;
    setLoading(true);
    setError(null);
    try {
      setData(await api(path, options));
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => { load(); }, [load]);

  return { data, error, loading, reload: load, setData };
}
