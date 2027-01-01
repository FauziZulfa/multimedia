import { Lock } from 'lucide-react';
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
}: MeetingSwitcherProps) {
  const handleSelect = (m: MeetingNumber) => {
    onSelectMeeting(m);
  };

  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
      <div
        role="tablist"
        aria-label="Pilih pertemuan"
        className="grid grid-cols-2 w-full sm:w-auto sm:min-w-[420px] gap-1.5 p-1.5 bg-slate-200/90 border border-slate-300 rounded-xl"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeMeeting === 1}
          onClick={() => handleSelect(1)}
          className={`flex flex-col items-center justify-center text-center px-2.5 sm:px-4 py-2.5 rounded-lg border transition-all cursor-pointer min-h-[56px] ${
            activeMeeting === 1
              ? 'bg-slate-900 text-white border-slate-900 border-b-[3px] border-b-amber-400 shadow-sm'
              : 'bg-white text-slate-700 border-slate-300/80 border-b-[3px] border-b-slate-300 hover:text-slate-950 hover:border-slate-400'
          }`}
        >
          <span
            className={`text-[10px] sm:text-[11px] font-mono font-bold tracking-wider uppercase leading-none ${
              activeMeeting === 1 ? 'text-amber-400' : 'text-slate-500'
            }`}
          >
            Pertemuan 1
          </span>
          <span className="text-xs sm:text-sm font-semibold leading-tight mt-1">
            Menyajikan Data
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeMeeting === 2}
          onClick={() => handleSelect(2)}
          className={`flex flex-col items-center justify-center text-center px-2.5 sm:px-4 py-2.5 rounded-lg border transition-all cursor-pointer min-h-[56px] ${
            activeMeeting === 2
              ? 'bg-slate-900 text-white border-slate-900 border-b-[3px] border-b-amber-400 shadow-sm'
              : meeting2Unlocked
              ? 'bg-white text-slate-700 border-slate-300/80 border-b-[3px] border-b-slate-300 hover:text-slate-950 hover:border-slate-400'
              : 'bg-white/80 text-slate-500 border-slate-300/70 border-b-[3px] border-b-amber-300/80 hover:bg-white hover:text-slate-800'
          }`}
        >
          <span
            className={`inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-mono font-bold tracking-wider uppercase leading-none ${
              activeMeeting === 2
                ? 'text-amber-400'
                : meeting2Unlocked
                ? 'text-slate-500'
                : 'text-amber-700'
            }`}
          >
            {!meeting2Unlocked && <Lock className="w-3 h-3 shrink-0" />}
            <span>Pertemuan 2</span>
          </span>
          <span className="text-xs sm:text-sm font-semibold leading-tight mt-1">
            Menafsirkan Data
          </span>
        </button>
      </div>
    </div>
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
  onBackToP1,
}: MeetingLockedCardProps) {
  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-12 text-center max-w-2xl mx-auto">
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
      {onBackToP1 && (
        <div className="mt-7 flex items-center justify-center">
          <button
            type="button"
            onClick={onBackToP1}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer min-h-[42px]"
          >
            Kembali ke Pertemuan 1
          </button>
        </div>
      )}
    </div>
  );
}
