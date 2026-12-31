import { X, ArrowRight } from 'lucide-react';
import { LEARNING_FLOW_STAGES } from '../data/defaults';
import { PageId } from '../types';

interface FlowGuideDrawerProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (page: PageId, sectionId?: string) => void;
}

export function FlowGuideDrawer({ open, onClose, onNavigate }: FlowGuideDrawerProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Panduan alur belajar 2 pertemuan"
    >
      <div
        className="fixed inset-0 bg-slate-950/55 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative w-full max-w-md bg-white h-full overflow-y-auto border-l border-slate-200 flex flex-col animate-panel-in">
        <div className="sticky top-0 bg-slate-900 text-white border-b border-slate-800 px-6 py-4 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold">
              Peta Alur Belajar
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              2 pertemuan · kelas VIII SMP
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-lg border border-slate-700 flex items-center justify-center text-slate-200 hover:bg-slate-800 cursor-pointer"
            aria-label="Tutup panduan alur belajar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 flex-1 space-y-6">
          <p className="text-sm text-slate-600 leading-relaxed">
            Pilih tahapan di bawah untuk langsung menuju menu terkait selama kegiatan kelas berlangsung.
          </p>

          <ol className="divide-y divide-slate-200 border-t border-b border-slate-200">
            {LEARNING_FLOW_STAGES.map((item) => (
              <li key={item.id} className="py-4">
                <div>
                  <p className="text-xs font-mono tabular-nums text-slate-500">
                    Tahap {item.order} · Pertemuan {item.meeting}
                  </p>
                  <h3 className="font-display text-base font-semibold text-slate-900 mt-1">
                    {item.stage}
                  </h3>
                  <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                    {item.activity}
                  </p>
                </div>
                {item.targetPage && (
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate(item.targetPage!, item.targetSection);
                      onClose();
                    }}
                    className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 hover:text-amber-800 cursor-pointer"
                  >
                    <span>Buka {item.stage}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </li>
            ))}
          </ol>

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2">
            <h3 className="text-sm font-semibold text-slate-900">
              Catatan penggunaan
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Website ini berjalan tanpa login. Jawaban kelompok dan tanda centang disimpan otomatis di perangkat masing-masing, lalu bisa diunduh dalam bentuk file untuk dikumpulkan ke guru.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
