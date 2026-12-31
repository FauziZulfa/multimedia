import { useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Circle,
  Copy,
  ExternalLink,
  Link2,
} from 'lucide-react';
import { PageId, QuizConfig } from '../types';
import { getSafeExternalUrl } from '../utils/storage';
import { MeetingLockedCard } from './MeetingGate';

interface QuizRoomPageProps {
  meeting2Unlocked: boolean;
  onToggleMeeting2Unlock: (unlock: boolean) => void;
  onBackToP1: () => void;
  quiz: QuizConfig;
  onUpdateQuiz: (next: QuizConfig) => void;
  onNavigate: (page: PageId, sectionId?: string) => void;
  onNotify: (msg: string) => void;
}

export function QuizRoomPage({
  meeting2Unlocked,
  onToggleMeeting2Unlock,
  onBackToP1,
  quiz,
  onUpdateQuiz,
  onNavigate,
  onNotify,
}: QuizRoomPageProps) {
  const [editing, setEditing] = useState(false);
  const [draftUrl, setDraftUrl] = useState(quiz.url);
  const [draftCode, setDraftCode] = useState(quiz.code);
  const [copiedCode, setCopiedCode] = useState(false);
  const [urlError, setUrlError] = useState('');

  if (!meeting2Unlocked) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-8 animate-panel-in">
        <MeetingLockedCard
          title="Quiz Room dibuka pada Pertemuan 2"
          description="Kuis evaluasi akhir di Wayground hanya dapat diakses setelah seluruh materi dan kasus Pertemuan 1 & 2 selesai dipelajari. Saat ini kelas masih berada di Pertemuan 1 (Menyajikan Data)."
          onBackToP1={onBackToP1}
          onUnlock={() => onToggleMeeting2Unlock(true)}
        />
      </div>
    );
  }

  const safeQuizUrl = getSafeExternalUrl(quiz.url);

  const handleSaveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    if (draftUrl.trim() && !getSafeExternalUrl(draftUrl)) {
      setUrlError('Format tautan tidak valid. Gunakan awalan https://...');
      return;
    }
    onUpdateQuiz({
      ...quiz,
      url: draftUrl.trim(),
      code: draftCode.trim(),
    });
    setUrlError('');
    setEditing(false);
    onNotify('Tautan dan kode sesi Wayground berhasil diperbarui.');
  };

  const handleCopyCode = async () => {
    if (!quiz.code.trim()) return;
    try {
      await navigator.clipboard.writeText(quiz.code.trim());
      setCopiedCode(true);
      onNotify('Kode sesi disalin.');
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      onNotify('Gagal menyalin otomatis.');
    }
  };

  const toggleCheck = (key: keyof QuizConfig['readinessChecks']) => {
    onUpdateQuiz({
      ...quiz,
      readinessChecks: {
        ...quiz.readinessChecks,
        [key]: !quiz.readinessChecks[key],
      },
    });
  };

  const readinessItems: {
    key: keyof QuizConfig['readinessChecks'];
    label: string;
    detail: string;
  }[] = [
    {
      key: 'watchedVideo',
      label: 'Sudah mempelajari Learning Room P1 & P2',
      detail: 'Memahami penyajian data dan ukuran pemusatan (mean, median, modus).',
    },
    {
      key: 'exploredData',
      label: 'Sudah mencoba Data Exploration',
      detail: 'Membandingkan diagram jujur vs sumbu terpotong serta tabel frekuensi.',
    },
    {
      key: 'completedMissions',
      label: 'Sudah menyelesaikan Detective Mission P1 & P2',
      detail: 'Mengerjakan Misi 1–3, Kasus A, Kasus B/C, serta Sidang Detektif.',
    },
  ];

  const allReady = Object.values(quiz.readinessChecks).every(Boolean);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 space-y-10 animate-panel-in">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <p className="text-xs font-medium text-amber-700">
            Pertemuan 2 · Evaluasi Individu
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 mt-1">
            Quiz Room
          </h1>
          <p className="text-sm sm:text-base text-slate-600 mt-2 max-w-2xl">
            Uji kemampuan menyajikan dan menafsirkan data secara mandiri melalui kuis interaktif di Wayground.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setDraftUrl(quiz.url);
            setDraftCode(quiz.code);
            setUrlError('');
            setEditing((prev) => !prev);
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-slate-800 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors self-start whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
        >
          <Link2 className="w-4 h-4 text-amber-700" />
          <span>{editing ? 'Tutup pengaturan' : 'Ubah tautan Wayground'}</span>
        </button>
      </div>

      {/* Teacher Configuration Form */}
      {editing && (
        <form
          onSubmit={handleSaveConfig}
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 animate-panel-in"
        >
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Atur tautan &amp; kode sesi Wayground
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Guru dapat langsung mengganti URL kuis sesuai sesi kelas.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <label className="md:col-span-2 block">
              <span className="text-xs font-semibold text-slate-700">
                Tautan kuis Wayground
              </span>
              <input
                type="text"
                value={draftUrl}
                onChange={(e) => {
                  setDraftUrl(e.target.value);
                  if (urlError) setUrlError('');
                }}
                placeholder="https://wayground.com/join/..."
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-amber-600 outline-none"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-slate-700">
                Kode sesi (opsional)
              </span>
              <input
                type="text"
                value={draftCode}
                onChange={(e) => setDraftCode(e.target.value)}
                placeholder="Contoh: 482 910"
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 focus:bg-white focus:border-amber-600 outline-none"
              />
            </label>
          </div>
          {urlError && <p className="text-xs font-medium text-red-700">{urlError}</p>}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-semibold text-slate-950 bg-amber-400 rounded-lg hover:bg-amber-300 cursor-pointer"
            >
              Simpan pengaturan
            </button>
          </div>
        </form>
      )}

      {/* Main Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 bg-slate-900 text-white rounded-xl p-6 sm:p-8 space-y-6 detective-grid">
          <div>
            <p className="text-xs font-medium text-amber-400">
              Evaluasi Akhir · Wayground
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-1">
              Masuk ke kuis Wayground
            </h2>
            <p className="text-sm text-slate-300 mt-2 leading-relaxed max-w-xl">
              Gunakan nama lengkap sesuai presensi kelas VIII agar hasil evaluasimu tercatat dengan tepat.
            </p>
          </div>

          <div className="border-t border-b border-slate-800 py-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <p className="text-xs text-slate-400">Kode sesi kuis</p>
              <p className="font-mono text-2xl font-semibold tabular-nums text-white mt-1">
                {quiz.code.trim() ? quiz.code.trim() : 'Masukkan di Wayground'}
              </p>
            </div>
            {quiz.code.trim() && (
              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-800 border border-slate-700 rounded-lg hover:bg-slate-700 transition-colors self-start sm:self-auto whitespace-nowrap shrink-0 cursor-pointer min-h-[38px]"
              >
                {copiedCode ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedCode ? 'Tersalin' : 'Salin kode'}</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-4">
            {safeQuizUrl && (
              <a
                href={safeQuizUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-slate-950 bg-amber-400 rounded-lg hover:bg-amber-300 transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
              >
                <span>Buka Kuis di Wayground</span>
                <ExternalLink className="w-4 h-4" />
              </a>
            )}
            <span className="text-xs text-slate-400">
              Terbuka di tab baru · tautan siap diganti guru
            </span>
          </div>

          <div className="pt-4 border-t border-slate-800">
            <h3 className="text-sm font-semibold text-white mb-3">
              Instruksi singkat
            </h3>
            <ol className="space-y-2 text-sm text-slate-300 list-decimal list-inside leading-relaxed">
              <li>Pastikan koneksi internet perangkatmu stabil.</li>
              <li>Salin kode sesi jika dibagikan guru, lalu tekan tombol buka kuis.</li>
              <li>Tulis nama lengkap dan kelas sebelum mulai mengerjakan.</li>
              <li>Kerjakan secara jujur dan mandiri, lalu isi catatan refleksi.</li>
            </ol>
          </div>
        </div>

        <aside className="lg:col-span-5 space-y-5">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h3 className="font-display text-lg font-semibold text-slate-900">
                Cek kesiapan sebelum kuis
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                {allReady
                  ? 'Semua persiapan sudah lengkap. Selamat mengerjakan!'
                  : 'Centang tahap yang sudah selesai kamu kerjakan.'}
              </p>
            </div>
            <ul className="divide-y divide-slate-200">
              {readinessItems.map((item) => {
                const checked = quiz.readinessChecks[item.key];
                return (
                  <li key={item.key}>
                    <button
                      type="button"
                      onClick={() => toggleCheck(item.key)}
                      className="w-full text-left px-6 py-4 flex items-start gap-3.5 hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <span className="mt-0.5 shrink-0">
                        {checked ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                        ) : (
                          <Circle className="w-5 h-5 text-slate-300" />
                        )}
                      </span>
                      <span>
                        <span
                          className={`block text-sm font-semibold ${
                            checked ? 'text-emerald-800' : 'text-slate-900'
                          }`}
                        >
                          {item.label}
                        </span>
                        <span className="block text-xs text-slate-600 mt-0.5">
                          {item.detail}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 flex items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Sudah selesai kuis?
              </h3>
              <p className="text-xs text-slate-600 mt-1">
                Isi catatan refleksi singkat di halaman Home.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('home', 'refleksi')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-900 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[38px]"
            >
              <span>Refleksi</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
