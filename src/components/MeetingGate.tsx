import { useState } from 'react';
import { Lock, LockOpen, ShieldCheck, X } from 'lucide-react';
import { MeetingNumber } from '../types';

interface MeetingSwitcherProps {
  activeMeeting: MeetingNumber;
  meeting2Unlocked: boolean;
  onSelectMeeting: (m: MeetingNumber) => void;
  onToggleUnlock: (unlock: boolean) => void;
}

export function MeetingSwitcher({
  activeMeeting,
  meeting2Unlocked,
  onSelectMeeting,
  onToggleUnlock,
}: MeetingSwitcherProps) {
  const [confirmOpen, setConfirmOpen] = useState(false);

  const handleSelect = (m: MeetingNumber) => {
    if (m === 2 && !meeting2Unlocked) {
      setConfirmOpen(true);
      return;
    }
    onSelectMeeting(m);
  };

  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div
          role="tablist"
          aria-label="Pilih pertemuan"
          className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-200/80 rounded-lg self-start"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeMeeting === 1}
            onClick={() => handleSelect(1)}
            className={`px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[38px] ${
              activeMeeting === 1
                ? 'bg-slate-900 text-white'
                : 'text-slate-700 hover:text-slate-950'
            }`}
          >
            Pertemuan 1: Menyajikan Data
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeMeeting === 2}
            onClick={() => handleSelect(2)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[38px] ${
              activeMeeting === 2
                ? 'bg-slate-900 text-white'
                : meeting2Unlocked
                ? 'text-slate-700 hover:text-slate-950'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            {!meeting2Unlocked && <Lock className="w-3.5 h-3.5 shrink-0 text-amber-700" />}
            <span>Pertemuan 2: Menafsirkan Data</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setConfirmOpen(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors self-start sm:self-auto whitespace-nowrap shrink-0 cursor-pointer min-h-[38px]"
        >
          {meeting2Unlocked ? (
            <>
              <Lock className="w-3.5 h-3.5 text-slate-500" />
              <span>Guru: Kunci Pertemuan 2</span>
            </>
          ) : (
            <>
              <LockOpen className="w-3.5 h-3.5 text-amber-700" />
              <span>Guru: Buka Pertemuan 2</span>
            </>
          )}
        </button>
      </div>

      {confirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Kontrol akses Pertemuan 2"
        >
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-[1px]"
            onClick={() => setConfirmOpen(false)}
            aria-hidden="true"
          />
          <div className="relative bg-white border border-slate-200 rounded-2xl max-w-md w-full overflow-hidden animate-panel-in">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between gap-4">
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
                onClick={() => setConfirmOpen(false)}
                className="w-8 h-8 rounded-lg border border-slate-700 flex items-center justify-center text-slate-300 hover:bg-slate-800 cursor-pointer"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-5">
              <p className="text-sm text-slate-600 leading-relaxed">
                {meeting2Unlocked
                  ? 'Materi, data eksplorasi, LKPD (Kasus A, B, C), dan kuis Pertemuan 2 akan disembunyikan kembali agar siswa fokus pada Pertemuan 1.'
                  : 'Pengaturan ini digunakan guru ketika kelas sudah siap memasuki Pertemuan 2 (Menafsirkan Data: mean, median, modus, Kasus A/B/C, dan Quiz Room).'}
              </p>
              <div className="flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setConfirmOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer min-h-[38px]"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onToggleUnlock(!meeting2Unlocked);
                    setConfirmOpen(false);
                  }}
                  className={`px-4 py-2 text-xs font-semibold rounded-lg cursor-pointer min-h-[38px] ${
                    meeting2Unlocked
                      ? 'bg-slate-900 text-white hover:bg-slate-800'
                      : 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                  }`}
                >
                  {meeting2Unlocked ? 'Ya, kunci P2' : 'Ya, buka Pertemuan 2'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

interface MeetingLockedCardProps {
  title: string;
  description: string;
  onUnlock: () => void;
  onBackToP1?: () => void;
}

export function MeetingLockedCard({
  title,
  description,
  onUnlock,
  onBackToP1,
}: MeetingLockedCardProps) {
  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-8 sm:p-12 text-center max-w-2xl mx-auto">
      <div className="w-14 h-14 mx-auto rounded-2xl bg-slate-900 text-amber-400 flex items-center justify-center">
        <Lock className="w-7 h-7" />
      </div>
      <p className="text-xs font-medium text-amber-700 mt-5">
        Pertemuan 2 · Menafsirkan Data · Terkunci
      </p>
      <h2 className="font-display text-2xl font-bold text-slate-900 mt-1">
        {title}
      </h2>
      <p className="text-sm text-slate-600 mt-3 leading-relaxed max-w-lg mx-auto">
        {description}
      </p>
      <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
        {onBackToP1 && (
          <button
            type="button"
            onClick={onBackToP1}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer min-h-[42px]"
          >
            Kembali ke Pertemuan 1
          </button>
        )}
        <button
          type="button"
          onClick={onUnlock}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-slate-950 bg-amber-400 rounded-lg hover:bg-amber-300 transition-colors cursor-pointer min-h-[42px]"
        >
          <LockOpen className="w-4 h-4" />
          <span>Guru: Buka Pertemuan 2</span>
        </button>
      </div>
    </div>
  );
}
