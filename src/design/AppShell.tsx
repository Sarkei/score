/**
 * AppShell — das gemeinsame Gerüst, wie in allen Apps.
 *
 * Aufbau und Abstände kommen aus `design/geruest.css` (zentral, nicht hier
 * ändern), Farben aus `design/farben.css`. Diese Datei liefert nur die
 * Struktur: Kopfzeile mit Marke, Navigation als Pillen, Theme-Umschalter,
 * Fußleiste.
 *
 * ScoreTab hat keine Anmeldung; deshalb gibt es weder Konto noch Abmelden.
 * Neu gegenüber den anderen Apps: Navigationspunkte dürfen eine Zahl tragen
 * (laufende Runden). Sie steht als Marke am Punkt, nicht als Extra-Element
 * daneben — sonst springt die Leiste beim Start einer Runde.
 */

import { useEffect, useState, type ReactNode } from 'react';

export type Punkt = {
  id: string;
  label: string;
  /** Kurzform für die untere Leiste am Handy (sonst `label`) */
  kurz?: string;
  icon?: ReactNode;
  /** Kleine Zahl am Punkt, z. B. laufende Runden */
  badge?: number;
};

export type AppShellProps = {
  name: string;
  unterzeile?: string;
  icon?: string;
  marke?: ReactNode;
  punkte: Punkt[];
  aktiv: string;
  onNavigate: (id: string) => void;
  /** Zusätzliche Aktionen rechts vor dem Theme-Umschalter */
  aktionen?: ReactNode;
  fussRechts?: ReactNode;
  ohneFuss?: boolean;
  children: ReactNode;
};

const THEME_SCHLUESSEL = 'scoretab_theme';

/**
 * Theme-Umschalter. Der gespeicherte Wert wird zusätzlich in `index.html` vor
 * dem ersten Bild gesetzt, damit beim Laden nichts aufblitzt.
 */
export function useTheme() {
  const [theme, setTheme] = useState<'dark' | 'light'>(() =>
    typeof document !== 'undefined' && document.documentElement.dataset.theme === 'light'
      ? 'light'
      : 'dark',
  );

  function anwenden(neu: 'dark' | 'light') {
    setTheme(neu);
    document.documentElement.dataset.theme = neu;
    document.documentElement.classList.toggle('dark', neu === 'dark');
    try {
      localStorage.setItem(THEME_SCHLUESSEL, neu);
    } catch (e) {
      /* privater Modus: dann eben ohne Gedächtnis */
    }
  }

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  function wechseln() {
    anwenden(theme === 'dark' ? 'light' : 'dark');
  }

  return { theme, wechseln };
}

export function AppShell({
  name,
  unterzeile,
  icon,
  marke,
  punkte,
  aktiv,
  onNavigate,
  aktionen,
  fussRechts,
  ohneFuss,
  children,
}: AppShellProps) {
  const { theme, wechseln } = useTheme();
  const [mehrOffen, setMehrOffen] = useState(false);

  // Höchstens fünf Ziele in der unteren Leiste; der Rest liegt hinter „Mehr".
  const direkt = punkte.length > 5 ? punkte.slice(0, 4) : punkte;
  const weitere = punkte.length > 5 ? punkte.slice(4) : [];

  const punkt = (p: Punkt) => (
    <button
      key={p.id}
      type="button"
      className={`app-nav-item${p.id === aktiv ? ' is-active' : ''}`}
      onClick={() => onNavigate(p.id)}
      aria-current={p.id === aktiv ? 'page' : undefined}
      aria-label={p.badge ? `${p.label}, ${p.badge} laufend` : undefined}
    >
      {p.icon}
      {p.label}
      {p.badge ? <span className="app-count">{p.badge}</span> : null}
    </button>
  );

  return (
    <div className="app">
      <header className="app-header">
        <div className="app-container app-header__inner">
          <button
            type="button"
            className="app-brand"
            onClick={() => onNavigate(punkte[0]?.id ?? '')}
          >
            <span className="app-brand__mark">
              {icon ? <img src={icon} alt="" width={40} height={40} /> : marke}
            </span>
            <span className="app-brand__text">
              {name}
              {unterzeile && <span className="app-brand__sub">{unterzeile}</span>}
            </span>
          </button>

          <nav className="app-nav desktop-only" aria-label={name}>
            {punkte.map(punkt)}
          </nav>

          <div className="app-actions">
            {aktionen}
            <button
              type="button"
              className="app-iconbtn"
              onClick={wechseln}
              title={theme === 'dark' ? 'Helles Design' : 'Dunkles Design'}
              aria-label={theme === 'dark' ? 'Helles Design' : 'Dunkles Design'}
            >
              {theme === 'dark' ? '☀' : '☾'}
            </button>
          </div>
        </div>

      </header>

      <main className="app-main app-inhalt">
        <div className="app-container">{children}</div>
      </main>

      <nav className="app-tabbar" aria-label={`${name} Bereiche`}>
        <div className="app-tabbar__row">
          {direkt.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`app-tabbar__item${p.id === aktiv ? ' is-active' : ''}`}
              onClick={() => {
                setMehrOffen(false);
                onNavigate(p.id);
              }}
              aria-current={p.id === aktiv ? 'page' : undefined}
            >
              <span className="app-tabbar__icon">
                {p.icon}
                {p.badge ? <span className="app-count">{p.badge}</span> : null}
              </span>
              <span className="app-tabbar__text">{p.kurz ?? p.label}</span>
            </button>
          ))}

          {weitere.length > 0 && (
            <button
              type="button"
              className={`app-tabbar__item${weitere.some((p) => p.id === aktiv) ? ' is-active' : ''}`}
              onClick={() => setMehrOffen((offen) => !offen)}
              aria-expanded={mehrOffen}
              aria-haspopup="menu"
            >
              <span className="app-tabbar__icon">
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <circle cx="5" cy="12" r="1" />
                  <circle cx="12" cy="12" r="1" />
                  <circle cx="19" cy="12" r="1" />
                </svg>
              </span>
              <span className="app-tabbar__text">Mehr</span>
            </button>
          )}
        </div>

        {mehrOffen && weitere.length > 0 && (
          <div className="app-tabbar__mehr" role="menu">
            {weitere.map((p) => (
              <button
                key={p.id}
                type="button"
                role="menuitem"
                className={p.id === aktiv ? 'is-active' : undefined}
                onClick={() => {
                  setMehrOffen(false);
                  onNavigate(p.id);
                }}
              >
                {p.icon}
                <span>{p.label}</span>
                {p.badge ? <span className="app-count">{p.badge}</span> : null}
              </button>
            ))}
          </div>
        )}
      </nav>

      {!ohneFuss && (
        <footer className="app-footer">
          <div className="app-container app-footer__inner">
            <span>{name}</span>
            <span>{fussRechts}</span>
          </div>
        </footer>
      )}
    </div>
  );
}

/** Seitenkopf — überall derselbe Aufbau: Badge, Serif-Titel, ein Satz. */
export function Seitenkopf({
  badge,
  titel,
  satz,
  aktion,
}: {
  badge?: string;
  titel: string;
  satz?: string;
  aktion?: ReactNode;
}) {
  return (
    <section className="app-hero">
      {badge && <span className="app-eyebrow">{badge}</span>}
      <div className="app-hero__zeile">
        <h1 className="app-title">{titel}</h1>
        {aktion}
      </div>
      {satz && <p className="app-lede">{satz}</p>}
    </section>
  );
}

/** Kennzahlenzeile — Label, Zahl, Einheit. Keine Sätze darunter. */
export function Kennzahlen({
  werte,
}: {
  werte: { wert: string; label: string; akzent?: boolean }[];
}) {
  if (werte.length === 0) return null;
  return (
    <div className="stat-row" style={{ ['--stats' as string]: werte.length }}>
      {werte.map((w) => (
        <div className="stat" key={w.label}>
          <div className={`stat__wert${w.akzent ? ' stat__wert--akzent' : ''}`}>{w.wert}</div>
          <div className="stat__label">{w.label}</div>
        </div>
      ))}
    </div>
  );
}
