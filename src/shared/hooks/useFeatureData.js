/* oxlint-disable react/set-state-in-effect */
import { useCallback, useEffect, useRef, useState } from 'react';

const featureDataCache = new Map();
const activeRequests = new Map();

export function useFeatureData(loader, dependencies = [], cacheKey) {
  if (!cacheKey) throw new Error('useFeatureData requires a stable cache key.');

  const queryKey = `${cacheKey}:${JSON.stringify(dependencies)}`;
  const loaderRef = useRef(loader);
  const cachedAtRender = featureDataCache.get(queryKey);
  const [snapshot, setSnapshot] = useState(() => ({
    queryKey,
    data: cachedAtRender?.data ?? [],
    loading: !cachedAtRender,
    error: '',
    warning: '',
  }));

  useEffect(() => {
    loaderRef.current = loader;
  }, [loader, queryKey]);

  const reload = useCallback(async () => {
    const cached = featureDataCache.get(queryKey);
    setSnapshot(current => ({
      queryKey,
      data: current.queryKey === queryKey ? current.data : cached?.data ?? [],
      loading: !cached,
      error: '',
      warning: '',
    }));

    const requestId = Symbol(queryKey);
    activeRequests.set(queryKey, requestId);
    try {
      const result = await loaderRef.current();
      if (activeRequests.get(queryKey) !== requestId) return;

      if (result?.ok) {
        const data = result.data ?? [];
        featureDataCache.set(queryKey, { data });
        setSnapshot({
          queryKey,
          data,
          loading: false,
          error: '',
          warning: result.warning || '',
        });
        return;
      }

      const message = result?.error || 'No se pudieron cargar los datos.';
      setSnapshot(current => {
        const latestCache = featureDataCache.get(queryKey);
        const data = current.queryKey === queryKey ? current.data : latestCache?.data ?? [];
        return {
          queryKey,
          data,
          loading: false,
          error: latestCache ? '' : message,
          warning: latestCache ? message : '',
        };
      });
    } catch (loadError) {
      if (activeRequests.get(queryKey) !== requestId) return;
      const message = loadError instanceof Error
        ? loadError.message
        : 'No se pudieron cargar los datos.';
      setSnapshot(current => {
        const latestCache = featureDataCache.get(queryKey);
        const data = current.queryKey === queryKey ? current.data : latestCache?.data ?? [];
        return {
          queryKey,
          data,
          loading: false,
          error: latestCache ? '' : message,
          warning: latestCache ? message : '',
        };
      });
    } finally {
      if (activeRequests.get(queryKey) === requestId) activeRequests.delete(queryKey);
    }
  }, [queryKey]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const snapshotIsCurrent = snapshot.queryKey === queryKey;
  const currentCache = featureDataCache.get(queryKey);
  const data = snapshotIsCurrent ? snapshot.data : currentCache?.data ?? [];

  return {
    data,
    loading: snapshotIsCurrent ? snapshot.loading : !currentCache,
    error: snapshotIsCurrent ? snapshot.error : '',
    warning: snapshotIsCurrent ? snapshot.warning : '',
    reload,
  };
}
