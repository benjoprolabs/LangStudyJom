import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3, Boxes, Calculator, ClipboardList, Coins, Command, FileDown, Flame, History, LayoutDashboard, Menu, Percent, Search, Settings as SettingsIcon,
  ShoppingBag, Sparkles, Star, Swords, Tags, Target, X,
} from 'lucide-react';
import { useI18n } from '@/i18n/i18n';
import type { StringKey } from '@/i18n/strings';
import { COMMANDS, parseCommand } from '@/lib/commands';
import { db } from '@/db/database';
import { log, saveSettings } from '@/db/repo';
import { useSettings } from '@/hooks/data';
import { cx, useToast } from './ui';

type NavItem = { to: string; key: StringKey; icon: ReactNode; end?: boolean };
const NAV: { group: StringKey; items: NavItem[] }[] = [
  { group: 'nav.overview', items: [
    { to: '/', key: 'nav.dashboard', icon: <LayoutDashboard className="h-4 w-4" />, end: true },
    { to: '/report', key: 'nav.report', icon: <ClipboardList className="h-4 w-4" /> },
  ] },
  { group: 'nav.research', items: [
    { to: '/trends', key: 'nav.trends', icon: <Flame className="h-4 w-4" /> },
    { to: '/research/tiktok', key: 'nav.tiktok', icon: <ShoppingBag className="h-4 w-4" /> },
    { to: '/research/shopee', key: 'nav.shopee', icon: <ShoppingBag className="h-4 w-4" /> },
    { to: '/research/lazada', key: 'nav.lazada', icon: <ShoppingBag className="h-4 w-4" /> },
    { to: '/hunter', key: 'nav.hunter', icon: <Target className="h-4 w-4" /> },
    { to: '/price', key: 'nav.price', icon: <Tags className="h-4 w-4" /> },
    { to: '/commission', key: 'nav.commission', icon: <Percent className="h-4 w-4" /> },
    { to: '/competitors', key: 'nav.competitors', icon: <Swords className="h-4 w-4" /> },
  ] },
  { group: 'nav.studio', items: [
    { to: '/content', key: 'nav.content', icon: <Sparkles className="h-4 w-4" /> },
    { to: '/profit', key: 'nav.profit', icon: <Calculator className="h-4 w-4" /> },
  ] },
  { group: 'nav.library', items: [
    { to: '/products', key: 'nav.products', icon: <Boxes className="h-4 w-4" /> },
    { to: '/watchlist', key: 'nav.watchlist', icon: <Star className="h-4 w-4" /> },
    { to: '/history', key: 'nav.history', icon: <History className="h-4 w-4" /> },
    { to: '/export', key: 'nav.export', icon: <FileDown className="h-4 w-4" /> },
    { to: '/settings', key: 'nav.settings', icon: <SettingsIcon className="h-4 w-4" /> },
  ] },
];

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useI18n();
  return (
    <nav aria-label={t('nav.menu')} className="space-y-5">
      {NAV.map((g) => (
        <div key={g.group}>
          <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted/80">{t(g.group)}</p>
          <ul className="space-y-0.5">
            {g.items.map((i) => (
              <li key={i.to}>
                <NavLink to={i.to} end={i.end} onClick={onNavigate}
                  className={({ isActive }) => cx('flex min-h-[38px] items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors', isActive ? 'bg-primary/15 font-medium text-fg shadow-[inset_2px_0_0_rgb(var(--primary))]' : 'text-muted hover:bg-surface-2 hover:text-fg')}>
                  {i.icon}{t(i.key)}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function Brand() {
  const { t } = useI18n();
  return (
    <div className="flex items-center gap-2.5">
      <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-primary to-accent text-[#140f24]"><BarChart3 className="h-5 w-5" /></div>
      <div className="leading-tight">
        <p className="text-sm font-semibold tracking-wide">QHAZE</p>
        <p className="text-[11px] text-muted">Affiliate Intelligence</p>
      </div>
      <span className="sr-only">{t('appName')}</span>
    </div>
  );
}

export function CommandBar() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const toast = useToast();
  const [value, setValue] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const ref = useRef<HTMLInputElement>(null);
  const suggestions = useMemo(() => {
    if (!value.startsWith('/')) return [];
    const word = value.slice(1).split(/\s/)[0]!.toLowerCase();
    return COMMANDS.filter((c) => c.startsWith(word));
  }, [value]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement))) {
        e.preventDefault();
        ref.current?.focus();
        if (e.key === '/') { setValue('/'); setOpen(true); }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const run = async (text: string) => {
    const input = text.trim();
    if (!input) return;
    if (input.startsWith('/')) {
      const cmd = parseCommand(input);
      if (!cmd) { toast(t('cmd.unknown'), 'error'); return; }
      await log(db, { kind: 'command', module: cmd.name, query: input, detail: cmd.route });
      navigate(cmd.route);
    } else {
      navigate(`/products?q=${encodeURIComponent(input)}`);
    }
    setValue('');
    setOpen(false);
    ref.current?.blur();
  };

  return (
    <div className="relative w-full max-w-xl">
      <Command className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
      <input
        ref={ref}
        className="input h-10 pl-9 pr-12"
        placeholder={t('cmd.placeholder')}
        value={value}
        aria-label={t('cmd.placeholder')}
        data-testid="command-input"
        role="combobox"
        aria-expanded={open && suggestions.length > 0}
        aria-controls="command-list"
        onChange={(e) => { setValue(e.target.value); setOpen(true); setActive(0); }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, suggestions.length - 1)); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
          else if (e.key === 'Tab' && suggestions[active] && value.split(/\s/).length === 1) { e.preventDefault(); setValue(`/${suggestions[active]} `); }
          else if (e.key === 'Enter') {
            e.preventDefault();
            const typed = value.trim();
            const exact = parseCommand(typed);
            void run(!exact && suggestions[active] && typed.split(/\s/).length === 1 ? `/${suggestions[active]}` : typed);
          } else if (e.key === 'Escape') { setOpen(false); ref.current?.blur(); }
        }}
      />
      <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded border border-border px-1.5 font-mono text-[10px] text-muted sm:block">/</kbd>
      {open && suggestions.length > 0 && (
        <ul id="command-list" role="listbox" className="card absolute left-0 right-0 top-12 z-40 max-h-80 overflow-auto bg-surface p-1 shadow-xl" data-testid="command-list">
          {suggestions.map((c, i) => (
            <li key={c} role="option" aria-selected={i === active}>
              <button type="button" onMouseDown={(e) => { e.preventDefault(); void run(`/${c}`); }}
                className={cx('flex w-full items-center justify-between gap-3 rounded-md px-3 py-2 text-left text-sm', i === active ? 'bg-primary/15' : 'hover:bg-surface-2')}>
                <span className="font-mono text-primary">/{c}</span>
                <span className="truncate text-xs text-muted">{t(`cmd.${c}` as StringKey)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function Layout({ children }: { children: ReactNode }) {
  const { t, lang } = useI18n();
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  const settings = useSettings();
  useEffect(() => setOpen(false), [loc.pathname]);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[248px_1fr]">
      <aside className="sticky top-0 hidden h-screen overflow-y-auto border-r border-border bg-surface/60 px-3 py-5 lg:block no-print">
        <div className="mb-6 px-2"><Brand /></div>
        <NavLinks />
      </aside>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden no-print" role="dialog" aria-modal="true" aria-label={t('nav.menu')}>
          <div className="absolute inset-0 bg-black/60" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-[82vw] max-w-[300px] overflow-y-auto border-r border-border bg-surface px-3 py-4">
            <div className="mb-5 flex items-center justify-between px-2">
              <Brand />
              <button type="button" className="btn-ghost px-2" onClick={() => setOpen(false)} aria-label={t('nav.close')}><X className="h-5 w-5" /></button>
            </div>
            <NavLinks onNavigate={() => setOpen(false)} />
          </div>
        </div>
      )}
      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex items-center gap-2 border-b border-border bg-bg/85 px-3 py-2.5 backdrop-blur sm:px-6 no-print">
          <button type="button" className="btn-ghost px-2 lg:hidden" onClick={() => setOpen(true)} aria-label={t('nav.menu')} data-testid="menu-button"><Menu className="h-5 w-5" /></button>
          <CommandBar />
          <div className="ml-auto flex items-center gap-1">
            <button type="button" className="btn-ghost px-2 font-mono text-xs" data-testid="lang-toggle"
              onClick={() => void saveSettings(db, { language: settings.language === 'ms' ? 'en' : 'ms' })} aria-label={t('st.language')}>
              {settings.language === 'ms' ? 'BM' : 'EN'}
            </button>
            <NavLink to="/products" className="btn-ghost hidden px-2 sm:inline-flex" aria-label={t('nav.products')}><Search className="h-4 w-4" /></NavLink>
            <NavLink to="/profit" className="btn-ghost hidden px-2 sm:inline-flex" aria-label={t('nav.profit')}><Coins className="h-4 w-4" /></NavLink>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1400px] px-3 py-5 sm:px-6 sm:py-7">{children}</main>
      </div>
    </div>
  );
}
