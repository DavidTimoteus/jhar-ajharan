import { useEffect, useState } from 'preact/hooks';
import type { Screen } from '../lib/store';
import type { ThemePref } from '../lib/theme';
import { createSession, switchSession, useSessionState } from '../lib/session';

interface Props {
  screen: Screen;
  theme: ThemePref;
  onTheme: (t: ThemePref) => void;
  go: (s: Screen) => void;
}

type NavKey = 'home' | 'cpns' | 'bumn' | 'data' | 'belajar' | 'settings';

const NAV_ITEMS: { key: NavKey; label: string; icon: string; badge?: string }[] = [
  { key: 'home', label: 'Beranda', icon: '⌂' },
  { key: 'cpns', label: 'Tes CPNS', icon: '✦', badge: 'cpns' },
  { key: 'bumn', label: 'Tes BUMN', icon: '◈', badge: 'bumn' },
  { key: 'data', label: 'Data Science', icon: '▦', badge: 'data' },
  { key: 'belajar', label: 'Belajar', icon: '◫' },
  { key: 'settings', label: 'Bank Soal & Data', icon: '⚙' },
];

export default function Header({ screen, theme, onTheme, go }: Props) {
  const { sessions, active } = useSessionState();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [online, setOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  const activeKey: NavKey | null =
    screen.name === 'track'
      ? screen.family === 'cpns'
        ? 'cpns'
        : screen.family === 'bumn'
          ? 'bumn'
          : screen.family === 'data'
            ? 'data'
            : null
      : screen.name === 'materi'
        ? 'belajar'
        : screen.name === 'home' ||
            screen.name === 'cpns' ||
            screen.name === 'bumn' ||
            screen.name === 'belajar' ||
            screen.name === 'settings'
          ? screen.name
          : null;

  const navigate = (key: NavKey) => {
    setMobileOpen(false);
    if (key === 'cpns' || key === 'bumn' || key === 'data') {
      go({ name: 'track', family: key });
    } else {
      go({ name: key });
    }
  };

  const nextTheme = (): ThemePref => {
    if (theme === 'system') return 'light';
    if (theme === 'light') return 'dark';
    return 'system';
  };

  const themeLabel =
    theme === 'system' ? 'Tema Otomatis' : theme === 'light' ? 'Mode Terang' : 'Mode Gelap';

  return (
    <aside className="sidebar-rail" aria-label="Navigasi utama">
      <div className="rail-top">
        <button
          type="button"
          className="brand"
          onClick={() => navigate('home')}
          aria-label="Kembali ke beranda Jhâr-Ajhârân"
        >
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 64 64" fill="none">
              <rect x="2" y="2" width="60" height="60" rx="18" fill="#1f9d63" />
              <rect x="2" y="52" width="60" height="10" rx="5" fill="#14734a" />
              <path
                d="M27 18V37.5C27 42.2 23.4 45.5 18.8 45.5C15.8 45.5 13.7 44.1 12.6 41.8"
                stroke="#ffffff"
                strokeWidth="4.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M31.5 45L39.5 19.5L49 45"
                stroke="#ffffff"
                strokeWidth="4.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M34.8 37.5H45.8"
                stroke="#ffd166"
                strokeWidth="4.2"
                strokeLinecap="round"
              />
              <circle cx="50" cy="14" r="4" fill="#e8930c" />
            </svg>
          </span>
          <span className="brand-text">
            <span className="brand-name">Jhâr-Ajhârân</span>
            <span className="brand-sub">Jalur belajar harian</span>
          </span>
        </button>

        <button
          type="button"
          className="mobile-menu-btn"
          onClick={() => setMobileOpen((v) => !v)}
          aria-label="Menu navigasi"
          aria-expanded={mobileOpen}
        >
          <span />
          <span />
        </button>
      </div>

      <nav className={`rail-nav ${mobileOpen ? 'is-open' : ''}`}>
        {NAV_ITEMS.map((item) => {
          const active = activeKey === item.key;
          return (
            <button
              key={item.key}
              type="button"
              className={`rail-btn ${active ? 'is-active' : ''}`}
              aria-current={active ? 'page' : undefined}
              onClick={() => navigate(item.key)}
            >
              <span className={`rail-icon rail-icon-${item.key}`} aria-hidden="true">
                {item.icon}
              </span>
              <span className="rail-label">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className={`rail-bottom ${mobileOpen ? 'is-open' : ''}`}>
        <div className="rail-profile-wrap">
          <button
            type="button"
            className="rail-profile-btn"
            onClick={() => setProfileOpen((v) => !v)}
            aria-expanded={profileOpen}
            title="Ganti sesi peserta (riwayat & progres terpisah per profil)"
          >
            <span className="rail-avatar" aria-hidden="true">
              {active.name.slice(0, 1).toUpperCase()}
            </span>
            <span className="rail-profile-copy">
              <strong>{active.name}</strong>
              <small>Sesi aktif ({sessions.length})</small>
            </span>
            <span className="rail-caret" aria-hidden="true">
              {profileOpen ? '▴' : '▾'}
            </span>
          </button>

          {profileOpen && (
            <div className="rail-profile-menu" role="menu">
              <div className="rail-profile-list">
                {sessions.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    role="menuitem"
                    className={`rail-session-item ${s.id === active.id ? 'is-current' : ''}`}
                    onClick={() => {
                      switchSession(s.id);
                      setProfileOpen(false);
                    }}
                  >
                    <span>{s.name}</span>
                    {s.id === active.id && <span aria-hidden="true">✓</span>}
                  </button>
                ))}
              </div>
              <form
                className="rail-session-add"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newName.trim()) return;
                  createSession(newName);
                  setNewName('');
                  setProfileOpen(false);
                }}
              >
                <input
                  type="text"
                  value={newName}
                  placeholder="Nama peserta baru…"
                  maxLength={32}
                  onInput={(e) => setNewName((e.target as HTMLInputElement).value)}
                />
                <button type="submit" className="rail-add-btn" title="Buat sesi baru">
                  +
                </button>
              </form>
            </div>
          )}
        </div>

        <button
          type="button"
          className="rail-utility-btn"
          onClick={() => onTheme(nextTheme())}
        >
          <span aria-hidden="true">
            {theme === 'light' ? '☀' : theme === 'dark' ? '◐' : '◑'}
          </span>
          <span>{themeLabel}</span>
        </button>

        <div className="rail-status">
          <span className={`status-beacon ${online ? 'is-online' : 'is-offline'}`} />
          <span>{online ? 'Cache Browser Aktif' : 'Offline Aktif'}</span>
        </div>
      </div>
    </aside>
  );
}
