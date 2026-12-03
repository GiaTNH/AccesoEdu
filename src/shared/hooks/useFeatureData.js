import { useCallback, useEffect, useRef, useState } from 'react';

export function useFeatureData(loader, dependencies = []) {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const loaderRef = useRef(loader);
  const dependenciesKey = JSON.stringify(dependencies);

  useEffect(() => {
    loaderRef.current = loader;
  }, [loader, dependenciesKey]);

  const reload = useCallback(async () => {
    setLoading(true);
    setError('');
    const result = await loaderRef.current();
    if (result?.ok) setData(result.data ?? []);
    else setError(result?.error || 'No se pudieron cargar los datos.');
    setLoading(false);
  }, []);

  useEffect(() => {
    // oxlint-disable-next-line react(set-state-in-effect)
    reload();
  }, [reload, dependenciesKey]);

  return { data, loading, error, reload };
}
