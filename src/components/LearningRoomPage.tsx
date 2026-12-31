import { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Circle,
  Link2,
  Maximize2,
  PlayCircle,
  Scale,
  X,
} from 'lucide-react';
import {
  ASSET_PATHS,
  INFOGRAPHIC_CARDS_P1,
  INFOGRAPHIC_CARDS_P2,
  LEGAL_RULES,
  VIDEO_CHAPTERS_P1,
  VIDEO_CHAPTERS_P2,
} from '../data/defaults';
import { InfographicCard, MeetingNumber, PageId } from '../types';
import { getSafeExternalUrl, parseYouTubeEmbedUrl } from '../utils/storage';
import { SafeImage } from './SafeImage';
import { MeetingSwitcher } from './MeetingGate';

interface LearningRoomPageProps {
  activeMeeting: MeetingNumber;
  meeting2Unlocked: boolean;
  onSelectMeeting: (m: MeetingNumber) => void;
  onToggleMeeting2Unlock: (unlock: boolean) => void;
  videoUrl: string;
  onUpdateVideoUrl: (url: string) => void;
  completedChapters: string[];
  onToggleChapter: (chapterId: string) => void;
  learningDone: boolean;
  onToggleLearningDone: () => void;
  onNavigate: (page: PageId) => void;
  onNotify: (msg: string) => void;
}

export function LearningRoomPage({
  activeMeeting,
  meeting2Unlocked,
  onSelectMeeting,
  onToggleMeeting2Unlock,
  videoUrl,
  onUpdateVideoUrl,
  completedChapters,
  onToggleChapter,
  learningDone,
  onToggleLearningDone,
  onNavigate,
  onNotify,
}: LearningRoomPageProps) {
  const [deckTab, setDeckTab] = useState<'summary' | 'infographic'>('summary');
  const [showUrlEditor, setShowUrlEditor] = useState(false);
  const [draftUrl, setDraftUrl] = useState(videoUrl);
  const [urlError, setUrlError] = useState('');
  const [activeInfographic, setActiveInfographic] = useState<InfographicCard | null>(null);

  const isP1 = activeMeeting === 1;
  const chapters = isP1 ? VIDEO_CHAPTERS_P1 : VIDEO_CHAPTERS_P2;
  const cards = isP1 ? INFOGRAPHIC_CARDS_P1 : INFOGRAPHIC_CARDS_P2;

  const embedUrl = parseYouTubeEmbedUrl(videoUrl);
  const directVideoUrl =
    !embedUrl && /\.(mp4|webm|ogg)(\?.*)?$/i.test(videoUrl.trim())
      ? getSafeExternalUrl(videoUrl)
      : null;

  const handleSaveVideoUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draftUrl.trim();
    if (!cleaned) {
      onUpdateVideoUrl('');
      setUrlError('');
      setShowUrlEditor(false);
      onNotify('Slot video dikembalikan ke tampilan pratinjau.');
      return;
    }
    const yt = parseYouTubeEmbedUrl(cleaned);
    const mp4 = /\.(mp4|webm|ogg)(\?.*)?$/i.test(cleaned) && getSafeExternalUrl(cleaned);
    if (!yt && !mp4) {
      setUrlError('Masukkan tautan YouTube (youtube.com / youtu.be) atau tautan file .mp4 yang valid.');
      return;
    }
    onUpdateVideoUrl(cleaned);
    setUrlError('');
    setShowUrlEditor(false);
    onNotify(`Tautan video Pertemuan ${activeMeeting} berhasil dipasang.`);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 space-y-8 animate-panel-in">
      {/* Page header */}
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <p className="text-xs font-medium text-amber-700">
            Pertemuan {activeMeeting} · {isP1 ? 'Menyajikan Data' : 'Menafsirkan Data'}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 mt-1">
            Learning Room
          </h1>
          <p className="text-sm sm:text-base text-slate-600 mt-2 max-w-2xl">
            {isP1
              ? 'Pelajari cara menyusun tabel frekuensi dari data mentah serta menyajikan data ke diagram batang, garis, dan lingkaran.'
              : 'Pelajari cara menentukan mean, median, dan modus (data tunggal & tabel frekuensi), mengenali grafik menyesatkan, serta tiga aturan hukum digital.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setDraftUrl(videoUrl);
            setUrlError('');
            setShowUrlEditor((prev) => !prev);
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-slate-800 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors self-start whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
        >
          <Link2 className="w-4 h-4 text-amber-700" />
          <span>{showUrlEditor ? 'Tutup pengaturan video' : `Isi tautan video P${activeMeeting}`}</span>
        </button>
      </div>

      {/* Meeting switcher with P2 lock */}
      <MeetingSwitcher
        activeMeeting={activeMeeting}
        meeting2Unlocked={meeting2Unlocked}
        onSelectMeeting={onSelectMeeting}
        onToggleUnlock={onToggleMeeting2Unlock}
      />

      {/* Inline teacher video URL configuration */}
      {showUrlEditor && (
        <form
          onSubmit={handleSaveVideoUrl}
          className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-3 animate-panel-in"
        >
          <div>
            <label
              htmlFor="video-url-input"
              className="text-sm font-semibold text-slate-900"
            >
              Sematkan tautan video animasi Pertemuan {activeMeeting}
            </label>
            <p className="text-xs text-slate-500 mt-0.5">
              Tempelkan link YouTube atau file video (.mp4). Kosongkan untuk kembali ke pratinjau default.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              id="video-url-input"
              type="text"
              value={draftUrl}
              onChange={(e) => {
                setDraftUrl(e.target.value);
                if (urlError) setUrlError('');
              }}
              placeholder="https://www.youtube.com/watch?v=... atau https://.../video.mp4"
              className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-amber-600 outline-none"
            />
            <button
              type="submit"
              className="px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[42px]"
            >
              Simpan video
            </button>
          </div>
          {urlError && <p className="text-xs font-medium text-red-700">{urlError}</p>}
        </form>
      )}

      {/* Two-zone layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="relative aspect-video w-full bg-slate-900">
              {embedUrl ? (
                <iframe
                  src={embedUrl}
                  title={`Video animasi Pertemuan ${activeMeeting}`}
                  className="w-full h-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              ) : directVideoUrl ? (
                <video src={directVideoUrl} controls className="w-full h-full object-contain bg-black">
                  Peramban Anda tidak mendukung pemutaran video langsung.
                </video>
              ) : (
                <>
                  <SafeImage
                    src={ASSET_PATHS.videoCover}
                    alt={`Sampul slot video Pertemuan ${activeMeeting}`}
                    fallbackLabel={`Slot Video Pertemuan ${activeMeeting}`}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-900/45 to-transparent flex flex-col justify-end p-6 sm:p-8 text-white">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-xs font-medium text-amber-300">
                          Slot embed video · Pertemuan {activeMeeting}
                        </p>
                        <h2 className="font-display text-xl sm:text-2xl font-semibold mt-1">
                          {isP1
                            ? 'Video Animasi: Menyajikan Data'
                            : 'Video Animasi: Menafsirkan Data'}
                        </h2>
                        <p className="text-sm text-slate-200 mt-1.5 max-w-lg">
                          Klik tombol &ldquo;Isi tautan video&rdquo; atau ikon putar untuk memasang link YouTube / MP4 materi Pertemuan {activeMeeting}.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setDraftUrl(videoUrl);
                          setShowUrlEditor(true);
                        }}
                        className="shrink-0 inline-flex items-center justify-center w-12 h-12 rounded-full bg-amber-400 text-slate-950 hover:bg-amber-300 transition-colors cursor-pointer"
                        aria-label="Pasang tautan video"
                      >
                        <PlayCircle className="w-6 h-6" />
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-t border-slate-200 text-xs text-slate-500">
              <span>
                {embedUrl || directVideoUrl
                  ? 'Video aktif dari tautan tersimpan'
                  : 'Slot siap diisi link video YouTube atau MP4'}
              </span>
              <span className="font-mono tabular-nums text-slate-700 font-medium">
                Topik selesai: {completedChapters.length}/{chapters.length}
              </span>
            </div>
          </div>

          {/* Interactive chapter checklist */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="font-display text-lg font-semibold text-slate-900">
                Daftar topik video Pertemuan {activeMeeting}
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Centang bagian yang sudah kamu pelajari.
              </p>
            </div>
            <ul className="divide-y divide-slate-200">
              {chapters.map((ch) => {
                const checked = completedChapters.includes(ch.id);
                return (
                  <li key={ch.id}>
                    <button
                      type="button"
                      onClick={() => onToggleChapter(ch.id)}
                      className="w-full text-left px-6 py-4 flex items-start gap-4 hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <span className="mt-0.5 shrink-0">
                        {checked ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                        ) : (
                          <Circle className="w-5 h-5 text-slate-300" />
                        )}
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className="flex flex-wrap items-baseline justify-between gap-2">
                          <span
                            className={`text-sm font-semibold ${
                              checked ? 'text-emerald-800' : 'text-slate-900'
                            }`}
                          >
                            {ch.index}. {ch.title}
                          </span>
                          <span className="text-xs font-mono tabular-nums text-slate-500 shrink-0">
                            {checked ? 'Selesai' : ch.durationSlot}
                          </span>
                        </span>
                        <span className="block text-xs text-slate-600 mt-1 leading-relaxed">
                          {ch.description}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* 3 Aturan Hukum (ONLY in Pertemuan 2!) */}
          {!isP1 && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-6 py-4 bg-slate-900 text-white flex items-center gap-2.5">
                <Scale className="w-4 h-4 text-amber-400 shrink-0" />
                <div>
                  <h2 className="font-display text-base font-semibold">
                    Tiga Aturan Hukum &amp; Literasi Digital
                  </h2>
                  <p className="text-xs text-slate-300">
                    Acuan pembahasan pada Kasus A, Kasus B, dan Kasus C.
                  </p>
                </div>
              </div>
              <div className="divide-y divide-slate-200">
                {LEGAL_RULES.map((rule, idx) => (
                  <div key={idx} className="p-5">
                    <p className="text-xs font-medium text-amber-700">{rule.category}</p>
                    <h3 className="font-display text-base font-semibold text-slate-900 mt-0.5">
                      {rule.title}
                    </h3>
                    <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                      {rule.summary}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Zone: Structured Summary strictly scoped to active meeting */}
        <aside className="lg:col-span-5">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-2 bg-slate-100 border-b border-slate-200">
              <div role="tablist" aria-label="Ringkasan materi" className="grid grid-cols-2 gap-1">
                <button
                  type="button"
                  role="tab"
                  aria-selected={deckTab === 'summary'}
                  onClick={() => setDeckTab('summary')}
                  className={`py-2 px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[38px] ${
                    deckTab === 'summary'
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-700 hover:text-slate-900'
                  }`}
                >
                  Ringkasan Materi
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={deckTab === 'infographic'}
                  onClick={() => setDeckTab('infographic')}
                  className={`py-2 px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[38px] ${
                    deckTab === 'infographic'
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-700 hover:text-slate-900'
                  }`}
                >
                  Kartu Rumus
                </button>
              </div>
            </div>

            {deckTab === 'summary' ? (
              isP1 ? (
                <div className="p-6 divide-y divide-slate-200 text-sm">
                  <div className="pb-5 space-y-2.5">
                    <p className="font-mono text-xs tabular-nums text-amber-700 font-semibold">
                      Pertemuan 1 · Menyajikan Data
                    </p>
                    <h3 className="font-display text-lg font-semibold text-slate-900">
                      Tabel Frekuensi &amp; 3 Jenis Diagram
                    </h3>
                    <ul className="space-y-2.5 text-slate-700 leading-relaxed">
                      <li>
                        <strong className="text-slate-900">Tabel Frekuensi:</strong> mengelompokkan data mentah (boleh dengan turus) supaya mudah dihitung dan dicek totalnya.
                      </li>
                      <li>
                        <strong className="text-slate-900">Diagram Batang:</strong> membandingkan data kategori seperti jumlah pesanan per menu jajanan.
                      </li>
                      <li>
                        <strong className="text-slate-900">Diagram Garis:</strong> menampilkan data yang berubah menurut waktu seperti suhu lemari pendingin tiap 2 jam.
                      </li>
                      <li>
                        <strong className="text-slate-900">Diagram Lingkaran:</strong> memperlihatkan bagian dari keseluruhan (total 100% atau 360&deg;) seperti jenis pesan chatbot.
                      </li>
                    </ul>
                  </div>

                  <div className="pt-5 space-y-2.5">
                    <h3 className="font-display text-base font-semibold text-slate-900">
                      Rumus Persentase &amp; Sudut Juring
                    </h3>
                    <div className="p-3.5 rounded-lg bg-slate-900 text-amber-300 font-mono text-xs tabular-nums leading-relaxed">
                      Persentase = (f / n) &times; 100%
                      <br />
                      Sudut Juring = (f / n) &times; 360&deg;
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Catatan: materi ukuran pemusatan (mean, median, modus) akan dipelajari pada <strong>Pertemuan 2</strong> setelah guru membuka aksesnya.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="p-6 divide-y divide-slate-200 text-sm">
                  <div className="pb-5 space-y-3">
                    <p className="font-mono text-xs tabular-nums text-amber-700 font-semibold">
                      Pertemuan 2 · Menafsirkan Data
                    </p>
                    <h3 className="font-display text-lg font-semibold text-slate-900">
                      Mean, Median, dan Modus
                    </h3>
                    <div>
                      <p className="font-semibold text-slate-900">1. Mean (Rata-rata)</p>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Jumlah seluruh nilai dibagi banyak data. Pada tabel frekuensi, kalikan nilai dengan frekuensinya dulu.
                      </p>
                      <p className="font-mono text-xs text-slate-800 bg-slate-50 border border-slate-200 rounded-md px-3 py-2 mt-1.5">
                        x&#772; = &Sigma;x / n &nbsp;|&nbsp; Tabel: x&#772; = &Sigma;(f &middot; x) / &Sigma;f
                      </p>
                    </div>
                    <div>
                      <p className="font-semibold text-slate-900">2. Median (Nilai Tengah)</p>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Urutkan data dari terkecil ke terbesar. Ambil nilai tengah (atau rata-rata dua nilai tengah jika banyak data genap).
                      </p>
                    </div>
                    <div>
                      <p className="font-semibold text-slate-900">3. Modus</p>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Nilai yang paling sering muncul. Jika semua data muncul sama banyak, tidak ada modus.
                      </p>
                    </div>
                  </div>

                  <div className="pt-5 space-y-2">
                    <h3 className="font-display text-base font-semibold text-slate-900">
                      Nilai Ekstrem &amp; Grafik Menyesatkan
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Ketika ada nilai yang jauh lebih besar atau kecil dari data lainnya, mean mudah tertarik. Bandingkan dengan median dan modus untuk menentukan ukuran yang paling mewakili.
                    </p>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Selalu cek sumbu tegak grafik: jika tidak dimulai dari <strong>0</strong>, selisih kecil bisa terlihat seolah naik drastis!
                    </p>
                  </div>
                </div>
              )
            ) : (
              <div className="p-5 divide-y divide-slate-200">
                {cards.map((item) => (
                  <div key={item.id} className="py-4 first:pt-1 last:pb-1">
                    <h3 className="font-display text-sm font-semibold text-slate-900">
                      {item.title}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">{item.subtitle}</p>
                    <ul className="mt-2.5 space-y-1 text-xs text-slate-700 leading-relaxed">
                      {item.keyPoints.map((pt, i) => (
                        <li key={i}>&bull; {pt}</li>
                      ))}
                    </ul>
                    {item.formula && (
                      <div className="mt-2.5 p-2.5 rounded-md bg-slate-900 text-amber-300 font-mono text-[11px] tabular-nums">
                        {item.formula}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => setActiveInfographic(item)}
                      className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 hover:text-amber-800 cursor-pointer"
                    >
                      <Maximize2 className="w-3.5 h-3.5" />
                      <span>Perbesar kartu</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Bottom Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <button
          type="button"
          onClick={onToggleLearningDone}
          className="inline-flex items-center gap-2.5 text-sm font-semibold text-slate-900 hover:text-emerald-700 transition-colors cursor-pointer self-start"
        >
          {learningDone ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
          ) : (
            <Circle className="w-5 h-5 text-slate-300 shrink-0" />
          )}
          <span>
            {learningDone
              ? `Learning Room P${activeMeeting} selesai dipelajari`
              : `Tandai Learning Room P${activeMeeting} selesai`}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('exploration')}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-slate-950 bg-amber-400 rounded-lg hover:bg-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[42px]"
        >
          <span>Lanjut ke Data Exploration</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {activeInfographic && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={activeInfographic.title}
        >
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-[1px]"
            onClick={() => setActiveInfographic(null)}
            aria-hidden="true"
          />
          <div className="relative bg-white border border-slate-200 rounded-2xl max-w-xl w-full overflow-hidden animate-panel-in">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between gap-4">
              <div>
                <h3 className="font-display text-lg font-semibold">
                  {activeInfographic.title}
                </h3>
                <p className="text-xs text-slate-300 mt-0.5">
                  {activeInfographic.subtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveInfographic(null)}
                className="w-9 h-9 rounded-lg border border-slate-700 flex items-center justify-center text-slate-200 hover:bg-slate-800 cursor-pointer"
                aria-label="Tutup kartu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <ul className="space-y-2.5 text-sm text-slate-700 leading-relaxed">
                {activeInfographic.keyPoints.map((pt, i) => (
                  <li key={i} className="pb-2.5 border-b border-slate-100 last:border-b-0 last:pb-0">
                    {pt}
                  </li>
                ))}
              </ul>
              {activeInfographic.formula && (
                <div className="p-4 rounded-xl bg-slate-900 text-amber-300 font-mono text-sm tabular-nums text-center">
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
