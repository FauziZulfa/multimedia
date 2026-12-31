import { useState } from 'react';
import { Download } from 'lucide-react';
import { PageId } from '../types';

interface FooterProps {
  onNavigate: (page: PageId, sectionId?: string) => void;
  onResetAll: () => void;
}

export function Footer({ onNavigate, onResetAll }: FooterProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <footer className="no-print bg-slate-900 text-slate-300 border-t border-slate-800 mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div>
            <p className="font-display text-base font-bold text-white">
              SINAU PRABHA
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Media Pembelajaran Statistika Kelas VIII SMP · Penyajian &amp; Analisis Data · 2 Pertemuan
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-slate-300">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="hover:text-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => onNavigate('learning')}
              className="hover:text-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Learning Room
            </button>
            <button
              type="button"
              onClick={() => onNavigate('exploration')}
              className="hover:text-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Data Exploration
            </button>
            <button
              type="button"
              onClick={() => onNavigate('mission')}
              className="hover:text-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Detective Mission
            </button>
            <button
              type="button"
              onClick={() => onNavigate('quiz')}
              className="hover:text-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Quiz Room
            </button>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 text-xs text-slate-400">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span>
              Semua progres disimpan otomatis di perangkat ini tanpa akun atau server.
            </span>
            <a
              href="/sinau-prabha.html"
              download="sinau-prabha.html"
              className="inline-flex items-center gap-1.5 text-amber-400 hover:text-amber-300 underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Unduh Versi HTML Offline</span>
            </a>
          </div>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="self-start sm:self-auto text-slate-400 hover:text-amber-300 underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Atur ulang data lokal
            </button>
          ) : (
            <div className="flex items-center gap-3 self-start sm:self-auto">
              <span className="text-amber-300 font-medium">Hapus semua catatan lokal?</span>
              <button
                type="button"
                onClick={() => {
                  onResetAll();
                  setConfirmReset(false);
                }}
                className="px-3 py-1.5 bg-red-600 text-white rounded-md font-medium hover:bg-red-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Ya, hapus
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-3 py-1.5 border border-slate-700 text-slate-200 rounded-md font-medium hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Batal
              </button>
            </div>
          )}
        </div>
      </div>
    </footer>
  );
}
