import { useState } from 'react';
import { BarChart3, Download } from 'lucide-react';
import { PageId } from '../types';

interface FooterProps {
  onNavigate: (page: PageId, sectionId?: string) => void;
  onResetAll: () => void;
}

export function Footer({ onNavigate, onResetAll }: FooterProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <footer className="no-print bg-white text-[#455870] border-t border-[#C2D6EA] mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="flex items-start gap-3">
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#1B5E9A] text-white shrink-0 mt-0.5">
              <BarChart3 className="w-4 h-4" aria-hidden="true" />
            </span>
            <div>
              <p className="font-display text-base font-bold text-[#132338]">
                SINAU PRABHA
              </p>
              <p className="text-xs text-[#455870] mt-0.5">
                Media Pembelajaran Statistika Kelas VIII SMP · Penyajian &amp; Analisis Data · 2 Pertemuan
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-semibold text-[#3A5673]">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="hover:text-[#1B5E9A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => onNavigate('learning')}
              className="hover:text-[#1B5E9A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Learning Room
            </button>
            <button
              type="button"
              onClick={() => onNavigate('exploration')}
              className="hover:text-[#1B5E9A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Data Exploration
            </button>
            <button
              type="button"
              onClick={() => onNavigate('mission')}
              className="hover:text-[#1B5E9A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Detective Mission
            </button>
            <button
              type="button"
              onClick={() => onNavigate('quiz')}
              className="hover:text-[#1B5E9A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Quiz Room
            </button>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-[#C2D6EA] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 text-xs text-[#455870]">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span>
              Draf tersimpan otomatis di perangkat ini. Gunakan tombol kirim untuk mengirim jawaban ke guru.
            </span>
            <a
              href="/sinau-prabha.html"
              download="sinau-prabha.html"
              className="inline-flex items-center gap-1.5 font-semibold text-[#1B5E9A] hover:text-[#2A72B5] underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Unduh Versi HTML Offline</span>
            </a>
          </div>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="self-start sm:self-auto text-[#455870] hover:text-[#1B5E9A] underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Atur ulang data lokal
            </button>
          ) : (
            <div className="flex items-center gap-3 self-start sm:self-auto">
              <span className="text-[#132338] font-semibold">
                Hapus semua catatan lokal?
              </span>
              <button
                type="button"
                onClick={() => {
                  onResetAll();
                  setConfirmReset(false);
                }}
                className="px-3 py-1.5 bg-[#BA1A1A] text-white rounded-lg font-semibold hover:bg-red-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Ya, hapus
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-3 py-1.5 border border-[#C2D6EA] bg-[#DCEAF8] text-[#132338] rounded-lg font-semibold hover:bg-[#D4E7FA] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Batal
              </button>
            </div>
          )}
        </div>

        <div className="mt-5 text-center sm:text-left">
          <span className="text-[11px] text-[#586D85]">© SINAU PRABHA</span>
        </div>
      </div>
    </footer>
  );
}
