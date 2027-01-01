import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Calculator,
  CheckCircle2,
  Circle,
  LineChart,
  Lock,
  Maximize2,
  PieChart,
  Play,
  Scale,
  Table2,
  Target,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  INFOGRAPHIC_CARDS_P1,
  INFOGRAPHIC_CARDS_P2,
  LEGAL_RULES,
  VIDEO_CHAPTERS_P1,
  VIDEO_CHAPTERS_P2,
} from '../data/defaults';
import { InfographicCard, MeetingNumber, PageId } from '../types';
import { getSafeExternalUrl, parseYouTubeEmbedUrl } from '../utils/storage';

interface LearningRoomPageProps {
  activeMeeting: MeetingNumber;
  meeting2Unlocked: boolean;
  onSelectMeeting: (m: MeetingNumber) => void;
  onToggleMeeting2Unlock: (unlock: boolean) => void;
  videoUrl: string;
  completedChapters: string[];
  onToggleChapter: (chapterId: string) => void;
  learningDone: boolean;
  onToggleLearningDone: () => void;
  onNavigate: (page: PageId) => void;
}

const P1_SUMMARY_CARDS = [
  {
    id: 'table',
    title: '1. Tabel Frekuensi',
    description:
      'Mengelompokkan data mentah berulang agar jumlah tiap kategori langsung terlihat.',
    Icon: Table2,
  },
  {
    id: 'bar',
    title: '2. Diagram Batang',
    description:
      'Membandingkan beberapa kategori terpisah lewat tinggi batang.',
    Icon: BarChart3,
  },
  {
    id: 'line',
    title: '3. Diagram Garis',
    description:
      'Menunjukkan naik-turunnya data dari waktu ke waktu secara berurutan.',
    Icon: LineChart,
  },
  {
    id: 'pie',
    title: '4. Diagram Lingkaran',
    description: 'Rumus cepat: Persen = (f/n) × 100% · Sudut = (f/n) × 360°.',
    Icon: PieChart,
  },
];

const P2_SUMMARY_CARDS = [
  {
    id: 'mean',
    title: '1. Mean (Rata-rata)',
    description:
      'Jumlah seluruh nilai dibagi banyak data. Pada tabel frekuensi, kalikan nilai dengan frekuensinya dulu.',
    formula: 'x̄ = Σx / n  |  Tabel: x̄ = Σ(f · x) / Σf',
    Icon: Calculator,
  },
  {
    id: 'median',
    title: '2. Median (Nilai Tengah)',
    description:
      'Urutkan data dari terkecil ke terbesar. Ambil nilai tengah (atau rata-rata dua nilai tengah jika data genap).',
    Icon: TrendingUp,
  },
  {
    id: 'mode',
    title: '3. Modus',
    description:
      'Nilai yang paling sering muncul. Jika semua nilai muncul sama banyak, berarti tidak ada modus.',
    Icon: Target,
  },
  {
    id: 'outlier',
    title: '4. Nilai Ekstrem & Grafik Menyesatkan',
    description:
      'Nilai ekstrem mudah menarik mean. Cek selalu sumbu tegak grafik: jika tidak dimulai dari 0, selisih kecil bisa terlihat seolah naik drastis.',
    Icon: AlertTriangle,
  },
];

export function LearningRoomPage({
  activeMeeting,
  meeting2Unlocked,
  onSelectMeeting,
  videoUrl,
  completedChapters,
  onToggleChapter,
  learningDone,
  onToggleLearningDone,
  onNavigate,
}: LearningRoomPageProps) {
  const [contentTab, setContentTab] = useState<'summary' | 'cards'>('summary');
  const [activeInfographic, setActiveInfographic] =
    useState<InfographicCard | null>(null);

  const isP1 = activeMeeting === 1;
  const isP2Locked = activeMeeting === 2 && !meeting2Unlocked;
  const chapters = isP1 ? VIDEO_CHAPTERS_P1 : VIDEO_CHAPTERS_P2;
  const cards = isP1 ? INFOGRAPHIC_CARDS_P1 : INFOGRAPHIC_CARDS_P2;

  const embedUrl = parseYouTubeEmbedUrl(videoUrl);
  const directVideoUrl =
    !embedUrl && /\.(mp4|webm|ogg)(\?.*)?$/i.test(videoUrl.trim())
      ? getSafeExternalUrl(videoUrl)
      : null;

  return (
    <div className="animate-panel-in">
      {/* Zona 1: Dot-Grid Header & Meeting Selector */}
      <section className="bg-math-dots border-b border-[#C2D6EA]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-4">
          <div
            role="tablist"
            aria-label="Pilih Pertemuan"
            className="grid grid-cols-2 gap-2.5 max-w-lg"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeMeeting === 1}
              onClick={() => onSelectMeeting(1)}
              className={`text-left p-2.5 sm:p-3 rounded-xl bg-white transition-colors cursor-pointer ${
                activeMeeting === 1
                  ? 'border-2 border-[#1B5E9A]'
                  : 'border border-[#C2D6EA] hover:border-[#1B5E9A]/60'
              }`}
            >
              <span
                className={`block font-mono text-[11px] font-semibold ${
                  activeMeeting === 1 ? 'text-[#1B5E9A]' : 'text-[#455870]'
                }`}
              >
                PERTEMUAN 1
              </span>
              <span
                className={`block text-xs sm:text-sm font-semibold mt-0.5 ${
                  activeMeeting === 1 ? 'text-[#132338]' : 'text-[#455870]'
                }`}
              >
                Menyajikan Data
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeMeeting === 2}
              onClick={() => onSelectMeeting(2)}
              className={`text-left p-2.5 sm:p-3 rounded-xl bg-white transition-colors cursor-pointer ${
                activeMeeting === 2
                  ? 'border-2 border-[#1B5E9A]'
                  : 'border border-[#C2D6EA] hover:border-[#1B5E9A]/60'
              }`}
            >
              <span className="flex items-center justify-between gap-1">
                <span
                  className={`font-mono text-[11px] font-semibold ${
                    activeMeeting === 2 ? 'text-[#1B5E9A]' : 'text-[#455870]'
                  }`}
                >
                  PERTEMUAN 2
                </span>
                {!meeting2Unlocked && (
                  <Lock className="w-3.5 h-3.5 text-[#455870] shrink-0" />
                )}
              </span>
              <span
                className={`block text-xs sm:text-sm font-semibold mt-0.5 ${
                  activeMeeting === 2 ? 'text-[#132338]' : 'text-[#455870]'
                }`}
              >
                Menafsirkan Data
              </span>
            </button>
          </div>

          <div className="space-y-1.5">
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#132338]">
              Learning Room
            </h1>
            <p className="text-sm sm:text-base text-[#455870] leading-relaxed max-w-2xl">
              {isP1
                ? 'Tonton 1 video penjelasan utama Pertemuan 1 di bawah ini, lalu baca 4 kartu ringkasan cepatnya.'
                : 'Tonton 1 video penjelasan utama Pertemuan 2 di bawah ini, lalu baca ringkasan ukuran pemusatan dan aturan hukum digitalnya.'}
            </p>
          </div>
        </div>
      </section>

      {/* Locked State for Pertemuan 2 */}
      {isP2Locked ? (
        <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
          <div className="bg-white border border-[#C2D6EA] rounded-2xl p-6 sm:p-8 max-w-xl mx-auto space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="px-2.5 py-1 rounded-full bg-[#D4E7FA] text-[#132338] text-xs font-semibold">
                Status Pertemuan 2
              </span>
              <Lock className="w-5 h-5 text-[#1B5E9A] shrink-0" />
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#132338]">
              Menafsirkan Data (Terkunci)
            </h2>
            <p className="text-sm text-[#455870] leading-relaxed">
              Video materi Mean, Median, dan Modus untuk Pertemuan 2 masih terkunci. Selesaikan materi Pertemuan 1 terlebih dahulu.
            </p>
            <button
              type="button"
              onClick={() => onSelectMeeting(1)}
              className="w-full py-3 px-4 rounded-xl bg-[#1B5E9A] hover:bg-[#2A72B5] text-white text-sm font-semibold transition-colors cursor-pointer min-h-[44px]"
            >
              Kembali ke Pertemuan 1
            </button>
          </div>
        </section>
      ) : (
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 sm:space-y-8">
          {/* Zona 2: Single Main Video Card */}
          <section className="bg-white border border-[#C2D6EA] rounded-2xl p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg sm:text-2xl font-bold text-[#132338]">
                Video Materi Pertemuan {activeMeeting}
              </h2>
              <span className="px-2.5 py-1 rounded-full bg-[#D4E7FA] text-[#1B5E9A] font-mono text-xs font-semibold tabular-nums shrink-0">
                Topik {completedChapters.length}/{chapters.length}
              </span>
            </div>

            {embedUrl ? (
              <div className="aspect-video w-full rounded-xl overflow-hidden border border-[#C2D6EA] bg-[#132338]">
                <iframe
                  src={embedUrl}
                  title={`Video materi Pertemuan ${activeMeeting}`}
                  className="w-full h-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            ) : directVideoUrl ? (
              <div className="aspect-video w-full rounded-xl overflow-hidden border border-[#C2D6EA] bg-[#132338]">
                <video
                  src={directVideoUrl}
                  controls
                  className="w-full h-full object-contain bg-black"
                >
                  Peramban Anda tidak mendukung pemutaran video langsung.
                </video>
              </div>
            ) : (
              <div className="bg-[#D4E7FA] border border-[#C2D6EA] rounded-xl p-4 sm:p-6">
                <div className="bg-white border border-[#C2D6EA] rounded-lg p-5 sm:p-8 min-h-[176px] sm:min-h-[220px] flex flex-col items-center justify-center gap-3 text-center">
                  <div className="flex items-center gap-2.5">
                    <span className="w-11 h-11 rounded-full bg-[#1B5E9A] text-white inline-flex items-center justify-center">
                      <Play className="w-5 h-5 fill-current ml-0.5" />
                    </span>
                    <span className="w-11 h-11 rounded-full bg-[#D4E7FA] text-[#1B5E9A] inline-flex items-center justify-center">
                      <BarChart3 className="w-5 h-5" />
                    </span>
                  </div>
                  <div className="space-y-1 max-w-md">
                    <p className="text-base sm:text-lg font-bold text-[#132338]">
                      {isP1
                        ? 'Cara Mengubah Data Mentah Jadi Diagram'
                        : 'Memahami Mean, Median, Modus & Grafik Menyesatkan'}
                    </p>
                    <p className="text-xs sm:text-sm text-[#455870] leading-relaxed">
                      {isP1
                        ? 'Mencakup Tabel Frekuensi, Batang, Garis & Lingkaran'
                        : 'Mencakup data tunggal, tabel frekuensi, dan 3 aturan hukum digital'}
                    </p>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-[#DCEAF8] border border-[#C2D6EA] text-xs font-medium text-[#3A5673]">
                    Video materi Pertemuan {activeMeeting} akan ditampilkan di area ini
                  </span>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={onToggleLearningDone}
              className={`w-full py-3 px-4 rounded-xl border text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer min-h-[46px] ${
                learningDone
                  ? 'bg-[#D4E7FA] text-[#1B5E9A] border-[#1B5E9A]'
                  : 'bg-[#DCEAF8] text-[#132338] border-[#C2D6EA] hover:bg-[#D4E7FA]'
              }`}
            >
              <CheckCircle2
                className={`w-5 h-5 shrink-0 ${
                  learningDone ? 'text-[#1B5E9A]' : 'text-[#3A5673]'
                }`}
              />
              <span>
                {learningDone
                  ? `Video Pertemuan ${activeMeeting} Selesai!`
                  : 'Tandai Sudah Menonton Video'}
              </span>
            </button>
          </section>

          {/* Zona 3: Ringkasan & Kartu Rumus / Daftar Topik */}
          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <h2 className="font-display text-2xl font-bold text-[#132338] tracking-tight">
                {isP1
                  ? 'Ringkasan 4 Bentuk Data'
                  : 'Ringkasan Menafsirkan Data'}
              </h2>

              <div
                role="tablist"
                aria-label="Tampilan ringkasan"
                className="grid grid-cols-2 gap-1.5 bg-white p-1 rounded-xl border border-[#C2D6EA] sm:w-80"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={contentTab === 'summary'}
                  onClick={() => setContentTab('summary')}
                  className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer min-h-[38px] ${
                    contentTab === 'summary'
                      ? 'bg-[#1B5E9A] text-white'
                      : 'text-[#455870] hover:bg-[#DCEAF8]'
                  }`}
                >
                  Ringkasan Cepat
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={contentTab === 'cards'}
                  onClick={() => setContentTab('cards')}
                  className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer min-h-[38px] ${
                    contentTab === 'cards'
                      ? 'bg-[#1B5E9A] text-white'
                      : 'text-[#455870] hover:bg-[#DCEAF8]'
                  }`}
                >
                  Kartu Rumus &amp; Topik
                </button>
              </div>
            </div>

            {contentTab === 'summary' ? (
              <div className="space-y-4">
                {isP1 ? (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {P1_SUMMARY_CARDS.map(({ id, title, description, Icon }) => (
                        <article
                          key={id}
                          className="bg-white border border-[#C2D6EA] rounded-xl p-4 flex items-start gap-3.5"
                        >
                          <span className="w-10 h-10 rounded-lg bg-[#D4E7FA] text-[#1B5E9A] inline-flex items-center justify-center shrink-0">
                            <Icon className="w-5 h-5" />
                          </span>
                          <div className="space-y-1">
                            <h3 className="text-base font-bold text-[#132338]">
                              {title}
                            </h3>
                            <p className="text-xs sm:text-sm text-[#455870] leading-relaxed">
                              {description}
                            </p>
                          </div>
                        </article>
                      ))}
                    </div>

                    <div className="bg-[#DCEAF8] border border-[#C2D6EA] rounded-xl p-4 text-xs sm:text-sm text-[#455870] leading-relaxed">
                      <strong className="text-[#132338]">Catatan:</strong> Materi ukuran pemusatan (mean, median, modus) dipelajari pada{' '}
                      <strong className="text-[#132338]">Pertemuan 2</strong> setelah akses dibuka.
                    </div>
                  </>
                ) : (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {P2_SUMMARY_CARDS.map(
                        ({ id, title, description, formula, Icon }) => (
                          <article
                            key={id}
                            className="bg-white border border-[#C2D6EA] rounded-xl p-4 flex items-start gap-3.5"
                          >
                            <span className="w-10 h-10 rounded-lg bg-[#D4E7FA] text-[#1B5E9A] inline-flex items-center justify-center shrink-0">
                              <Icon className="w-5 h-5" />
                            </span>
                            <div className="space-y-1.5">
                              <h3 className="text-base font-bold text-[#132338]">
                                {title}
                              </h3>
                              <p className="text-xs sm:text-sm text-[#455870] leading-relaxed">
                                {description}
                              </p>
                              {formula && (
                                <p className="font-mono text-[11px] font-semibold text-[#132338] bg-[#DCEAF8] border border-[#C2D6EA] rounded-md px-2.5 py-1.5">
                                  {formula}
                                </p>
                              )}
                            </div>
                          </article>
                        )
                      )}
                    </div>

                    {/* Three Legal Rules card preserved for Pertemuan 2 */}
                    <div className="bg-white border border-[#C2D6EA] rounded-2xl overflow-hidden">
                      <div className="px-5 py-4 bg-[#1B5E9A] text-white flex items-center gap-2.5">
                        <Scale className="w-5 h-5 text-[#D4E7FA] shrink-0" />
                        <div>
                          <h3 className="font-display text-base font-bold">
                            Tiga Aturan Hukum &amp; Literasi Digital
                          </h3>
                          <p className="text-xs text-[#D4E7FA]">
                            Acuan pembahasan pada Kasus A, Kasus B, dan Kasus C.
                          </p>
                        </div>
                      </div>
                      <div className="divide-y divide-[#CFE2F5]">
                        {LEGAL_RULES.map((rule, idx) => (
                          <div key={idx} className="p-4 sm:p-5 space-y-1">
                            <p className="text-xs font-semibold text-[#1B5E9A]">
                              {rule.category}
                            </p>
                            <h4 className="font-display text-base font-bold text-[#132338]">
                              {rule.title}
                            </h4>
                            <p className="text-xs sm:text-sm text-[#455870] leading-relaxed">
                              {rule.summary}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div className="space-y-5">
                {/* Interactive Chapter Checklist */}
                <div className="bg-white border border-[#C2D6EA] rounded-2xl overflow-hidden">
                  <div className="px-5 py-4 bg-[#DCEAF8] border-b border-[#C2D6EA]">
                    <h3 className="font-display text-base sm:text-lg font-bold text-[#132338]">
                      Daftar topik video Pertemuan {activeMeeting}
                    </h3>
                    <p className="text-xs text-[#455870] mt-0.5">
                      Centang bagian yang sudah kamu pelajari.
                    </p>
                  </div>
                  <ul className="divide-y divide-[#CFE2F5]">
                    {chapters.map((ch) => {
                      const checked = completedChapters.includes(ch.id);
                      return (
                        <li key={ch.id}>
                          <button
                            type="button"
                            onClick={() => onToggleChapter(ch.id)}
                            className="w-full text-left px-5 py-3.5 flex items-start gap-3.5 hover:bg-[#EAF3FC] transition-colors cursor-pointer"
                          >
                            <span className="mt-0.5 shrink-0">
                              {checked ? (
                                <CheckCircle2 className="w-5 h-5 text-[#1B5E9A]" />
                              ) : (
                                <Circle className="w-5 h-5 text-[#B5D0EB]" />
                              )}
                            </span>
                            <span className="flex-1 min-w-0">
                              <span className="flex flex-wrap items-baseline justify-between gap-2">
                                <span
                                  className={`text-sm font-semibold ${
                                    checked ? 'text-[#1B5E9A]' : 'text-[#132338]'
                                  }`}
                                >
                                  {ch.index}. {ch.title}
                                </span>
                                <span className="text-xs font-mono tabular-nums text-[#455870] shrink-0">
                                  {checked ? 'Selesai' : ch.durationSlot}
                                </span>
                              </span>
                              <span className="block text-xs text-[#455870] mt-1 leading-relaxed">
                                {ch.description}
                              </span>
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                {/* Infographic Formula Cards Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {cards.map((item) => (
                    <article
                      key={item.id}
                      className="bg-white border border-[#C2D6EA] rounded-xl p-4 sm:p-5 flex flex-col gap-2.5"
                    >
                      <div>
                        <h3 className="font-display text-base font-bold text-[#132338]">
                          {item.title}
                        </h3>
                        <p className="text-xs text-[#455870] mt-0.5">
                          {item.subtitle}
                        </p>
                      </div>
                      <ul className="space-y-1 text-xs sm:text-sm text-[#455870] leading-relaxed flex-1">
                        {item.keyPoints.map((pt, i) => (
                          <li key={i}>&bull; {pt}</li>
                        ))}
                      </ul>
                      {item.formula && (
                        <div className="p-2.5 rounded-lg bg-[#DCEAF8] border border-[#C2D6EA] text-[#132338] font-mono text-xs font-semibold tabular-nums">
                          {item.formula}
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => setActiveInfographic(item)}
                        className="self-start inline-flex items-center gap-1.5 text-xs font-semibold text-[#1B5E9A] hover:text-[#2A72B5] cursor-pointer pt-1"
                      >
                        <Maximize2 className="w-3.5 h-3.5" />
                        <span>Perbesar kartu</span>
                      </button>
                    </article>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Full-width Primary CTA */}
          <button
            type="button"
            onClick={() => onNavigate('exploration')}
            className="w-full py-3.5 px-5 rounded-xl bg-[#1B5E9A] hover:bg-[#2A72B5] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer min-h-[48px]"
          >
            <span>Lanjut ke Data Exploration</span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </button>
        </div>
      )}

      {/* Enlarged Infographic Card Modal */}
      {activeInfographic && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={activeInfographic.title}
        >
          <div
            className="fixed inset-0 bg-[#132338]/60 backdrop-blur-[1px]"
            onClick={() => setActiveInfographic(null)}
            aria-hidden="true"
          />
          <div className="relative bg-white border border-[#C2D6EA] rounded-2xl max-w-xl w-full overflow-hidden animate-panel-in shadow-xl">
            <div className="px-6 py-4 bg-[#1B5E9A] text-white flex items-center justify-between gap-4">
              <div>
                <h3 className="font-display text-lg font-bold">
                  {activeInfographic.title}
                </h3>
                <p className="text-xs text-[#D4E7FA] mt-0.5">
                  {activeInfographic.subtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveInfographic(null)}
                className="w-9 h-9 rounded-lg border border-white/25 flex items-center justify-center text-white hover:bg-[#2A72B5] cursor-pointer"
                aria-label="Tutup kartu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <ul className="space-y-2.5 text-sm text-[#455870] leading-relaxed">
                {activeInfographic.keyPoints.map((pt, i) => (
                  <li
                    key={i}
                    className="pb-2.5 border-b border-[#CFE2F5] last:border-b-0 last:pb-0"
                  >
                    {pt}
                  </li>
                ))}
              </ul>
              {activeInfographic.formula && (
                <div className="p-4 rounded-xl bg-[#DCEAF8] border border-[#C2D6EA] text-[#132338] font-mono text-sm font-semibold tabular-nums text-center">
                  {activeInfographic.formula}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
