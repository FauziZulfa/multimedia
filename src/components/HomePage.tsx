import { useState } from 'react';
import {
  BarChart3,
  Calculator,
  ChevronRight,
  ClipboardCheck,
  Lock,
  PlayCircle,
  Search,
} from 'lucide-react';
import {
  ASSET_PATHS,
  DIGITAL_LITERACY_NOTES,
  LEARNING_OBJECTIVES,
} from '../data/defaults';
import { MeetingNumber, PageId, ReflectionState } from '../types';
import { SafeImage } from './SafeImage';

const P1_HERO_IMAGE_URL =
  'https://lh3.googleusercontent.com/aida/ALJJyrCoSOfBEgKZdSyktY7B1Beiyr04vAsc_7u0q2H5E54TiB6RFQfkcBY1BNNRl7GiLEo1sngKEC_tdMrgbLbB4dopKBv95iw3Fcodar8N0Y-2LRd0xpeniSpgbSv0MLPIo8qgzsQMlL96enxTndVK_RxktHzPGqH0PjU3EYkIMTbCsOUpImBDznRfQCUv8sSvqmAj3ALI-jv_X-ck2iS_vuQ-U5jwcF9fT797L3lXB8nAf2r06nyc21vqArW_ya23rskO';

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
  onNavigate,
}: HomePageProps) {
  const [targetTab, setTargetTab] = useState<'goals' | 'digital'>('goals');
  const [viewingLockedP2, setViewingLockedP2] = useState(false);

  const selectedTab: MeetingNumber =
    !meeting2Unlocked && viewingLockedP2 ? 2 : activeMeeting;
  const isLockedP2View = !meeting2Unlocked && viewingLockedP2;
  const isP1 = selectedTab === 1;
  const objectives = LEARNING_OBJECTIVES[activeMeeting];

  const heroImageSrc = isP1 ? P1_HERO_IMAGE_URL : ASSET_PATHS.hero;
  const heroImageAlt = isP1
    ? 'Dua siswa SMP bekerja sama sebagai detektif data dengan tablet dan grafik'
    : 'Siswa SMP belajar statistika dengan tablet dan kaca pembesar';

  const handleMeetingTabClick = (meeting: MeetingNumber) => {
    if (meeting === 1) {
      setViewingLockedP2(false);
      onSelectMeeting(1);
      return;
    }
    if (!meeting2Unlocked) {
      setViewingLockedP2(true);
      return;
    }
    setViewingLockedP2(false);
    onSelectMeeting(2);
  };

  return (
    <div className="animate-panel-in">
      {/* Zona 1: Dot-Grid Hero & Meeting Selector */}
      <section className="bg-math-dots border-b border-[#C2D6EA]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-7 sm:py-9 lg:py-11 space-y-5 sm:space-y-6">
          {/* Very top: Meeting 1 / Meeting 2 selector */}
          <div
            role="tablist"
            aria-label="Pilih Pertemuan"
            className="grid grid-cols-2 gap-2.5 max-w-lg"
          >
            <button
              type="button"
              role="tab"
              aria-selected={selectedTab === 1}
              onClick={() => handleMeetingTabClick(1)}
              className={`text-left p-2.5 sm:p-3 rounded-xl bg-white transition-colors cursor-pointer ${
                selectedTab === 1
                  ? 'border-2 border-[#1B5E9A]'
                  : 'border border-[#C2D6EA] hover:border-[#1B5E9A]/60'
              }`}
            >
              <span
                className={`block font-mono text-[11px] font-semibold ${
                  selectedTab === 1 ? 'text-[#1B5E9A]' : 'text-[#455870]'
                }`}
              >
                PERTEMUAN 1
              </span>
              <span
                className={`block text-xs sm:text-sm font-semibold mt-0.5 ${
                  selectedTab === 1 ? 'text-[#132338]' : 'text-[#455870]'
                }`}
              >
                Menyajikan Data
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={selectedTab === 2}
              onClick={() => handleMeetingTabClick(2)}
              className={`text-left p-2.5 sm:p-3 rounded-xl bg-white transition-colors cursor-pointer ${
                selectedTab === 2
                  ? 'border-2 border-[#1B5E9A]'
                  : 'border border-[#C2D6EA] hover:border-[#1B5E9A]/60'
              }`}
            >
              <span className="flex items-center justify-between gap-1">
                <span
                  className={`font-mono text-[11px] font-semibold ${
                    selectedTab === 2 ? 'text-[#1B5E9A]' : 'text-[#455870]'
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
                  selectedTab === 2 ? 'text-[#132338]' : 'text-[#455870]'
                }`}
              >
                Menafsirkan Data
              </span>
            </button>
          </div>

          {!isLockedP2View && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center">
              {/* Left Copy */}
              <div className="lg:col-span-6 space-y-4 sm:space-y-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white text-[#1B5E9A] border border-[#C2D6EA] text-xs font-semibold">
                    <Calculator className="w-3.5 h-3.5 shrink-0" />
                    <span>Matematika VIII SMP · Pertemuan {selectedTab}</span>
                  </span>
                  <div className="flex items-center gap-1.5" aria-hidden="true">
                    <span className="w-7 h-7 rounded-full bg-[#D4E7FA] text-[#1B5E9A] font-mono text-xs font-semibold inline-flex items-center justify-center">
                      %
                    </span>
                    <span className="w-7 h-7 rounded-full bg-[#D4E7FA] text-[#1B5E9A] font-mono text-xs font-semibold inline-flex items-center justify-center">
                      &sum;
                    </span>
                  </div>
                </div>

                <h1 className="font-display text-3xl sm:text-4xl lg:text-[44px] font-bold tracking-tight text-[#132338] leading-[1.12] text-balance">
                  Pecahkan misteri angka bersama SINAU PRABHA
                </h1>

                <p className="text-sm sm:text-base text-[#455870] leading-relaxed max-w-xl">
                  Fokus hari ini:{' '}
                  <strong className="text-[#132338]">
                    {isP1 ? 'Menyajikan Data' : 'Menafsirkan Data'}
                  </strong>{' '}
                  (80 menit). Ikuti langkah belajar di bawah ini!
                </p>
              </div>

              {/* Right Illustration Card + Non-clickable 4-Step Map */}
              <div className="lg:col-span-6">
                <div className="bg-white border border-[#C2D6EA] rounded-2xl p-3.5 sm:p-4 space-y-3.5">
                  <div className="relative rounded-xl overflow-hidden border border-[#C2D6EA] bg-[#D4E7FA]">
                    <SafeImage
                      key={heroImageSrc}
                      src={heroImageSrc}
                      alt={heroImageAlt}
                      fallbackLabel="Markas Detektif Data SINAU PRABHA"
                      className="w-full h-48 sm:h-60 lg:h-64 object-cover object-center"
                    />
                    <span className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-full bg-white border border-[#C2D6EA] text-[11px] font-semibold text-[#1B5E9A]">
                      Detektif Data
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#132338]">
                      Peta Langkah Hari Ini
                    </span>
                    <span className="font-mono text-xs font-semibold text-[#1B5E9A] tabular-nums">
                      80 Menit
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="p-2.5 rounded-lg bg-[#DCEAF8] border border-[#C2D6EA] flex items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-[#1B5E9A] text-white font-mono text-xs font-semibold inline-flex items-center justify-center shrink-0">
                        1
                      </span>
                      <span className="text-xs font-semibold text-[#132338]">
                        Tonton Video
                      </span>
                    </div>

                    <div className="p-2.5 rounded-lg bg-[#DCEAF8] border border-[#C2D6EA] flex items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-[#1B5E9A] text-white font-mono text-xs font-semibold inline-flex items-center justify-center shrink-0">
                        2
                      </span>
                      <span className="text-xs font-semibold text-[#132338]">
                        Coba Diagram
                      </span>
                    </div>

                    <div className="p-2.5 rounded-lg bg-[#DCEAF8] border border-[#C2D6EA] flex items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-[#1B5E9A] text-white font-mono text-xs font-semibold inline-flex items-center justify-center shrink-0">
                        3
                      </span>
                      <span className="text-xs font-semibold text-[#132338]">
                        {isP1 ? '3 Misi Detektif' : '3 Kasus P2'}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-lg bg-[#DCEAF8] border border-[#C2D6EA] flex items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-[#1B5E9A] text-white font-mono text-xs font-semibold inline-flex items-center justify-center shrink-0">
                        4
                      </span>
                      <span className="text-xs font-semibold text-[#132338]">
                        Kuis
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {isLockedP2View ? (
        /* Panel Pertemuan 2 (Terkunci) */
        <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
          <article className="bg-white border border-[#C2D6EA] rounded-2xl p-6 sm:p-8 max-w-xl mx-auto space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="px-2.5 py-1 rounded-full bg-[#D4E7FA] text-[#1B5E9A] text-xs font-semibold">
                Status Pertemuan 2
              </span>
              <Lock className="w-5 h-5 text-[#1B5E9A] shrink-0" />
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#132338]">
              Menafsirkan Data (Terkunci)
            </h2>
            <p className="text-sm text-[#455870] leading-relaxed">
              Materi Pertemuan 2 (Mean, Median, Modus, dan Kuis Resmi Wayground) masih terkunci oleh guru. Selesaikan Pertemuan 1 terlebih dahulu.
            </p>
            <button
              type="button"
              onClick={() => handleMeetingTabClick(1)}
              className="w-full py-3 px-4 rounded-xl bg-[#1B5E9A] hover:bg-[#2A72B5] text-white text-sm font-semibold transition-colors cursor-pointer min-h-[44px]"
            >
              Kembali ke Pertemuan 1
            </button>
          </article>
        </section>
      ) : (
        <>
          {/* Zona 2: Pilih Ruang Belajarmu (Semua Kartu Satu Warna Seragam) */}
          <section className="border-b border-[#C2D6EA]">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#132338] tracking-tight">
                  Ruang Belajarmu
                </h2>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white text-[#455870] border border-[#C2D6EA] text-xs font-semibold shrink-0">
                  {!meeting2Unlocked && <Lock className="w-3 h-3 shrink-0" />}
                  <span>{meeting2Unlocked ? 'P2 Terbuka' : 'P2 Terkunci'}</span>
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {/* Card 1: Learning Room */}
                <button
                  type="button"
                  onClick={() => onNavigate('learning')}
                  className="w-full text-left bg-white border border-[#C2D6EA] hover:border-[#1B5E9A] rounded-xl p-4 flex items-center gap-3.5 transition-colors cursor-pointer"
                >
                  <span className="w-11 h-11 rounded-lg bg-[#D4E7FA] text-[#1B5E9A] inline-flex items-center justify-center shrink-0">
                    <PlayCircle className="w-5 h-5" />
                  </span>
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-base font-bold text-[#132338]">
                        Learning Room
                      </h3>
                      <span className="font-mono text-xs font-semibold text-[#1B5E9A] shrink-0">
                        1 Video
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-[#455870] leading-relaxed">
                      {isP1
                        ? 'Tonton 1 video inti & baca ringkasan 4 penyajian data.'
                        : 'Tonton video mean, median, modus & baca aturan hukum digital.'}
                    </p>
                  </div>
                  <ChevronRight className="w-5 h-5 text-[#1B5E9A] shrink-0" />
                </button>

                {/* Card 2: Data Exploration */}
                <button
                  type="button"
                  onClick={() => onNavigate('exploration')}
                  className="w-full text-left bg-white border border-[#C2D6EA] hover:border-[#1B5E9A] rounded-xl p-4 flex items-center gap-3.5 transition-colors cursor-pointer"
                >
                  <span className="w-11 h-11 rounded-lg bg-[#D4E7FA] text-[#1B5E9A] inline-flex items-center justify-center shrink-0">
                    <BarChart3 className="w-5 h-5" />
                  </span>
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-base font-bold text-[#132338]">
                        Data Exploration
                      </h3>
                      <span className="font-mono text-xs font-semibold text-[#1B5E9A] shrink-0">
                        Interaktif
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-[#455870] leading-relaxed">
                      {isP1
                        ? 'Uji coba tabel frekuensi, batang, garis, dan lingkaran.'
                        : 'Coba simulasi sumbu grafik & pergeseran mean, median, modus.'}
                    </p>
                  </div>
                  <ChevronRight className="w-5 h-5 text-[#1B5E9A] shrink-0" />
                </button>

                {/* Card 3: Detective Mission */}
                <button
                  type="button"
                  onClick={() => onNavigate('mission')}
                  className="w-full text-left bg-white border border-[#C2D6EA] hover:border-[#1B5E9A] rounded-xl p-4 flex items-center gap-3.5 transition-colors cursor-pointer"
                >
                  <span className="w-11 h-11 rounded-lg bg-[#D4E7FA] text-[#1B5E9A] inline-flex items-center justify-center shrink-0">
                    <Search className="w-5 h-5" />
                  </span>
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-base font-bold text-[#132338]">
                        Detective Mission
                      </h3>
                      <span className="font-mono text-xs font-semibold text-[#1B5E9A] shrink-0">
                        {isP1 ? '3 Misi' : '3 Kasus'}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-[#455870] leading-relaxed">
                      {isP1
                        ? 'Selesaikan Misi 1 (E-commerce), Misi 2 (IoT), dan Misi 3 (AI).'
                        : 'Pecahkan Kasus A, Kasus B, dan Kasus C pada Pertemuan 2.'}
                    </p>
                  </div>
                  <ChevronRight className="w-5 h-5 text-[#1B5E9A] shrink-0" />
                </button>

                {/* Card 4: Quiz Room (Wayground) */}
                <button
                  type="button"
                  onClick={() => onNavigate('quiz')}
                  className="w-full text-left bg-white border border-[#C2D6EA] hover:border-[#1B5E9A] rounded-xl p-4 flex items-center gap-3.5 transition-colors cursor-pointer"
                >
                  <span className="w-11 h-11 rounded-lg bg-[#D4E7FA] text-[#1B5E9A] inline-flex items-center justify-center shrink-0">
                    <ClipboardCheck className="w-5 h-5" />
                  </span>
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-base font-bold text-[#132338]">
                        Quiz Room (Wayground)
                      </h3>
                      <span className="font-mono text-xs font-semibold text-[#1B5E9A] shrink-0">
                        {meeting2Unlocked ? 'Evaluasi' : 'Pemanasan'}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-[#455870] leading-relaxed">
                      {meeting2Unlocked
                        ? 'Evaluasi akhir Pertemuan 2 sudah siap dikerjakan di Wayground.'
                        : 'Kuis resmi terkunci untuk P2, coba 6 soal pemanasan & refleksi dulu!'}
                    </p>
                  </div>
                  <ChevronRight className="w-5 h-5 text-[#1B5E9A] shrink-0" />
                </button>
              </div>
            </div>
          </section>

          {/* Zona 3: Target Belajar (Compact Tabs) */}
          <section
            id="petunjuk"
            className="bg-[#DCEAF8] border-b border-[#C2D6EA] scroll-mt-24"
          >
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-5">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#132338] tracking-tight">
                  Target Belajar P{selectedTab}
                </h2>
                <p className="text-xs sm:text-sm text-[#455870] mt-1">
                  {isP1
                    ? 'Pertemuan 1: Menyajikan Data (80 menit)'
                    : 'Pertemuan 2: Menafsirkan Data (80 menit)'}
                </p>
              </div>

              {/* Segmented 2-col Tab Bar */}
              <div
                role="tablist"
                aria-label="Jenis target belajar"
                className="grid grid-cols-2 gap-1.5 bg-white p-1 rounded-xl border border-[#C2D6EA] max-w-xl"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={targetTab === 'goals'}
                  onClick={() => setTargetTab('goals')}
                  className={`px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer min-h-[40px] ${
                    targetTab === 'goals'
                      ? 'bg-[#1B5E9A] text-white'
                      : 'text-[#455870] hover:bg-[#DCEAF8]'
                  }`}
                >
                  Matematika ({objectives.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={targetTab === 'digital'}
                  onClick={() => setTargetTab('digital')}
                  className={`px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer min-h-[40px] ${
                    targetTab === 'digital'
                      ? 'bg-[#1B5E9A] text-white'
                      : 'text-[#455870] hover:bg-[#DCEAF8]'
                  }`}
                >
                  Literasi Digital ({DIGITAL_LITERACY_NOTES.length})
                </button>
              </div>

              {targetTab === 'goals' ? (
                <div className="bg-white border border-[#C2D6EA] rounded-xl divide-y divide-[#CFE2F5]">
                  {objectives.map((item) => (
                    <div
                      key={item.no}
                      className="p-3.5 sm:px-5 sm:py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-sm"
                    >
                      <span className="text-[#132338] leading-relaxed">
                        <span className="font-mono font-semibold text-[#1B5E9A] mr-1.5">
                          {item.no}.
                        </span>
                        {item.objective}
                      </span>
                      <span className="self-start sm:self-center px-2.5 py-0.5 rounded-full text-xs font-semibold shrink-0 bg-[#D4E7FA] text-[#1B5E9A]">
                        {item.achievedVia}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                  {DIGITAL_LITERACY_NOTES.map((note, idx) => (
                    <div
                      key={idx}
                      className="bg-white border border-[#C2D6EA] rounded-xl p-4 sm:p-5 space-y-1.5"
                    >
                      <h3 className="text-sm sm:text-base font-bold text-[#1B5E9A]">
                        {note.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-[#455870] leading-relaxed">
                        {note.detail}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
