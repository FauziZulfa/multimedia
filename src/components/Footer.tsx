import { useRef, useState } from 'react';
import { Download, Lock, LockOpen, ShieldCheck, X } from 'lucide-react';
import { PageId } from '../types';

interface FooterProps {
  onNavigate: (page: PageId, sectionId?: string) => void;
  onResetAll: () => void;
  meeting2Unlocked?: boolean;
  onToggleMeeting2Unlock?: (unlock: boolean) => void;
}

export function Footer({
  onNavigate,
  onResetAll,
  meeting2Unlocked = false,
  onToggleMeeting2Unlock,
}: FooterProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [teacherModalOpen, setTeacherModalOpen] = useState(false);
  const tapCountRef = useRef(0);
  const tapTimerRef = useRef<number | null>(null);

  const handleSecretTap = () => {
    if (!onToggleMeeting2Unlock) return;
    tapCountRef.current += 1;
    if (tapTimerRef.current !== null) {
      window.clearTimeout(tapTimerRef.current);
    }
    if (tapCountRef.current >= 3) {
      tapCountRef.current = 0;
      setTeacherModalOpen(true);
      return;
    }
    tapTimerRef.current = window.setTimeout(() => {
      tapCountRef.current = 0;
    }, 1200);
  };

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

        {/* Subtle footer mark — triple tap opens P2 access toggle for teacher */}
        <div className="mt-5 text-center sm:text-left">
          <button
            type="button"
            onClick={handleSecretTap}
            className="text-[11px] text-slate-600 select-none bg-transparent border-0 p-0 cursor-default"
            aria-label="SINAU PRABHA"
          >
            © SINAU PRABHA
          </button>
        </div>
      </div>

      {teacherModalOpen && onToggleMeeting2Unlock && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Kontrol akses Pertemuan 2"
        >
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-[1px]"
            onClick={() => setTeacherModalOpen(false)}
            aria-hidden="true"
          />
          <div className="relative bg-white border border-slate-200 rounded-2xl max-w-md w-full overflow-hidden animate-panel-in text-slate-900">
            <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0" />
                <h2 className="font-display text-base font-semibold">
                  {meeting2Unlocked
                    ? 'Kunci kembali Pertemuan 2?'
                    : 'Buka akses Pertemuan 2?'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setTeacherModalOpen(false)}
                className="w-8 h-8 rounded-lg border border-slate-700 flex items-center justify-center text-slate-300 hover:bg-slate-800 cursor-pointer"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <p className="text-sm text-slate-600 leading-relaxed">
                {meeting2Unlocked
                  ? 'Akses Pertemuan 2 akan ditutup kembali sehingga siswa fokus mengerjakan Pertemuan 1.'
                  : 'Aktifkan akses Pertemuan 2 ketika kelas sudah siap melanjutkan ke materi Menafsirkan Data.'}
              </p>
              <div className="flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setTeacherModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer min-h-[38px]"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onToggleMeeting2Unlock(!meeting2Unlocked);
                    setTeacherModalOpen(false);
                  }}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg cursor-pointer min-h-[38px] ${
                    meeting2Unlocked
                      ? 'bg-slate-900 text-white hover:bg-slate-800'
                      : 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                  }`}
                >
                  {meeting2Unlocked ? (
                    <>
                      <Lock className="w-3.5 h-3.5" />
                      <span>Ya, kunci P2</span>
                    </>
                  ) : (
                    <>
                      <LockOpen className="w-3.5 h-3.5" />
                      <span>Ya, buka P2</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </footer>
  );
}
