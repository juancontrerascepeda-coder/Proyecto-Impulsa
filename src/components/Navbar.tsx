import React from 'react';
import { LogIn, LogOut, Settings, Sparkles, UserCheck } from 'lucide-react';
import { AccessibilitySettings } from '../types/impulsa.ts';
import { A11yPanel } from './A11yPanel.tsx';

export type AppTab = 'inicio' | 'recursos' | 'estrategias' | 'ayuda';

interface NavbarProps {
  currentTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  repoCount: number;
  savedCount: number;
  isAdmin?: boolean;
  a11yOpen: boolean;
  onToggleA11y: () => void;
  a11ySettings: AccessibilitySettings;
  onUpdateA11y: (settings: Partial<AccessibilitySettings>) => void;
  userEmail?: string | null;
  userDisplayName?: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  authBusy?: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentTab,
  onSelectTab,
  repoCount,
  savedCount,
  isAdmin = false,
  a11yOpen,
  onToggleA11y,
  a11ySettings,
  onUpdateA11y,
  userEmail,
  userDisplayName,
  onSignIn,
  onSignOut,
  authBusy = false
}) => {
  return (
    <header className="bg-white/95 backdrop-blur-md border-b border-slate-200/80 sticky top-0 z-40 hc-card">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:rounded-xl focus:bg-blue-700 focus:text-white focus:font-bold focus:shadow-lg"
      >
        Saltar al contenido principal
      </a>
      <div className="max-w-5xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2">
        {/* Logo Impulsa */}
        <button
          onClick={() => onSelectTab('inicio')}
          className="flex items-center gap-2 text-left group focus-visible:ring-2 focus-visible:ring-blue-600 rounded-lg p-1 shrink-0"
          aria-label="Ir a la pantalla de Inicio de Impulsa"
        >
          <div className="w-8 h-8 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-sm transition-transform group-hover:scale-105 shrink-0">
            <Sparkles className="w-4 h-4 fill-white/20" />
          </div>
          <span className="font-bold text-lg sm:text-xl tracking-tight text-slate-900 hidden min-[480px]:inline">Impulsa</span>
        </button>

        {/* Navegación central accesible */}
        <nav aria-label="Navegación principal" className="flex items-center gap-2 sm:gap-6 text-xs sm:text-sm font-medium min-w-0">
          <button
            onClick={() => onSelectTab('inicio')}
            className={`py-4 sm:py-5 border-b-2 transition-colors flex items-center gap-1 shrink-0 ${
              currentTab === 'inicio'
                ? 'border-blue-600 text-blue-600 font-bold'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
            aria-current={currentTab === 'inicio' ? 'page' : undefined}
          >
            <span>Inicio</span>
          </button>

          {isAdmin && (
            <button
              onClick={() => onSelectTab('recursos')}
              className={`py-4 sm:py-5 border-b-2 transition-colors flex items-center gap-1 shrink-0 ${
                currentTab === 'recursos'
                  ? 'border-blue-600 text-blue-600 font-bold'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
              aria-current={currentTab === 'recursos' ? 'page' : undefined}
            >
              <span>Recursos</span>
              <span
                className="hidden sm:inline text-[11px] px-1.5 py-0.2 rounded-full bg-blue-50 text-blue-700 font-bold border border-blue-200/60"
                aria-label={`${repoCount} recursos educativos estructurados`}
              >
                {repoCount}
              </span>
            </button>
          )}

          <button
            onClick={() => onSelectTab('estrategias')}
            className={`py-4 sm:py-5 border-b-2 transition-colors flex items-center gap-1 shrink-0 ${
              currentTab === 'estrategias'
                ? 'border-blue-600 text-blue-600 font-bold'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
            aria-current={currentTab === 'estrategias' ? 'page' : undefined}
          >
            <span className="hidden sm:inline">Pautas de estudio</span>
            <span className="sm:hidden">Pautas</span>
            {savedCount > 0 && (
              <span
                className="hidden min-[440px]:inline text-[10px] sm:text-[11px] px-1.5 py-0.2 rounded-full bg-amber-50 text-amber-800 font-bold border border-amber-200"
                aria-label={`${savedCount} pautas de estudio guardadas`}
              >
                {savedCount}
              </span>
            )}
          </button>

          <button
            onClick={() => onSelectTab('ayuda')}
            className={`py-4 sm:py-5 border-b-2 transition-colors flex items-center gap-1 shrink-0 ${
              currentTab === 'ayuda'
                ? 'border-blue-600 text-blue-600 font-bold'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
            aria-current={currentTab === 'ayuda' ? 'page' : undefined}
          >
            <span>Ayuda</span>
          </button>
        </nav>

        {/* Auth + Ajustes de Accesibilidad WCAG 2.2 */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 relative">
          {userEmail ? (
            <div className="flex items-center gap-1.5">
              <span
                title={userEmail}
                className="hidden md:inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold max-w-[140px] truncate"
              >
                <UserCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span className="truncate">{userDisplayName || userEmail.split('@')[0]}</span>
              </span>
              <button
                type="button"
                onClick={onSignOut}
                aria-label="Cerrar sesión"
                title="Cerrar sesión"
                className="h-8 sm:h-9 px-2 sm:px-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold inline-flex items-center gap-1"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Salir</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              disabled={authBusy}
              aria-label="Iniciar sesión"
              className="h-8 sm:h-9 px-2 sm:px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs disabled:opacity-50"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{authBusy ? 'Conectando...' : 'Iniciar sesión'}</span>
            </button>
          )}

          <button
            onClick={onToggleA11y}
            aria-expanded={a11yOpen}
            aria-haspopup="dialog"
            aria-label="Ajustes de accesibilidad WCAG 2.2: tamaño de letra, contraste alto y modo de lectura"
            className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl border flex items-center justify-center transition-colors shadow-xs ${
              a11yOpen
                ? 'bg-blue-50 border-blue-500 text-blue-700'
                : 'border-slate-200 text-slate-700 hover:bg-slate-100 hover:text-slate-900 bg-white'
            }`}
          >
            <Settings className="w-4 h-4" />
          </button>

          <A11yPanel
            isOpen={a11yOpen}
            onClose={onToggleA11y}
            settings={a11ySettings}
            onUpdateSettings={onUpdateA11y}
          />
        </div>
      </div>
    </header>
  );
};
