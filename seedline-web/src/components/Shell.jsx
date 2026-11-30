import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import Sidebar from './Sidebar.jsx';
import TopBar from './TopBar.jsx';
import WakeBanner from './WakeBanner.jsx';
import { getMetrics } from '../api.js';

const Q = '(max-width:1023.98px)';
const KEY = 'seedline.nav';
const read = () => { try { return localStorage.getItem(KEY) !== '0'; } catch { return true; } };
const write = (v) => { try { localStorage.setItem(KEY, v ? '1' : '0'); } catch { /* ignore */ } };

export default function Shell({ children }) {
  const [narrow, setNarrow] = useState(() => window.matchMedia(Q).matches);
  const [open, setOpen] = useState(() => !window.matchMedia(Q).matches && read());
  const { pathname } = useLocation();
  const mainRef = useRef(null);

  useEffect(() => {
    const mq = window.matchMedia(Q);
    const h = () => { setNarrow(mq.matches); setOpen(mq.matches ? false : read()); };
    mq.addEventListener('change', h);
    return () => mq.removeEventListener('change', h);
  }, []);

  useEffect(() => {
    if (narrow) setOpen(false);
    mainRef.current?.scrollTo(0, 0);
  }, [pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!(narrow && open)) return undefined;
    const h = (e) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [narrow, open]);

  // One early call so the DEMO DATA pill is right on every page.
  useEffect(() => { getMetrics().catch(() => {}); }, []);

  const toggle = () => {
    const n = !open;
    setOpen(n);
    if (!narrow) write(n);
  };

  return (
    <div className="shell">
      <div className={`scrim${narrow && open ? ' show' : ''}`} onClick={() => setOpen(false)} />
      <Sidebar open={open} narrow={narrow} />
      <div className="content">
        <TopBar open={open} onToggle={toggle} />
        <WakeBanner />
        <main className="main" id="main" ref={mainRef}>{children}</main>
      </div>
    </div>
  );
}
