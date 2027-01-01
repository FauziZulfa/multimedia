import { useState } from 'react';
import { BarChart3, LogOut, Menu, X } from 'lucide-react';
import { PageId } from '../types';

interface HeaderProps {
  activePage: PageId;
  onNavigate: (page: PageId, sectionId?: string) => void;
  onOpenGuide: () => void;
  studentName?: string;
  onLogout?: () => void | Promise<void>;
}

const NAV_ITEMS: { id: PageId; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'learning', label: 'Learning Room' },
  { id: 'exploration', label: 'Data Exploration' },
  { id: 'mission', label: 'Detective Mission' },
  { id: 'quiz', label: 'Quiz Room' },
];

export function Header({
  activePage,
  onNavigate,
  onOpenGuide,
  studentName,
  onLogout,
}: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (page: PageId) => {
    setMobileOpen(false);
    onNavigate(page);
  };

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-[#C2D6EA]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Zone 1: Brand badge + wordmark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer group"
        >
          <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#1B5E9A] text-white group-hover:bg-[#2A72B5] transition-colors">
            <BarChart3 className="w-4 h-4" aria-hidden="true" />
          </span>
          <span className="font-display text-base sm:text-lg font-bold tracking-tight text-[#132338] group-hover:text-[#1B5E9A] transition-colors">
            SINAU PRABHA
          </span>
        </button>

        {/* Zone 2: 5 concise single-line navigation links */}
        <nav
          aria-label="Navigasi utama"
          className="hidden lg:flex items-center gap-1.5 text-sm font-semibold"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`px-3.5 py-2 rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#D4E7FA] text-[#1B5E9A]'
                    : 'text-[#455870] hover:bg-[#EAF3FC] hover:text-[#132338]'
                }`}
                aria-current={isActive ? 'page' : undefined}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Student badge + Alur Belajar + logout + mobile toggle */}
        <div className="flex items-center gap-2 shrink-0">
          {studentName && (
            <span className="hidden md:inline-flex items-center px-3 py-1.5 rounded-lg bg-[#EAF3FC] border border-[#C2D6EA] text-xs font-semibold text-[#132338] whitespace-nowrap max-w-[140px]">
              <span className="break-words">{studentName}</span>
            </span>
          )}

          <button
            type="button"
            onClick={onOpenGuide}
            className="hidden sm:inline-flex items-center justify-center px-3.5 py-2 text-xs font-semibold text-white bg-[#1B5E9A] rounded-lg hover:bg-[#2A72B5] transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[38px]"
          >
            Alur Belajar
          </button>

          {onLogout && (
            <button
              type="button"
              onClick={() => void onLogout()}
              aria-label="Keluar dari sesi siswa"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#C2D6EA] bg-[#DCEAF8] text-xs font-semibold text-[#132338] hover:bg-[#D4E7FA] transition-colors cursor-pointer min-h-[38px]"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span>Keluar</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-[#C2D6EA] bg-[#EAF3FC] text-[#132338] hover:bg-[#D4E7FA] transition-colors cursor-pointer"
            aria-label={mobileOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-[#C2D6EA] bg-white animate-panel-in">
          <nav
            aria-label="Navigasi seluler"
            className="max-w-7xl mx-auto px-4 py-3 flex flex-col gap-1"
          >
            {studentName && (
              <div className="px-3 py-2 mb-1 rounded-lg bg-[#EAF3FC] border border-[#C2D6EA] text-xs text-[#455870]">
                Masuk sebagai:{' '}
                <strong className="text-[#132338]">{studentName}</strong>
              </div>
            )}

            {NAV_ITEMS.map((item) => {
              const isActive = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`w-full text-left px-3 py-3 rounded-lg text-sm font-semibold transition-colors cursor-pointer min-h-[44px] ${
                    isActive
                      ? 'bg-[#D4E7FA] text-[#1B5E9A]'
                      : 'text-[#455870] hover:bg-[#EAF3FC] hover:text-[#132338]'
                  }`}
                  aria-current={isActive ? 'page' : undefined}
                >
                  {item.label}
                </button>
              );
            })}

            <div className="pt-2 mt-1 border-t border-[#C2D6EA] flex flex-col gap-2 sm:hidden">
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenGuide();
                }}
                className="w-full py-3 px-4 text-sm font-semibold text-white bg-[#1B5E9A] rounded-lg hover:bg-[#2A72B5] transition-colors cursor-pointer min-h-[44px]"
              >
                Alur Belajar
              </button>
              {onLogout && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    void onLogout();
                  }}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-3 px-4 text-sm font-semibold text-[#132338] bg-[#DCEAF8] border border-[#C2D6EA] rounded-lg hover:bg-[#D4E7FA] transition-colors cursor-pointer min-h-[44px]"
                >
                  <LogOut className="w-4 h-4 shrink-0" />
                  <span>Keluar</span>
                </button>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
