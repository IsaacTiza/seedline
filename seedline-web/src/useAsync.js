import { useEffect, useState } from 'react';

export function useAsync(fn, deps) {
  const [s, setS] = useState({ data: null, error: null, loading: true });
  const [n, setN] = useState(0);
  useEffect(() => {
    let live = true;
    setS((p) => ({ ...p, loading: true, error: null }));
    fn().then(
      (data) => live && setS({ data, error: null, loading: false }),
      (error) => live && setS({ data: null, error, loading: false })
    );
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, n]);
  return { ...s, reload: () => setN((x) => x + 1) };
}
