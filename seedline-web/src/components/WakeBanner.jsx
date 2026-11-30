import { useEffect, useState, useSyncExternalStore } from 'react';
import { wakeStore } from '../api.js';
import './wake.css';

// Shown when the (free) backend is waking up. Tells the user nothing is wrong and to wait.
export default function WakeBanner() {
  const waking = useSyncExternalStore(wakeStore.subscribe, wakeStore.get);
  const [secs, setSecs] = useState(0);

  useEffect(() => {
    if (!waking) { setSecs(0); return undefined; }
    const t = setInterval(() => setSecs((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [waking]);

  if (!waking) return null;
  return (
    <div className="wake" role="status" aria-live="polite">
      <span className="wake-spin" aria-hidden="true" />
      <p className="wake-text">
        <strong>The server is waking up. Nothing is broken.</strong>{' '}
        Our free host sleeps when idle, so the first load takes about 60 seconds. Please wait, this page will load by itself.
      </p>
      <span className="wake-time" aria-hidden="true">{secs}s</span>
    </div>
  );
}
