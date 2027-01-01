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
        className="grid grid-cols-2 w-full sm:w-auto sm:min-w-[420px] gap-2 p-1.5 bg-[#DCEAF8] border border-[#C2D6EA] rounded-xl"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeMeeting === 1}
          onClick={() => handleSelect(1)}
          className={`flex flex-col items-center justify-center text-center px-3 sm:px-4 py-2.5 rounded-lg border transition-colors cursor-pointer min-h-[56px] ${
            activeMeeting === 1
              ? 'bg-[#1B5E9A] text-white border-[#1B5E9A]'
              : 'bg-white text-[#132338] border-[#C2D6EA] hover:bg-[#D4E7FA]'
          }`}
        >
          <span
            className={`text-[10px] sm:text-[11px] font-mono font-semibold tracking-wider uppercase leading-none ${
              activeMeeting === 1 ? 'text-[#D4E7FA]' : 'text-[#455870]'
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
          className={`flex flex-col items-center justify-center text-center px-3 sm:px-4 py-2.5 rounded-lg border transition-colors cursor-pointer min-h-[56px] ${
            activeMeeting === 2
              ? 'bg-[#1B5E9A] text-white border-[#1B5E9A]'
              : meeting2Unlocked
              ? 'bg-white text-[#132338] border-[#C2D6EA] hover:bg-[#D4E7FA]'
              : 'bg-white/90 text-[#455870] border-[#C2D6EA] hover:bg-[#D4E7FA]'
          }`}
        >
          <span
            className={`inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-mono font-semibold tracking-wider uppercase leading-none ${
              activeMeeting === 2 ? 'text-[#D4E7FA]' : 'text-[#455870]'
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
    <div className="bg-white border border-[#C2D6EA] rounded-2xl p-6 sm:p-12 text-center max-w-2xl mx-auto">
      <div className="w-14 h-14 mx-auto rounded-2xl bg-[#1B5E9A] text-white flex items-center justify-center">
        <Lock className="w-7 h-7" />
      </div>
      <p className="text-xs font-semibold text-[#1B5E9A] mt-5">
        Pertemuan 2 · Menafsirkan Data · Terkunci
      </p>
      <h2 className="font-display text-2xl font-bold text-[#132338] mt-1">
        {title}
      </h2>
      <p className="text-sm text-[#455870] mt-3 leading-relaxed max-w-lg mx-auto">
        {description}
      </p>
      {onBackToP1 && (
        <div className="mt-7 flex items-center justify-center">
          <button
            type="button"
            onClick={onBackToP1}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-[#1B5E9A] rounded-lg hover:bg-[#2A72B5] transition-colors cursor-pointer min-h-[42px]"
          >
            Kembali ke Pertemuan 1
          </button>
        </div>
      )}
    </div>
  );
}
