import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  FilePenLine,
  Link2,
  Lock,
  Send,
} from 'lucide-react';
import { PageId, QuizConfig, ReflectionState } from '../types';
import { getSafeExternalUrl } from '../utils/storage';

interface QuizRoomPageProps {
  meeting2Unlocked: boolean;
  onToggleMeeting2Unlock: (unlock: boolean) => void;
  onBackToP1: () => void;
  quiz: QuizConfig;
  onUpdateQuiz: (next: QuizConfig) => void;
  reflection: ReflectionState;
  onUpdateReflection: (next: ReflectionState) => void;
  onNavigate: (page: PageId, sectionId?: string) => void;
  onNotify: (msg: string) => void;
  onSaveWarmupScore?: (score: number) => void;
  onSubmitToTeacher?: () => void | Promise<void>;
  isSubmitting?: boolean;
  submitError?: string;
  submissionStatus?: 'submitted' | 'graded' | null;
  teacherScore?: number | null;
  teacherNote?: string;
  initialSubTab?: 'kuis' | 'refleksi';
}

export interface WarmupQuestion {
  id: string;
  text: string;
  options: { value: 'a' | 'b' | 'c' | 'd'; label: string }[];
  answer: 'a' | 'b' | 'c' | 'd';
}

export const WARMUP_QUESTIONS: WarmupQuestion[] = [
  {
    id: 'q1',
    text: '1. Diagram yang paling tepat untuk menunjukkan perubahan suhu ruangan setiap jam adalah...',
    options: [
      { value: 'a', label: 'A. Diagram Lingkaran' },
      { value: 'b', label: 'B. Diagram Garis' },
      { value: 'c', label: 'C. Diagram Batang' },
      { value: 'd', label: 'D. Tabel Frekuensi' },
    ],
    answer: 'b',
  },
  {
    id: 'q2',
    text: '2. Sebanyak 15 dari 60 siswa memilih Basket. Besar sudut pada diagram lingkarannya adalah...',
    options: [
      { value: 'a', label: 'A. 90°' },
      { value: 'b', label: 'B. 60°' },
      { value: 'c', label: 'C. 75°' },
      { value: 'd', label: 'D. 120°' },
    ],
    answer: 'a',
  },
  {
    id: 'q3',
    text: '3. Dalam tabel frekuensi, dua ikat turus penuh ditambah 2 garis tunggal (|||| |||| ||) bernilai...',
    options: [
      { value: 'a', label: 'A. 10' },
      { value: 'b', label: 'B. 11' },
      { value: 'c', label: 'C. 12' },
      { value: 'd', label: 'D. 14' },
    ],
    answer: 'c',
  },
  {
    id: 'q4',
    text: '4. Untuk membandingkan jumlah peminat dari 5 jenis buah berbeda, diagram paling jelas adalah...',
    options: [
      { value: 'a', label: 'A. Diagram Garis' },
      { value: 'b', label: 'B. Diagram Batang' },
      { value: 'c', label: 'C. Peta Pikiran' },
      { value: 'd', label: 'D. Garis Bilangan' },
    ],
    answer: 'b',
  },
  {
    id: 'q5',
    text: '5. Jika 25% dari 40 siswa memilih Seni Tari, ada berapa siswa?',
    options: [
      { value: 'a', label: 'A. 8 siswa' },
      { value: 'b', label: 'B. 10 siswa' },
      { value: 'c', label: 'C. 12 siswa' },
      { value: 'd', label: 'D. 15 siswa' },
    ],
    answer: 'b',
  },
  {
    id: 'q6',
    text: '6. Pesan komplain pelanggan dengan nada kecewa di toko online sebaiknya ditangani oleh...',
    options: [
      { value: 'a', label: 'A. Chatbot otomatis tanpa pengawasan' },
      { value: 'b', label: 'B. Balasan template acak' },
      { value: 'c', label: 'C. Admin manusia langsung dengan empati' },
      { value: 'd', label: 'D. Diabaikan hingga minggu depan' },
    ],
    answer: 'c',
  },
];

type ReflectionFieldKey = keyof ReflectionState;

const REFLECTION_PROMPTS: {
  key: ReflectionFieldKey;
  pillLabel: string;
}[] = [
  {
    key: 'keyInsight',
    pillLabel: 'Paling dipahami',
  },
  {
    key: 'challenge',
    pillLabel: 'Masih menantang',
  },
  {
    key: 'questionForTeacher',
    pillLabel: 'Pertanyaan',
  },
];

export function QuizRoomPage({
  meeting2Unlocked,
  quiz,
  onUpdateQuiz,
  reflection,
  onUpdateReflection,
  onNotify,
  onSaveWarmupScore,
  onSubmitToTeacher,
  isSubmitting = false,
  submitError = '',
  submissionStatus = null,
  teacherScore = null,
  teacherNote = '',
  initialSubTab = 'kuis',
}: QuizRoomPageProps) {
  const [activeSubTab, setActiveSubTab] = useState<'kuis' | 'refleksi'>(initialSubTab);

  useEffect(() => {
    setActiveSubTab(initialSubTab);
  }, [initialSubTab]);

  const [editing, setEditing] = useState(false);
  const [draftUrl, setDraftUrl] = useState(quiz.url);
  const [draftCode, setDraftCode] = useState(quiz.code);
  const [copiedCode, setCopiedCode] = useState(false);
  const [urlError, setUrlError] = useState('');

  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});
  const [submittedScore, setSubmittedScore] = useState<number>(0);
  const [warmupFeedback, setWarmupFeedback] = useState('');

  const [activePrompt, setActivePrompt] = useState<ReflectionFieldKey>('keyInsight');
  const [reflStatus, setReflStatus] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const safeQuizUrl = getSafeExternalUrl(quiz.url);
  const totalQuestions = WARMUP_QUESTIONS.length;

  const handleCheckWarmup = () => {
    let score = 0;
    let answered = 0;
    WARMUP_QUESTIONS.forEach((q) => {
      const picked = selectedAnswers[q.id];
      if (picked) {
        answered += 1;
        if (picked === q.answer) score += 1;
      }
    });
    setSubmittedScore(score);
    onSaveWarmupScore?.(score);
    if (answered < totalQuestions) {
      setWarmupFeedback(
        `Baru ${answered} dari ${totalQuestions} soal terjawab. Lengkapi semua ya!`
      );
    } else if (score === totalQuestions) {
      setWarmupFeedback(
        'Sempurna (6/6)! Kamu siap menghadapi Wayground Pertemuan 2.'
      );
    } else {
      setWarmupFeedback(
        `Skor kamu ${score}/${totalQuestions}. Coba periksa lagi soal yang belum tepat!`
      );
    }
  };

  const handleResetWarmup = () => {
    setSelectedAnswers({});
    setSubmittedScore(0);
    setWarmupFeedback('');
  };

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

  const handleSelectPrompt = (item: (typeof REFLECTION_PROMPTS)[number]) => {
    setActivePrompt(item.key);
    setReflStatus('');
    window.requestAnimationFrame(() => {
      textareaRef.current?.focus();
    });
  };

  const handleCopyReflection = async () => {
    const text = reflection[activePrompt].trim();
    if (!text) {
      setReflStatus('Tulis catatan refleksimu dulu ya.');
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      setReflStatus('Catatan refleksi tersalin!');
    } catch {
      setReflStatus('Catatan siap disalin manual.');
    }
  };

  return (
    <div className="animate-panel-in max-w-md mx-auto bg-[#EAF3FC]">
      {/* Zona 1: Header */}
      <section className="bg-math-dots py-6 px-4 border-b border-[#C2D6EA] flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="px-3 py-1 rounded-full bg-white text-[#1B5E9A] font-semibold text-[12px] leading-[16px] tracking-[0.25px] border border-[#C2D6EA]">
            Wayground &amp; Refleksi
          </span>
          <span
            className="w-7 h-7 rounded-full bg-[#D4E7FA] text-[#1B5E9A] font-mono text-[13px] leading-[18px] font-medium inline-flex items-center justify-center"
            aria-hidden="true"
          >
            &#9733;
          </span>
        </div>
        <h1 className="font-display text-[30px] leading-[36px] tracking-[-0.5px] font-bold text-[#132338] text-balance">
          Quiz Room &amp; Refleksi
        </h1>
        <p className="text-[14px] leading-[22px] text-[#455870] text-pretty">
          Kuis resmi dibuka guru di Pertemuan 2. Sambil menunggu, kerjakan 6 soal pemanasan dan tulis refleksi belajarmu!
        </p>
      </section>

      {/* Zona 2: Sub-tab Switcher (Latihan Kuis / Refleksi & Kirim) */}
      <section className="py-5 px-4 flex flex-col gap-4">
        <div
          className="grid grid-cols-2 gap-1.5 bg-white border border-[#C2D6EA] rounded-[12px] p-1.5"
          role="tablist"
          aria-label="Bagian Quiz Room dan Refleksi"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeSubTab === 'kuis'}
            onClick={() => setActiveSubTab('kuis')}
            className={`py-2.5 px-3 rounded-[8px] text-[13px] font-semibold transition-colors cursor-pointer min-h-[40px] ${
              activeSubTab === 'kuis'
                ? 'bg-[#1B5E9A] text-white shadow-sm'
                : 'text-[#455870] hover:bg-[#EAF3FC] hover:text-[#132338]'
            }`}
          >
            Latihan Kuis
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeSubTab === 'refleksi'}
            onClick={() => setActiveSubTab('refleksi')}
            className={`py-2.5 px-3 rounded-[8px] text-[13px] font-semibold transition-colors cursor-pointer min-h-[40px] ${
              activeSubTab === 'refleksi'
                ? 'bg-[#1B5E9A] text-white shadow-sm'
                : 'text-[#455870] hover:bg-[#EAF3FC] hover:text-[#132338]'
            }`}
          >
            Refleksi &amp; Kirim
          </button>
        </div>

        {activeSubTab === 'kuis' && (
          <>
            {/* Wayground (Pertemuan 2) card */}
        <article className="bg-white border border-[#C2D6EA] rounded-[12px] p-4 flex flex-col gap-3">
          <div className="flex items-center gap-4">
            <span className="w-10 h-10 rounded-[8px] bg-[#D4E7FA] text-[#1B5E9A] inline-flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" aria-hidden="true" />
            </span>
            <div className="flex flex-col gap-0.5 flex-1 min-w-0">
              <h2 className="text-[16px] leading-[24px] font-bold text-[#132338]">
                Wayground (Pertemuan 2)
              </h2>
              <p className="text-[14px] leading-[22px] text-[#455870]">
                {meeting2Unlocked ? (
                  <>Akses kuis resmi Wayground sudah dibuka untuk kelas VIII.</>
                ) : (
                  <>
                    Menunggu akses guru setelah <em>Menafsirkan Data</em>.
                  </>
                )}
              </p>
            </div>
          </div>

          {meeting2Unlocked && (
            <div className="pt-3 border-t border-[#CFE2F5] flex flex-col gap-2.5">
              {quiz.code.trim() && (
                <div className="flex items-center justify-between gap-2 bg-[#DCEAF8] border border-[#C2D6EA] rounded-[8px] px-3 py-2">
                  <div>
                    <span className="block text-[11px] font-semibold text-[#455870]">
                      Kode sesi
                    </span>
                    <span className="font-mono text-[15px] font-semibold tabular-nums text-[#132338]">
                      {quiz.code.trim()}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[8px] bg-white border border-[#C2D6EA] text-[12px] font-semibold text-[#1B5E9A] cursor-pointer"
                  >
                    {copiedCode ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedCode ? 'Tersalin' : 'Salin'}</span>
                  </button>
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                {safeQuizUrl && (
                  <a
                    href={safeQuizUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-[8px] bg-[#1B5E9A] hover:bg-[#2A72B5] text-white text-[14px] font-semibold"
                  >
                    <span>Buka Kuis Wayground</span>
                    <ExternalLink className="w-4 h-4" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setDraftUrl(quiz.url);
                    setDraftCode(quiz.code);
                    setUrlError('');
                    setEditing((prev) => !prev);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-2.5 rounded-[8px] bg-[#DCEAF8] border border-[#C2D6EA] text-[12px] font-semibold text-[#132338] cursor-pointer"
                >
                  <Link2 className="w-3.5 h-3.5 text-[#1B5E9A]" />
                  <span>{editing ? 'Tutup' : 'Tautan'}</span>
                </button>
              </div>

              {editing && (
                <form
                  onSubmit={handleSaveConfig}
                  className="pt-2 border-t border-[#CFE2F5] flex flex-col gap-2.5"
                >
                  <label className="block">
                    <span className="text-[12px] font-semibold text-[#455870]">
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
                      className="mt-1 w-full rounded-[8px] border border-[#C2D6EA] bg-[#DCEAF8] px-3 py-2 text-[14px] text-[#132338] focus:bg-white focus:border-[#1B5E9A] outline-none"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[12px] font-semibold text-[#455870]">
                      Kode sesi (opsional)
                    </span>
                    <input
                      type="text"
                      value={draftCode}
                      onChange={(e) => setDraftCode(e.target.value)}
                      className="mt-1 w-full rounded-[8px] border border-[#C2D6EA] bg-[#DCEAF8] px-3 py-2 text-[14px] font-mono tabular-nums text-[#132338] focus:bg-white focus:border-[#1B5E9A] outline-none"
                    />
                  </label>
                  {urlError && (
                    <p className="text-[12px] font-semibold text-[#BA1A1A]">
                      {urlError}
                    </p>
                  )}
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditing(false)}
                      className="px-3 py-1.5 rounded-[8px] bg-[#DCEAF8] border border-[#C2D6EA] text-[12px] font-semibold text-[#132338] cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-1.5 rounded-[8px] bg-[#1B5E9A] text-white text-[12px] font-semibold cursor-pointer"
                    >
                      Simpan
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </article>

        {/* Latihan Pemanasan (6 Soal, 4 Pilihan) */}
        <article className="bg-white border border-[#C2D6EA] rounded-[12px] p-4 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-[20px] leading-[28px] tracking-[-0.1px] font-bold text-[#132338]">
                Latihan Pemanasan
              </h2>
              <p className="text-[12px] leading-[16px] text-[#455870]">
                6 soal pilihan ganda (A–D)
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-[#D4E7FA] text-[#1B5E9A] font-mono text-[12px] leading-[16px] font-semibold tabular-nums shrink-0">
              Skor: {submittedScore}/{totalQuestions}
            </span>
          </div>

          {WARMUP_QUESTIONS.map((q) => (
            <div
              key={q.id}
              role="group"
              aria-labelledby={`${q.id}-label`}
              className="p-3 rounded-[8px] bg-[#DCEAF8] border border-[#C2D6EA] flex flex-col gap-2"
            >
              <p
                id={`${q.id}-label`}
                className="text-[14px] leading-[20px] tracking-[0.1px] font-semibold text-[#132338]"
              >
                {q.text}
              </p>
              {q.options.map((opt) => (
                <label
                  key={opt.value}
                  className="flex items-center gap-2 text-[14px] leading-[22px] text-[#132338] cursor-pointer"
                >
                  <input
                    type="radio"
                    name={q.id}
                    value={opt.value}
                    checked={selectedAnswers[q.id] === opt.value}
                    onChange={() =>
                      setSelectedAnswers((prev) => ({
                        ...prev,
                        [q.id]: opt.value,
                      }))
                    }
                    className="w-4 h-4 accent-[#1B5E9A] shrink-0 cursor-pointer"
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
          ))}

          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleCheckWarmup}
              className="flex-1 py-2.5 rounded-[8px] bg-[#1B5E9A] hover:bg-[#2A72B5] text-white text-[14px] leading-[20px] tracking-[0.1px] font-semibold transition-colors cursor-pointer"
            >
              Cek Skor Pemanasan
            </button>
            <button
              type="button"
              onClick={handleResetWarmup}
              className="px-3.5 py-2.5 rounded-[8px] bg-[#DCEAF8] hover:bg-[#D4E7FA] text-[#132338] border border-[#C2D6EA] text-[14px] leading-[20px] tracking-[0.1px] font-semibold transition-colors cursor-pointer"
            >
              Ulangi
            </button>
          </div>
          {warmupFeedback && (
            <span
              className="text-[12px] leading-[16px] tracking-[0.25px] font-semibold text-[#1B5E9A]"
              role="status"
            >
              {warmupFeedback}
            </span>
          )}
        </article>
          </>
        )}

        {activeSubTab === 'refleksi' && (
          <>
        {/* Catatan Refleksi */}
        <article
          id="refleksi"
          className="bg-white border border-[#C2D6EA] rounded-[12px] p-4 flex flex-col gap-2.5 scroll-mt-20"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-[8px] bg-[#D4E7FA] text-[#1B5E9A] inline-flex items-center justify-center shrink-0">
                <FilePenLine className="w-4 h-4" aria-hidden="true" />
              </span>
              <h2 className="font-display text-[20px] leading-[28px] tracking-[-0.1px] font-bold text-[#132338]">
                Catatan Refleksi
              </h2>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-[#DCEAF8] text-[#455870] text-[12px] leading-[16px] font-semibold border border-[#C2D6EA] shrink-0">
              Tersimpan otomatis
            </span>
          </div>

          <p className="text-[14px] leading-[22px] text-[#455870]">
            Pilih topik pemantik lalu catat pemahamanmu sebelum kuis resmi dimulai.
          </p>

          <div
            className="flex flex-wrap gap-1.5"
            role="group"
            aria-label="Pemantik refleksi"
          >
            {REFLECTION_PROMPTS.map((item) => {
              const isSelected = activePrompt === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => handleSelectPrompt(item)}
                  className={`px-3 py-1 rounded-full text-[12px] leading-[16px] tracking-[0.25px] font-semibold border transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#1B5E9A] text-white border-[#1B5E9A]'
                      : 'bg-[#DCEAF8] text-[#132338] border-[#C2D6EA] hover:bg-[#D4E7FA]'
                  }`}
                >
                  {item.pillLabel}
                </button>
              );
            })}
          </div>

          <label htmlFor="qr-reflection-input" className="sr-only">
            Catatan refleksi belajar
          </label>
          <textarea
            ref={textareaRef}
            id="qr-reflection-input"
            rows={4}
            value={reflection[activePrompt]}
            onChange={(e) => {
              onUpdateReflection({
                ...reflection,
                [activePrompt]: e.target.value,
              });
              if (reflStatus) setReflStatus('');
            }}
            className="w-full rounded-[8px] bg-[#DCEAF8] border border-[#C2D6EA] text-[14px] leading-[22px] text-[#132338] p-3 focus:bg-white focus:border-[#1B5E9A] outline-none resize-y"
          />

          <div className="flex items-center justify-between gap-2">
            <span
              className="text-[12px] leading-[16px] tracking-[0.25px] font-semibold text-[#1B5E9A]"
              role="status"
            >
              {reflStatus}
            </span>
            <button
              type="button"
              onClick={handleCopyReflection}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] bg-[#D4E7FA] hover:bg-[#C2D9F0] text-[#1B5E9A] text-[14px] leading-[20px] tracking-[0.1px] font-semibold transition-colors cursor-pointer"
            >
              <Copy className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Salin Catatan</span>
            </button>
          </div>
        </article>

        {onSubmitToTeacher && (
          <article className="bg-white border border-[#C2D6EA] rounded-[12px] p-4 flex flex-col gap-3">
            <div className="space-y-1">
              <h2 className="font-display text-[17px] leading-[24px] font-bold text-[#132338]">
                Kirim ke Guru
              </h2>
              <p className="text-[13px] leading-[20px] text-[#455870]">
                Simpan skor pemanasan, jawaban misi, dan catatan refleksimu langsung agar bisa diperiksa guru.
              </p>
            </div>

            {submissionStatus && (
              <div className="rounded-[8px] border border-[#C2D6EA] bg-[#DCEAF8] p-3 space-y-1 text-[13px] text-[#132338]">
                <p className="font-semibold">
                  {submissionStatus === 'graded'
                    ? 'Sudah dinilai oleh guru'
                    : 'Jawaban terkirim — menunggu penilaian guru'}
                </p>
                {teacherScore !== null && (
                  <p className="font-mono text-[#1B5E9A] font-semibold tabular-nums">
                    Nilai Guru: {teacherScore}/100
                  </p>
                )}
                {teacherNote.trim() && (
                  <p className="text-[12px] text-[#455870] leading-relaxed">
                    Catatan: {teacherNote}
                  </p>
                )}
              </div>
            )}

            {submitError && (
              <p
                role="alert"
                className="rounded-[8px] border border-[#BA1A1A]/30 bg-red-50 px-3.5 py-2.5 text-[12px] font-medium text-[#BA1A1A] leading-relaxed"
              >
                {submitError}
              </p>
            )}

            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => void onSubmitToTeacher()}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-[8px] bg-[#1B5E9A] hover:bg-[#2A72B5] disabled:opacity-60 text-white text-[14px] font-semibold transition-colors cursor-pointer min-h-[42px]"
            >
              <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {isSubmitting ? 'Mengirim...' : 'Kirim Jawaban & Refleksi ke Guru'}
              </span>
            </button>
          </article>
        )}
          </>
        )}
      </section>
    </div>
  );
}
