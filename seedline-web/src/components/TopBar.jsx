import { useSyncExternalStore } from 'react';
import { useLocation } from 'react-router-dom';
import { demoStore } from '../api.js';

const TITLES = {
  '/': 'Score a business',
  '/lender': 'Lender view',
  '/transparency': 'Model and data transparency',
};

export default function TopBar({ open, onToggle }) {
  const { pathname } = useLocation();
  const demo = useSyncExternalStore(demoStore.subscribe, demoStore.get);
  return (
    <header className="topbar">
      <button
        type="button"
        className="icon-btn"
        aria-label={open ? 'Hide navigation' : 'Show navigation'}
        aria-expanded={open}
        aria-controls="sidebar"
        onClick={onToggle}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
      </button>
      <h1 className="page-title ellipsis">{TITLES[pathname] || 'Seedline'}</h1>
      <span className="spacer" />
      {demo && <span className="pill-demo">DEMO DATA</span>}
    </header>
  );
}
