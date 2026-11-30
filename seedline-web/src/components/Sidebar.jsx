import { useEffect, useRef } from 'react';
import { NavLink } from 'react-router-dom';
import { API_MODE } from '../api.js';

const Ic = ({ d }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

const ITEMS = [
  { to: '/', label: 'Score', end: true, d: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-5a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z' },
  { to: '/lender', label: 'Lender view', d: 'M5 20V10m7 10V4m7 16v-7' },
  { to: '/transparency', label: 'Transparency', d: 'M12 3 4 6v6c0 4.5 3.2 7.8 8 9 4.8-1.2 8-4.5 8-9V6l-8-3Zm0 6v4m0 3h.01' },
];

export default function Sidebar({ open, narrow }) {
  const nav = useRef(null);
  useEffect(() => {
    if (open && narrow) nav.current?.querySelector('a')?.focus();
  }, [open, narrow]);

  return (
    <aside id="sidebar" className={`sidebar${open ? ' open' : ''}`} aria-label="Main navigation">
      <div className="sidebar-inner">
        <div className="brand">
          <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
            <circle cx="14" cy="14" r="14" fill="#D6E04F" />
            <path d="M7 19c4 0 5-4 7-7s5-3 7-3" stroke="#1A1713" strokeWidth="2.4" fill="none" strokeLinecap="round" />
            <circle cx="21" cy="9" r="2.6" fill="#E0652B" />
          </svg>
          <span className="brand-name">Seedline</span>
        </div>
        <nav className="nav" ref={nav}>
          {ITEMS.map((i) => (
            <NavLink key={i.to} to={i.to} end={i.end} title={open ? undefined : i.label} className={({ isActive }) => (isActive ? 'active' : '')}>
              <Ic d={i.d} />
              <span className="nav-label">{i.label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="side-foot">
          <p className="note">Nigeria 2021 survey data (PeopleSuN, CC BY 4.0). Proof of concept, not for real lending decisions.</p>
          <p>Source: {API_MODE}</p>
        </div>
      </div>
    </aside>
  );
}
