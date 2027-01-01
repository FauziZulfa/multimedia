import { useState } from 'react';
import { ArrowRight, Check, Copy, Download, FolderOpen, Lock, Search } from 'lucide-react';
import {
  ASSET_PATHS,
  DIGITAL_LITERACY_NOTES,
  LEARNING_FLOW_STAGES,
  LEARNING_OBJECTIVES,
} from '../data/defaults';
import { MeetingNumber, PageId, ReflectionState } from '../types';
import { downloadTextFile } from '../utils/storage';
import { SafeImage } from './SafeImage';
import { MeetingSwitcher } from './MeetingGate';

interface HomePageProps {
  activeMeeting: MeetingNumber;
  meeting2Unlocked: boolean;
  onSelectMeeting: (m: MeetingNumber) => void;
  onToggleMeeting2Unlock: (unlock: boolean) => void;
  onNavigate: (page: PageId, sectionId?: string) => void;
  reflection: ReflectionState;
  onUpdateReflection: (next: ReflectionState) => void;
  onNotify: (msg: string) => void;
}

export function HomePage({
  activeMeeting,
  meeting2Unlocked,
  onSelectMeeting,
  onToggleMeeting2Unlock,
  onNavigate,
  reflection,
  onUpdateReflection,
  onNotify,
}: HomePageProps) {
  const [copiedReflection, setCopiedReflection] = useState(false);

  const objectives = LEARNING_OBJECTIVES[activeMeeting];

  const formatReflectionText = () =>
    [
      'REFLEKSI PEMBELAJARAN — SINAU PRABHA',
      '========================================',
      '',
      '1. Hal baru yang paling dipahami:',
      reflection.keyInsight.trim() || '(Belum diisi)',
      '',
      '2. Bagian yang masih menantang:',
      reflection.challenge.trim() || '(Belum diisi)',
      '',
      '3. Pertanyaan untuk diskusi kelas:',
      reflection.questionForTeacher.trim() || '(Belum diisi)',
    ].join('\n');

  const handleCopyReflection = async () => {
    try {
      await navigator.clipboard.writeText(formatReflectionText());
      setCopiedReflection(true);
      onNotify('Catatan refleksi disalin.');
      setTimeout(() => setCopiedReflection(false), 1800);
    } catch {
      onNotify('Tidak dapat menyalin otomatis. Gunakan tombol unduh.');
    }
  };

  return (
    <div className="space-y-14 lg:space-y-16 animate-panel-in">
      {/* Contrast Navy Detective Hero */}
      <section className="bg-slate-900 text-white border-b border-slate-800 detective-grid">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-medium text-amber-400 tracking-wide mb-3 flex items-center gap-2">
                <Search className="w-3.5 h-3.5 shrink-0" />
                <span>Matematika Kelas VIII SMP · 2 Pertemuan (2 &times; 80 Menit)</span>
              </p>
              <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-white leading-[1.1]">
                Pecahkan misteri angka bersama SINAU PRABHA
              </h1>
              <p className="mt-5 text-base text-slate-300 leading-relaxed max-w-xl">
                Ruang belajar dan investigasi data interaktif. Pada Pertemuan 1 kita fokus <strong>menyajikan data</strong>, sedangkan Pertemuan 2 fokus <strong>menafsirkan data</strong> (terbuka saat guru mengizinkan).
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate('learning')}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-slate-950 bg-amber-400 rounded-lg hover:bg-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[44px]"
                >
                  <span>Mulai Belajar</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('mission')}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white border border-slate-600 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[44px]"
                >
                  <FolderOpen className="w-4 h-4 text-amber-400" />
                  <span>Buka Detective Mission</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-6 flex">
              <div className="w-full rounded-2xl border border-slate-700 bg-slate-800 overflow-hidden">
                <SafeImage
                  src={ASSET_PATHS.hero}
                  alt="Ilustrasi meja investigasi data dengan buku grafik, diagram batang, diagram lingkaran, dan kaca pembesar"
                  fallbackLabel="Markas Detektif Data SINAU PRABHA"
                  className="w-full h-full min-h-[240px] lg:min-h-[340px] object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Full-width overview strip */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-6 lg:-mt-10 relative z-10">
        <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200 bg-white overflow-hidden">
          <div className="p-5 sm:p-6">
            <p className="text-xs text-slate-500">Pertemuan 1 (80 menit)</p>
            <p className="font-display text-lg font-semibold text-slate-900 mt-1">
              Menyajikan Data
            </p>
          </div>
          <div className="p-5 sm:p-6">
            <p className="text-xs text-slate-500">Pertemuan 2 (80 menit)</p>
            <p className="font-display text-lg font-semibold text-slate-900 mt-1 flex items-center gap-1.5">
              {!meeting2Unlocked && <Lock className="w-4 h-4 text-amber-700 shrink-0" />}
              <span>Menafsirkan Data</span>
            </p>
          </div>
          <div className="p-5 sm:p-6">
            <p className="text-xs text-slate-500">Status Pertemuan 2</p>
            <p
              className={`font-display text-lg font-semibold mt-1 ${
                meeting2Unlocked ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {meeting2Unlocked ? 'Terbuka' : 'Terkunci'}
            </p>
          </div>
          <div className="p-5 sm:p-6">
            <p className="text-xs text-slate-500">Evaluasi Akhir</p>
            <p className="font-display text-lg font-semibold text-slate-900 mt-1">
              Wayground (P2)
            </p>
          </div>
        </div>
      </section>

      {/* Tujuan Pembelajaran per Pertemuan */}
      <section
        id="petunjuk"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6 scroll-mt-24"
      >
        <MeetingSwitcher
          activeMeeting={activeMeeting}
          meeting2Unlocked={meeting2Unlocked}
          onSelectMeeting={onSelectMeeting}
          onToggleUnlock={onToggleMeeting2Unlock}
        />

        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">
            Tujuan pembelajaran &amp; kontrol pertemuan
          </h2>
          <p className="text-sm text-slate-600 mt-1.5 max-w-2xl">
            Selama masih di Pertemuan 1, materi dan LKPD Pertemuan 2 terkunci otomatis. Guru dapat membuka akses Pertemuan 2 saat waktunya tiba.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 bg-slate-50 border-b border-slate-200">
            <h3 className="font-display text-base font-semibold text-slate-900">
              {activeMeeting === 1
                ? 'Pertemuan 1: Menyajikan Data (80 menit)'
                : 'Pertemuan 2: Menafsirkan Data (80 menit)'}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Tujuan literasi digital menjadi pendamping tambahan, bukan pengganti tujuan matematika.
            </p>
          </div>
          {/* Mobile card view — zero horizontal scrolling */}
          <div className="sm:hidden divide-y divide-slate-200">
            {objectives.map((item) => (
              <div key={item.no} className="p-4 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-slate-500">
                    #{item.no}
                  </span>
                  <span className="text-[11px] font-semibold text-amber-800">
                    {item.achievedVia}
                  </span>
                </div>
                <p className="text-sm text-slate-900 leading-relaxed">
                  {item.objective}
                </p>
              </div>
            ))}
          </div>
          {/* Desktop/tablet table view */}
          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-600 bg-white">
                  <th className="py-3 px-5 w-14">No</th>
                  <th className="py-3 px-5">Tujuan Pembelajaran</th>
                  <th className="py-3 px-5 w-52">Tercapai Lewat</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {objectives.map((item) => (
                  <tr key={item.no}>
                    <td className="py-3.5 px-5 font-mono text-xs tabular-nums text-slate-500">
                      {item.no}
                    </td>
                    <td className="py-3.5 px-5 text-slate-900 leading-relaxed">
                      {item.objective}
                    </td>
                    <td className="py-3.5 px-5 font-medium text-amber-800">
                      {item.achievedVia}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Supporting Digital Literacy Notes */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {DIGITAL_LITERACY_NOTES.map((note, idx) => (
            <div key={idx} className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="font-mono text-[11px] text-amber-700 font-semibold">
                Literasi Digital (Tambahan)
              </p>
              <h3 className="font-display text-base font-semibold text-slate-900 mt-1.5">
                {note.title}
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 mt-1.5 leading-relaxed">
                {note.detail}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Peta Alur Belajar */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-6">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">
            Petunjuk &amp; alur penggunaan menu
          </h2>
          <p className="text-sm text-slate-600 mt-1.5">
            Gunakan bilah menu di atas untuk berpindah antar ruang belajar.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {/* Mobile card view — zero horizontal scrolling */}
          <div className="sm:hidden divide-y divide-slate-200">
            {LEARNING_FLOW_STAGES.map((row) => {
              const isLocked = row.meeting === '2' && !meeting2Unlocked;
              return (
                <div key={row.id} className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <span className="font-mono text-[11px] text-slate-500">
                        {row.order} · Pertemuan {row.meeting}
                      </span>
                      <h3 className="font-semibold text-sm text-slate-900 mt-0.5">
                        {row.stage}
                      </h3>
                    </div>
                    {isLocked ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-400 shrink-0">
                        <Lock className="w-3.5 h-3.5" />
                        <span>Terkunci</span>
                      </span>
                    ) : (
                      row.targetPage && (
                        <button
                          type="button"
                          onClick={() => onNavigate(row.targetPage!, row.targetSection)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 hover:text-amber-800 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <span>Buka</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      )
                    )}
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {row.activity}
                  </p>
                </div>
              );
            })}
          </div>
          {/* Desktop/tablet table view */}
          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3.5 px-5 w-16">No</th>
                  <th className="py-3.5 px-5 w-52">Tahap</th>
                  <th className="py-3.5 px-5 w-36">Pertemuan</th>
                  <th className="py-3.5 px-5">Aktivitas</th>
                  <th className="py-3.5 px-5 w-28 text-right">Akses</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {LEARNING_FLOW_STAGES.map((row) => {
                  const isLocked = row.meeting === '2' && !meeting2Unlocked;
                  return (
                    <tr key={row.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-4 px-5 font-mono text-xs tabular-nums text-slate-500">
                        {row.order}
                      </td>
                      <td className="py-4 px-5 font-semibold text-slate-900">
                        {row.stage}
                      </td>
                      <td className="py-4 px-5 font-mono text-xs tabular-nums text-slate-600">
                        Pertemuan {row.meeting}
                      </td>
                      <td className="py-4 px-5 text-slate-600 leading-relaxed">
                        {row.activity}
                      </td>
                      <td className="py-4 px-5 text-right">
                        {isLocked ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-400">
                            <Lock className="w-3.5 h-3.5" />
                            <span>Terkunci</span>
                          </span>
                        ) : (
                          row.targetPage && (
                            <button
                              type="button"
                              onClick={() => onNavigate(row.targetPage!, row.targetSection)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 hover:text-amber-800 whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <span>Buka</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          )
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Reflection Section */}
      <section
        id="refleksi"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 scroll-mt-24"
      >
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 pb-6 border-b border-slate-200">
            <div>
              <p className="text-xs font-medium text-slate-500">
                Penutup · Catatan Pribadi
              </p>
              <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-900 mt-1">
                Catatan refleksi detektif
              </h2>
              <p className="text-sm text-slate-600 mt-1.5 max-w-2xl">
                Tuliskan refleksi singkat setelah menyelesaikan pembelajaran untuk bahan diskusi bersama guru.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopyReflection}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[38px]"
              >
                {copiedReflection ? (
                  <Check className="w-3.5 h-3.5 text-emerald-700" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedReflection ? 'Tersalin' : 'Salin catatan'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  downloadTextFile('refleksi-sinau-prabha.txt', formatReflectionText());
                  onNotify('File refleksi berhasil diunduh.');
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[38px]"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Unduh catatan</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-6">
            <label className="block">
              <span className="text-sm font-medium text-slate-900">
                Konsep yang paling dipahami
              </span>
              <textarea
                rows={4}
                value={reflection.keyInsight}
                onChange={(e) =>
                  onUpdateReflection({ ...reflection, keyInsight: e.target.value })
                }
                className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-amber-600 outline-none resize-y"
              />
            </label>

            <label className="block">
              <span className="text-sm font-medium text-slate-900">
                Bagian yang masih menantang
              </span>
              <textarea
                rows={4}
                value={reflection.challenge}
                onChange={(e) =>
                  onUpdateReflection({ ...reflection, challenge: e.target.value })
                }
                className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-amber-600 outline-none resize-y"
              />
            </label>

            <label className="block">
              <span className="text-sm font-medium text-slate-900">
                Pertanyaan untuk diskusi kelas
              </span>
              <textarea
                rows={4}
                value={reflection.questionForTeacher}
                onChange={(e) =>
                  onUpdateReflection({
                    ...reflection,
                    questionForTeacher: e.target.value,
                  })
                }
                className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-amber-600 outline-none resize-y"
              />
            </label>
          </div>
          <p className="mt-4 text-xs text-slate-500">
            Catatan tersimpan otomatis di perangkat ini.
          </p>
        </div>
      </section>
    </div>
  );
}
