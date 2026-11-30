import { useEffect, useState } from 'react';

// Loads data for a page. `load` must be stable (wrap it in useCallback) and return a promise.
// Pass a `refreshKey` to reload whenever it changes. While reloading, the previous data stays
// visible so the page does not flicker.
export function useLoad(load, refreshKey = null) {
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState({ load: null, version: -1, refreshKey: null, data: null, error: null });

  useEffect(() => {
    let cancelled = false;
    load()
      .then((data) => { if (!cancelled) setResult({ load, version, refreshKey, data, error: null }); })
      .catch((error) => { if (!cancelled) setResult({ load, version, refreshKey, data: null, error }); });
    return () => { cancelled = true; };
  }, [load, version, refreshKey]);

  const sameLoad = result.load === load;
  const current = sameLoad && result.version === version && result.refreshKey === refreshKey;
  return {
    data: sameLoad ? result.data : null,
    error: current ? result.error : null,
    loading: !current,
    reload: () => setVersion((v) => v + 1),
  };
}