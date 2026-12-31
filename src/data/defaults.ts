import {
  AppPersistedState,
  ExitTicketDefinition,
  InfographicCard,
  InvestigationStepKey,
  LearningFlowStage,
  LearningObjective,
  MeetingNumber,
  MissionDefinition,
  MissionProgress,
  SampleDataset,
  VideoChapter,
} from '../types';

export const ASSET_PATHS = {
  hero: '/src/assets/images/hero_sinau_prabha_1798682080107.jpg',
  videoCover: '/src/assets/images/learning_video_cover_1798682082118.jpg',
  mission1: '/src/assets/images/mission_data_investigator_1798682083130.jpg',
  mission2: '/src/assets/images/mission_hidden_pattern_1798682081629.jpg',
  mission3: '/src/assets/images/mission_final_case_1798682083095.jpg',
} as const;

export const DEFAULT_WAYGROUND_URL = 'https://wayground.com/join';

export const LEARNING_OBJECTIVES: Record<MeetingNumber, LearningObjective[]> = {
  1: [
    { no: '1', objective: 'Menyusun tabel frekuensi dari data mentah', achievedVia: 'Misi 1' },
    { no: '2', objective: 'Menyajikan data kategori dalam diagram batang', achievedVia: 'Misi 1' },
    { no: '3', objective: 'Menyajikan data yang berubah menurut waktu dalam diagram garis, dan membaca perubahannya', achievedVia: 'Misi 2' },
    { no: '4', objective: 'Menyajikan bagian dari keseluruhan dalam diagram lingkaran (menghitung persentase dan sudut)', achievedVia: 'Misi 3' },
    { no: '5', objective: 'Memilih jenis diagram yang sesuai dengan jenis data', achievedVia: 'Misi 3 (tugas pasangan)' },
  ],
  2: [
    { no: '1', objective: 'Menentukan mean, median, dan modus data tunggal', achievedVia: 'Bagian Memahami, Kasus A' },
    { no: '2', objective: 'Memilih ukuran pemusatan yang paling mewakili ketika ada nilai ekstrem', achievedVia: 'Kasus A' },
    { no: '3', objective: 'Menentukan mean, median, dan modus dari tabel frekuensi, dan menghitung persentase dari tabel', achievedVia: 'Kasus C' },
    { no: '4', objective: 'Mengenali penyajian yang menyesatkan (sumbu tidak dimulai dari nol), lalu menghitung perubahan sebenarnya', achievedVia: 'Kasus B' },
    { no: '5', objective: 'Menarik kesimpulan yang didukung data', achievedVia: 'Sidang Detektif' },
  ],
};

export const DIGITAL_LITERACY_NOTES = [
  {
    title: 'E-commerce & Otomatisasi Data',
    detail: 'Pencatatan pesanan otomatis membantu penjual mengurangi salah catat, memantau menu terlaris, dan memudahkan pembeli menerima bukti transaksi yang jelas.',
  },
  {
    title: 'IoT & Pemantauan Waktu Nyata',
    detail: 'Sensor suhu mencatat kondisi lemari pendingin secara berkala sehingga penjual bisa segera bertindak saat suhu naik terlalu tinggi.',
  },
  {
    title: 'AI & Gagasan Masyarakat 5.0',
    detail: 'Chatbot dapat membantu menjawab pertanyaan rutin (harga, jam buka, pemesanan), tetapi pesan komplain tetap memerlukan empati dan penanganan langsung dari manusia.',
  },
];

export const LEGAL_RULES = [
  {
    title: 'UU ITE Pasal 45A ayat (1)',
    category: 'Iklan & Informasi Menyesatkan',
    summary: 'Melarang penyebaran berita bohong atau informasi menyesatkan yang merugikan konsumen dalam transaksi elektronik, termasuk memanipulasi grafik agar kenaikan terlihat drastis.',
  },
  {
    title: 'UU Pelindungan Data Pribadi (UU PDP)',
    category: 'Kebocoran Data Pribadi',
    summary: 'Melarang pengumpulan, pengungkapan, atau penyalahgunaan data pribadi orang lain (seperti nama dan nomor HP) tanpa izin pemiliknya.',
  },
  {
    title: 'Etika & Keamanan Digital',
    category: 'Dampak Teknologi & Privasi',
    summary: 'Gunakan gawai secara seimbang, jangan membagikan kode OTP atau data pribadi ke sembarang orang, dan verifikasi setiap pesan yang menjanjikan hadiah.',
  },
];

export const LEARNING_FLOW_STAGES: LearningFlowStage[] = [
  {
    id: 'intro',
    order: '01',
    stage: 'Home & Petunjuk',
    meeting: '1',
    activity: 'Mengenal ruang belajar SINAU PRABHA, pembagian 2 pertemuan, dan tujuan pembelajaran.',
    targetPage: 'home',
    targetSection: 'petunjuk',
  },
  {
    id: 'learning-p1',
    order: '02',
    stage: 'Learning Room (P1)',
    meeting: '1',
    activity: 'Menyaksikan video dan mempelajari penyajian data: tabel frekuensi, diagram batang, garis, dan lingkaran.',
    targetPage: 'learning',
  },
  {
    id: 'explore-p1',
    order: '03',
    stage: 'Data Exploration (P1)',
    meeting: '1',
    activity: 'Mengeksplorasi data jajanan Bu Rini, sensor suhu IoT, dan pesan chatbot AI dalam tabel serta diagram.',
    targetPage: 'exploration',
  },
  {
    id: 'mission-p1',
    order: '04',
    stage: 'Detective Mission (P1)',
    meeting: '1',
    activity: 'Menuntaskan Misi 1 (e-commerce), Misi 2 (IoT), Misi 3 (AI), dan Exit Ticket Pertemuan 1.',
    targetPage: 'mission',
  },
  {
    id: 'p2-all',
    order: '05',
    stage: 'Menafsirkan Data (P2)',
    meeting: '2',
    activity: 'Memahami mean, median, modus, lalu mengerjakan Kasus A, Kasus B (ganjil) / Kasus C (genap), Sidang Detektif, dan Exit Ticket P2.',
    targetPage: 'mission',
  },
  {
    id: 'quiz',
    order: '06',
    stage: 'Quiz Room & Refleksi',
    meeting: '2',
    activity: 'Mengerjakan kuis individu di Wayground dan menuliskan catatan refleksi pembelajaran.',
    targetPage: 'quiz',
  },
];

export const VIDEO_CHAPTERS_P1: VideoChapter[] = [
  {
    id: 'p1-ch-1',
    index: '01',
    title: 'Menyusun Tabel Frekuensi dari Data Mentah',
    durationSlot: '00:00 – 02:10',
    description: 'Menggunakan turus dan menjumlahkan pesanan dari data mentah agar siap disajikan.',
  },
  {
    id: 'p1-ch-2',
    index: '02',
    title: 'Diagram Batang untuk Data Kategori',
    durationSlot: '02:10 – 04:00',
    description: 'Membandingkan banyak pesanan antar menu jajanan dengan sumbu tegak dimulai dari nol.',
  },
  {
    id: 'p1-ch-3',
    index: '03',
    title: 'Diagram Garis untuk Data Menurut Waktu',
    durationSlot: '04:00 – 06:00',
    description: 'Membaca kenaikan, penurunan, titik tertinggi, dan perubahan paling tajam pada data sensor suhu.',
  },
  {
    id: 'p1-ch-4',
    index: '04',
    title: 'Diagram Lingkaran & Memilih Diagram Tepat',
    durationSlot: '06:00 – 08:20',
    description: 'Menghitung persentase dan sudut juring (360°) serta mencocokkan jenis data dengan diagramnya.',
  },
];

export const VIDEO_CHAPTERS_P2: VideoChapter[] = [
  {
    id: 'p2-ch-1',
    index: '01',
    title: 'Mean, Median, dan Modus Data Tunggal',
    durationSlot: '00:00 – 02:30',
    description: 'Menemukan cara menghitung rata-rata, nilai tengah setelah diurutkan, dan nilai paling sering muncul.',
  },
  {
    id: 'p2-ch-2',
    index: '02',
    title: 'Pengaruh Nilai Ekstrem terhadap Mean',
    durationSlot: '02:30 – 04:20',
    description: 'Mengapa median atau modus kadang lebih mewakili data dibandingkan rata-rata ketika ada nilai jauh berbeda.',
  },
  {
    id: 'p2-ch-3',
    index: '03',
    title: 'Mean, Median, Modus dari Tabel Frekuensi',
    durationSlot: '04:20 – 06:30',
    description: 'Menghitung jumlah total nilai (f × x), posisi nilai tengah, modus, dan persentase langsung dari tabel.',
  },
  {
    id: 'p2-ch-4',
    index: '04',
    title: 'Mengenali Grafik Menyesatkan & Etika Data',
    durationSlot: '06:30 – 08:30',
    description: 'Memeriksa titik mulai sumbu tegak, menghitung perubahan sebenarnya, serta memahami UU ITE dan pelindungan data pribadi.',
  },
];

export const INFOGRAPHIC_CARDS_P1: InfographicCard[] = [
  {
    id: 'p1-info-1',
    title: 'Panduan Memilih Diagram',
    subtitle: 'Pertemuan 1 · Menyajikan Data',
    keyPoints: [
      'Tabel Frekuensi: merangkum data mentah (bisa memakai turus) menjadi rapi.',
      'Diagram Batang: tepat untuk data kategori (misalnya pesanan per menu).',
      'Diagram Garis: tepat untuk data yang berubah menurut waktu (misalnya suhu per jam).',
      'Diagram Lingkaran: tepat untuk porsi bagian dari keseluruhan (misalnya jenis pesan chatbot).',
    ],
  },
  {
    id: 'p1-info-2',
    title: 'Rumus Diagram Lingkaran',
    subtitle: 'Pertemuan 1 · Persentase & Sudut',
    keyPoints: [
      'Total persentase seluruh bagian harus tepat 100%.',
      'Total sudut juring satu lingkaran penuh adalah 360°.',
      'Periksa hasil jumlah semua persentase dan sudut sebelum menggambar juring.',
    ],
    formula: 'Persen = (f / n) × 100%   |   Sudut = (f / n) × 360°',
  },
];

export const INFOGRAPHIC_CARDS_P2: InfographicCard[] = [
  {
    id: 'p2-info-1',
    title: 'Rumus Mean, Median, Modus',
    subtitle: 'Pertemuan 2 · Ukuran Pemusatan',
    keyPoints: [
      'Mean (Rata-rata): jumlah seluruh data dibagi banyak data.',
      'Median (Nilai Tengah): urutkan data dari terkecil ke terbesar, lalu ambil data tengah.',
      'Modus: nilai yang paling sering muncul (bisa tidak ada jika semua muncul sama banyak).',
      'Jika ada nilai ekstrem (jauh lebih besar/kecil), periksa apakah median atau modus lebih mewakili.',
    ],
    formula: 'Data tunggal: x̄ = Σx / n   |   Tabel: x̄ = Σ(f · x) / Σf',
  },
  {
    id: 'p2-info-2',
    title: 'Cek Grafik Jujur vs Menyesatkan',
    subtitle: 'Pertemuan 2 · Literasi Data',
    keyPoints: [
      'Selalu periksa angka paling bawah pada sumbu tegak (apakah dimulai dari 0?).',
      'Sumbu yang dipotong membuat selisih kecil terlihat seperti lonjakan drastis.',
      'Hitung perubahan sebenarnya dalam jumlah maupun persentase dari nilai awal.',
    ],
    formula: '% Perubahan = (Selisih / Nilai Awal) × 100%',
  },
];

export const DEFAULT_DATASETS: SampleDataset[] = [
  // Pertemuan 1 (Menyajikan data — tanpa mean/median/modus)
  {
    id: 'p1-jajanan',
    meeting: 1,
    title: 'Rekap Pesanan Jajanan Bu Rini (Misi 1)',
    subtitle: 'Hasil penjumlahan porsi dari 12 pesanan daring (total 40 porsi).',
    xLabel: 'Menu Jajanan',
    yLabel: 'Jumlah Porsi',
    unit: 'porsi',
    contextNote: 'Data kategori — cocok dibandingkan menggunakan diagram batang.',
    isNumericCategory: false,
    entries: [
      { id: 'j1', label: 'Serabi', value: 16 },
      { id: 'j2', label: 'Klepon', value: 10 },
      { id: 'j3', label: 'Wedang ronde', value: 8 },
      { id: 'j4', label: 'Getuk', value: 6 },
    ],
  },
  {
    id: 'p1-suhu',
    meeting: 1,
    title: 'Sensor Suhu Lemari Pendingin IoT (Misi 2)',
    subtitle: 'Catatan suhu (°C) setiap 2 jam dari pukul 06.00 hingga 20.00.',
    xLabel: 'Pukul',
    yLabel: 'Suhu (°C)',
    unit: '°C',
    contextNote: 'Data berubah menurut waktu — paling cocok disajikan dengan diagram garis.',
    isNumericCategory: true,
    entries: [
      { id: 's1', label: '06.00', value: 4 },
      { id: 's2', label: '08.00', value: 5 },
      { id: 's3', label: '10.00', value: 4 },
      { id: 's4', label: '12.00', value: 6 },
      { id: 's5', label: '14.00', value: 9 },
      { id: 's6', label: '16.00', value: 4 },
      { id: 's7', label: '18.00', value: 5 },
      { id: 's8', label: '20.00', value: 3 },
    ],
  },
  {
    id: 'p1-chatbot',
    meeting: 1,
    title: 'Jenis Pesan Chatbot Bu Rini (Misi 3)',
    subtitle: 'Komposisi 100 pesan masuk yang ditangani chatbot dan Bu Rini.',
    xLabel: 'Jenis Pesan',
    yLabel: 'Jumlah Pesan',
    unit: 'pesan',
    contextNote: 'Bagian dari keseluruhan (100 pesan) — tepat disajikan dengan diagram lingkaran.',
    isNumericCategory: false,
    isPieIdeal: true,
    entries: [
      { id: 'c1', label: 'Harga & jam buka', value: 60 },
      { id: 'c2', label: 'Pemesanan', value: 25 },
      { id: 'c3', label: 'Komplain', value: 15 },
    ],
  },
  // Pertemuan 2 (Menafsirkan data — lengkap dengan mean, median, modus)
  {
    id: 'p2-tunggu-sebelum',
    meeting: 2,
    title: 'Waktu Tunggu Sebelum Chatbot (Menit)',
    subtitle: 'Data harian Senin–Jumat sebelum chatbot dipasang di toko Bu Rini.',
    xLabel: 'Hari',
    yLabel: 'Menit',
    unit: 'menit',
    contextNote: 'Bandingkan dengan data sesudah chatbot untuk melihat perubahan waktu tunggu.',
    isNumericCategory: true,
    entries: [
      { id: 'ts1', label: 'Senin', value: 40 },
      { id: 'ts2', label: 'Selasa', value: 35 },
      { id: 'ts3', label: 'Rabu', value: 50 },
      { id: 'ts4', label: 'Kamis', value: 45 },
      { id: 'ts5', label: 'Jumat', value: 30 },
    ],
  },
  {
    id: 'p2-tunggu-sesudah',
    meeting: 2,
    title: 'Waktu Tunggu Sesudah Chatbot (Menit)',
    subtitle: 'Data harian Senin–Jumat setelah chatbot dipasang (perhatikan nilai ekstrem 15 menit).',
    xLabel: 'Hari',
    yLabel: 'Menit',
    unit: 'menit',
    contextNote: 'Amati bagaimana nilai 15 menarik mean ke atas dibandingkan median dan modus.',
    isNumericCategory: true,
    entries: [
      { id: 'ta1', label: 'Senin', value: 5 },
      { id: 'ta2', label: 'Selasa', value: 10 },
      { id: 'ta3', label: 'Rabu', value: 5 },
      { id: 'ta4', label: 'Kamis', value: 15 },
      { id: 'ta5', label: 'Jumat', value: 5 },
    ],
  },
  {
    id: 'p2-gawai',
    meeting: 2,
    title: 'Kebiasaan Layar 10 Siswa (Kasus A)',
    subtitle: 'Lama pemakaian gawai per hari (jam) dari 10 siswa.',
    xLabel: 'Siswa',
    yLabel: 'Jam/Hari',
    unit: 'jam',
    contextNote: 'Coba periksa pengaruh angka 8 terhadap rata-rata (mean) dibandingkan median dan modus.',
    isNumericCategory: false,
    entries: [
      { id: 'g1', label: 'S1', value: 2 },
      { id: 'g2', label: 'S2', value: 3 },
      { id: 'g3', label: 'S3', value: 3 },
      { id: 'g4', label: 'S4', value: 4 },
      { id: 'g5', label: 'S5', value: 5 },
      { id: 'g6', label: 'S6', value: 6 },
      { id: 'g7', label: 'S7', value: 3 },
      { id: 'g8', label: 'S8', value: 8 },
      { id: 'g9', label: 'S9', value: 3 },
      { id: 'g10', label: 'S10', value: 3 },
    ],
  },
  {
    id: 'p2-bocor',
    meeting: 2,
    title: 'Pesan Mencurigakan Pelanggan (Kasus C)',
    subtitle: 'Tabel frekuensi 20 pelanggan Bu Rini berdasarkan banyak pesan palsu per minggu.',
    xLabel: 'Banyak Pesan',
    yLabel: 'Banyak Pelanggan',
    unit: 'pelanggan',
    contextNote: 'Gunakan f × x untuk menghitung rata-rata banyak pesan dari tabel frekuensi ini.',
    isNumericCategory: false,
    rawFrequencyMode: true,
    entries: [
      { id: 'b0', label: '0', value: 4 },
      { id: 'b1', label: '1', value: 3 },
      { id: 'b2', label: '2', value: 6 },
      { id: 'b3', label: '3', value: 4 },
      { id: 'b4', label: '4', value: 2 },
      { id: 'b5', label: '5', value: 1 },
    ],
  },
];

export const INVESTIGATION_STEPS: {
  key: InvestigationStepKey;
  number: string;
  label: string;
}[] = [
  { key: 'understand', number: '1', label: 'Memahami Masalah' },
  { key: 'plan', number: '2', label: 'Menyusun Rencana' },
  { key: 'execute', number: '3', label: 'Melaksanakan Rencana' },
  { key: 'review', number: '4', label: 'Memeriksa Kembali' },
];

export const MISSIONS: MissionDefinition[] = [
  // ================= PERTEMUAN 1 =================
  {
    id: 'misi-1',
    meeting: 1,
    number: '01',
    caseCode: 'MISI 1',
    title: 'Tabel frekuensi dan diagram batang',
    tagLabel: 'Pertemuan 1 · Menyajikan Data',
    durationLabel: 'Pertemuan 1',
    focus: 'Menyusun tabel frekuensi dari data mentah dan menyajikan data kategori dalam diagram batang.',
    artwork: ASSET_PATHS.mission1,
    narrative: [
      'Bu Rini menjual jajanan khas Solo lewat aplikasi toko daring. Setiap kali pembeli memesan, aplikasi itu otomatis mencatat pesanannya sendiri. Di akhir minggu, Bu Rini mengunduh rekap 12 pesanan yang masuk:',
      'Bu Rini bingung menentukan menu apa yang harus disiapkan lebih banyak untuk minggu depan.',
    ],
    caseTables: [
      {
        title: 'Rekap 12 Pesanan Masuk',
        headers: ['No. pesanan', 'Isi pesanan'],
        rows: [
          ['1', 'Serabi 2, Wedang ronde 1'],
          ['2', 'Klepon 4'],
          ['3', 'Serabi 1, Getuk 2'],
          ['4', 'Wedang ronde 2, Klepon 1'],
          ['5', 'Serabi 3'],
          ['6', 'Getuk 1, Klepon 2'],
          ['7', 'Serabi 2, Wedang ronde 1'],
          ['8', 'Klepon 1, Serabi 1'],
          ['9', 'Getuk 2, Wedang ronde 2'],
          ['10', 'Serabi 4'],
          ['11', 'Klepon 2, Wedang ronde 2'],
          ['12', 'Serabi 3, Getuk 1'],
        ],
      },
    ],
    tasks: [],
    screens: {
      understand: {
        title: 'Layar 1, Memahami masalah',
        questions: [
          { id: 'm1-l1-q1', text: 'Data apa saja yang tercatat di tiap pesanan Bu Rini?' },
          { id: 'm1-l1-q2', text: 'Apa yang sebenarnya ingin diketahui Bu Rini dari data ini?' },
        ],
      },
      plan: {
        title: 'Layar 2, Menyusun rencana',
        questions: [
          { id: 'm1-l2-q1', text: 'Bagaimana caramu menghitung jumlah tiap menu dari 12 pesanan ini, supaya tidak ada yang terlewat atau terhitung dua kali?' },
        ],
      },
      execute: {
        title: 'Layar 3, Melaksanakan rencana',
        questions: [
          { id: 'm1-l3-q1', text: 'Hitung jumlah porsi tiap menu dari seluruh pesanan, lalu isi tabel frekuensi (boleh memakai turus).' },
          { id: 'm1-l3-q2', text: 'Buat diagram batang dari tabel itu.', diagramType: 'bar', placeholder: 'Catatan tambahan tentang diagram batangmu (opsional)...' },
        ],
      },
      review: {
        title: 'Layar 4, Memeriksa kembali',
        questions: [
          { id: 'm1-l4-q1', text: 'Jumlahkan semua porsi di tabelmu. Apakah hasilnya cocok dengan total porsi dari seluruh pesanan?' },
          { id: 'm1-l4-q2', text: 'Menu apa yang paling banyak dan paling sedikit dipesan? Apa yang sebaiknya Bu Rini siapkan lebih banyak minggu depan?' },
          { id: 'm1-l4-q3', text: 'Kenapa diagram batang cocok dipakai untuk membandingkan jumlah pesanan antar menu seperti ini, dibanding diagram garis atau diagram lingkaran?' },
          { id: 'm1-l4-q4', text: 'Apa untungnya pesanan yang tercatat otomatis oleh aplikasi, dibanding kalau Bu Rini mencatatnya manual satu per satu?' },
        ],
      },
    },
    teacherKey: [
      'Serabi = 16 porsi, Klepon = 10 porsi, Wedang ronde = 8 porsi, Getuk = 6 porsi. Total = 40 porsi.',
      'Paling banyak: Serabi (16 porsi). Paling sedikit: Getuk (6 porsi). Bu Rini sebaiknya menyiapkan Serabi lebih banyak.',
      'Diagram batang cocok untuk membandingkan data kategori yang terpisah. Pencatatan otomatis mengurangi risiko salah hitung dan memberi bukti pesanan jelas bagi pembeli.',
    ],
    stepPrompts: {
      understand: { title: 'Layar 1, Memahami masalah', guide: '', placeholder: '' },
      plan: { title: 'Layar 2, Menyusun rencana', guide: '', placeholder: '' },
      execute: { title: 'Layar 3, Melaksanakan rencana', guide: '', placeholder: '' },
      review: { title: 'Layar 4, Memeriksa kembali', guide: '', placeholder: '' },
    },
  },
  {
    id: 'misi-2',
    meeting: 1,
    number: '02',
    caseCode: 'MISI 2',
    title: 'Diagram garis',
    tagLabel: 'Pertemuan 1 · Menyajikan Data',
    durationLabel: 'Pertemuan 1',
    focus: 'Menyajikan data yang berubah menurut waktu dalam diagram garis dan membaca perubahannya.',
    artwork: ASSET_PATHS.mission2,
    narrative: [
      'Untuk menjaga kualitas jajanannya, Bu Rini memasang sensor IoT di lemari pendingin yang mencatat suhu secara otomatis setiap dua jam.',
    ],
    caseTables: [
      {
        title: 'Catatan Suhu Lemari Pendingin (°C)',
        headers: ['Pukul', '06.00', '08.00', '10.00', '12.00', '14.00', '16.00', '18.00', '20.00'],
        rows: [['Suhu (°C)', '4', '5', '4', '6', '9', '4', '5', '3']],
      },
    ],
    tasks: [],
    screens: {
      understand: {
        title: 'Layar 1, Memahami masalah',
        questions: [
          { id: 'm2-l1-q1', text: 'Data apa yang dicatat sensor IoT ini, dan pada jam berapa saja?' },
        ],
      },
      plan: {
        title: 'Layar 2, Menyusun rencana',
        questions: [
          { id: 'm2-l2-q1', text: 'Langkah apa yang kamu lakukan untuk menggambarkan perubahan suhu dari waktu ke waktu?' },
        ],
      },
      execute: {
        title: 'Layar 3, Melaksanakan rencana',
        questions: [
          { id: 'm2-l3-q1', text: 'Buat diagram garis dari data suhu lemari pendingin.', diagramType: 'line', placeholder: 'Catatan tambahan tentang diagram garismu (opsional)...' },
        ],
      },
      review: {
        title: 'Layar 4, Memeriksa kembali',
        questions: [
          { id: 'm2-l4-q1', text: 'Pada pukul berapa suhu tertinggi dan terendah, dan berapa selisihnya?' },
          { id: 'm2-l4-q2', text: 'Di rentang jam berapa suhu naik paling tajam? Apa dugaanmu penyebabnya?' },
          { id: 'm2-l4-q3', text: 'Kenapa diagram garis lebih cocok dipakai untuk data suhu seperti ini, dibanding diagram batang atau lingkaran?' },
        ],
      },
    },
    teacherKey: [
      'Suhu tertinggi: 9 °C (pukul 14.00). Suhu terendah: 3 °C (pukul 20.00). Selisih: 6 °C.',
      'Kenaikan paling tajam: pukul 12.00 ke 14.00 (6 °C ke 9 °C). Dugaan: pintu sering dibuka saat ramai siang / suhu ruangan meningkat.',
      'Diagram garis cocok karena data berubah berurutan menurut waktu sehingga pola naik-turun terlihat jelas.',
    ],
    stepPrompts: {
      understand: { title: 'Layar 1, Memahami masalah', guide: '', placeholder: '' },
      plan: { title: 'Layar 2, Menyusun rencana', guide: '', placeholder: '' },
      execute: { title: 'Layar 3, Melaksanakan rencana', guide: '', placeholder: '' },
      review: { title: 'Layar 4, Memeriksa kembali', guide: '', placeholder: '' },
    },
  },
  {
    id: 'misi-3',
    meeting: 1,
    number: '03',
    caseCode: 'MISI 3',
    title: 'Diagram lingkaran dan memilih diagram',
    tagLabel: 'Pertemuan 1 · Menyajikan Data',
    durationLabel: 'Pertemuan 1',
    focus: 'Menghitung persentase dan sudut diagram lingkaran serta memilih jenis diagram yang tepat.',
    artwork: ASSET_PATHS.mission3,
    narrative: [
      'Toko daring Bu Rini memakai chatbot AI untuk membalas pesan pelanggan secara otomatis. Dalam seminggu, chatbot mencatat 100 pesan masuk: pertanyaan harga dan jam buka 60, pemesanan 25, komplain 15.',
    ],
    caseTables: [
      {
        title: 'Rincian 100 Pesan Masuk Chatbot',
        headers: ['Jenis pesan', 'Jumlah pesan'],
        rows: [
          ['Pertanyaan harga dan jam buka', '60'],
          ['Pemesanan', '25'],
          ['Komplain', '15'],
          ['Total', '100'],
        ],
      },
    ],
    tasks: [],
    screens: {
      understand: {
        title: 'Layar 1, Memahami masalah',
        questions: [
          { id: 'm3-l1-q1', text: 'Dari 100 pesan yang diterima chatbot, jenis pesan apa saja yang tercatat, dan berapa banyak masing-masing?' },
        ],
      },
      plan: {
        title: 'Layar 2, Menyusun rencana',
        questions: [
          { id: 'm3-l2-q1', text: 'Bagaimana caramu menentukan besar sudut tiap juring pada diagram lingkaran dari persentase jenis pesan?' },
        ],
      },
      execute: {
        title: 'Layar 3, Melaksanakan rencana',
        questions: [
          { id: 'm3-l3-q1', text: 'Hitung persentase dan sudut tiap jenis pesan chatbot, lalu buat diagram lingkarannya.', diagramType: 'pie', placeholder: 'Tuliskan perhitungan persentase dan besar sudut tiap bagian di sini...' },
        ],
      },
      review: {
        title: 'Layar 4, Memeriksa kembali',
        questions: [
          { id: 'm3-l4-q1', text: 'Berapa persen pesan yang bisa ditangani chatbot? Jenis pesan apa yang sebaiknya tetap dijawab manusia, dan kenapa?' },
          { id: 'm3-l4-q2', text: 'Pasangkan tiga data dari Misi 1, 2, dan 3 dengan diagram yang paling tepat, beserta alasannya: jumlah pesanan tiap menu, suhu lemari pendingin tiap jam, jenis pesan yang diterima chatbot.' },
          { id: 'm3-l4-q3', text: 'Dari 40 pesanan, 10 di antaranya untuk getuk. Berapa persen dan berapa besar sudut juringnya jika digambarkan dalam diagram lingkaran?' },
        ],
      },
    },
    teacherKey: [
      'Harga & jam buka: 60% (216°). Pemesanan: 25% (90°). Komplain: 15% (54°). Total = 360°.',
      'Chatbot menangani 85% pesan. Komplain sebaiknya dijawab manusia karena membutuhkan empati dan penyelesaian masalah khusus.',
      'Pasangan: pesanan tiap menu → batang; suhu tiap jam → garis; jenis pesan chatbot → lingkaran.',
      '10 dari 40 pesanan getuk = (10/40) × 100% = 25%, sudut = (10/40) × 360° = 90°.',
    ],
    stepPrompts: {
      understand: { title: 'Layar 1, Memahami masalah', guide: '', placeholder: '' },
      plan: { title: 'Layar 2, Menyusun rencana', guide: '', placeholder: '' },
      execute: { title: 'Layar 3, Melaksanakan rencana', guide: '', placeholder: '' },
      review: { title: 'Layar 4, Memeriksa kembali', guide: '', placeholder: '' },
    },
  },

  // ================= PERTEMUAN 2 =================
  {
    id: 'misi-4',
    meeting: 2,
    number: '04',
    caseCode: 'MISI 4',
    title: 'Mean, median, dan modus data tunggal',
    tagLabel: 'Pertemuan 2 · Menafsirkan Data',
    durationLabel: 'Pertemuan 2',
    focus: 'Menentukan mean, median, dan modus data tunggal serta membandingkan pengaruh nilai ekstrem.',
    artwork: ASSET_PATHS.hero,
    narrative: [
      'Setelah chatbot dipasang, Bu Rini membandingkan waktu tunggu balasan (menit) ke pelanggan selama lima hari kerja, sebelum dan sesudah chatbot aktif.',
    ],
    caseTables: [
      {
        title: 'Waktu Tunggu Balasan (Menit)',
        headers: ['Kondisi', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum'],
        rows: [
          ['Sebelum chatbot', '40', '35', '50', '45', '30'],
          ['Sesudah chatbot', '5', '10', '5', '15', '5'],
        ],
      },
    ],
    tasks: [],
    screens: {
      understand: {
        title: 'Layar 1, Memahami masalah',
        questions: [
          { id: 'm4-l1-q1', text: 'Apa yang ingin dibandingkan Bu Rini dari data waktu tunggu sebelum dan sesudah chatbot dipasang?' },
        ],
      },
      plan: {
        title: 'Layar 2, Menyusun rencana',
        questions: [
          { id: 'm4-l2-q1', text: 'Ukuran pemusatan apa saja yang bisa dihitung dari data tunggal seperti ini, dan bagaimana cara menghitung tiap ukuran itu?' },
        ],
      },
      execute: {
        title: 'Layar 3, Melaksanakan rencana',
        questions: [
          { id: 'm4-l3-q1', text: 'Hitung mean, median, dan modus waktu tunggu balasan, sebelum dan sesudah chatbot dipasang.' },
        ],
      },
      review: {
        title: 'Layar 4, Memeriksa kembali',
        questions: [
          { id: 'm4-l4-q1', text: 'Bandingkan mean sebelum dan sesudah chatbot dipasang. Apa yang bisa kamu simpulkan tentang manfaat chatbot bagi Bu Rini dan pelanggannya?' },
          { id: 'm4-l4-q2', text: 'Pada data waktu tunggu sesudah chatbot, kenapa mean lebih besar dari median? Nilai mana yang menariknya ke atas?' },
        ],
      },
    },
    teacherKey: [
      'Sebelum chatbot: Mean = 40, Median = 40, tidak ada modus.',
      'Sesudah chatbot: Mean = 8, Median = 5, Modus = 5.',
      'Mean turun dari 40 menit menjadi 8 menit, sehingga balasan jauh lebih cepat. Pada data sesudah, mean (8) lebih besar dari median (5) karena nilai 15 menarik rata-rata ke atas.',
    ],
    stepPrompts: {
      understand: { title: 'Layar 1, Memahami masalah', guide: '', placeholder: '' },
      plan: { title: 'Layar 2, Menyusun rencana', guide: '', placeholder: '' },
      execute: { title: 'Layar 3, Melaksanakan rencana', guide: '', placeholder: '' },
      review: { title: 'Layar 4, Memeriksa kembali', guide: '', placeholder: '' },
    },
  },
  {
    id: 'misi-5',
    meeting: 2,
    number: '05',
    caseCode: 'MISI 5',
    title: 'Memilih ukuran pemusatan',
    tagLabel: 'Pertemuan 2 · Menafsirkan Data',
    durationLabel: 'Pertemuan 2',
    focus: 'Memilih ukuran pemusatan yang paling mewakili ketika ada nilai ekstrem.',
    artwork: ASSET_PATHS.mission1,
    narrative: [
      'Sebuah survei dilakukan terhadap 10 siswa tentang berapa jam mereka memakai gawai per hari: 2, 3, 3, 4, 5, 6, 3, 8, 3, 3.',
    ],
    caseTables: [
      {
        title: 'Data Jam Pemakaian Gawai per Hari (10 Siswa)',
        headers: ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S8', 'S9', 'S10'],
        rows: [['2', '3', '3', '4', '5', '6', '3', '8', '3', '3']],
      },
    ],
    tasks: [],
    screens: {
      understand: {
        title: 'Layar 1, Memahami masalah',
        questions: [
          { id: 'm5-l1-q1', text: 'Data ini mau dipakai untuk mengetahui kebiasaan seperti apa dari 10 siswa tersebut?' },
        ],
      },
      plan: {
        title: 'Layar 2, Menyusun rencana',
        questions: [
          { id: 'm5-l2-q1', text: 'Setelah mean, median, dan modus dihitung, bagaimana caramu menentukan ukuran mana yang paling mewakili data ini?' },
        ],
      },
      execute: {
        title: 'Layar 3, Melaksanakan rencana',
        questions: [
          { id: 'm5-l3-q1', text: 'Hitung mean, median, dan modus jam pemakaian gawai dari 10 siswa.' },
        ],
      },
      review: {
        title: 'Layar 4, Memeriksa kembali',
        questions: [
          { id: 'm5-l4-q1', text: 'Ukuran mana yang paling mewakili kebiasaan umum siswa, mean, median, atau modus? Jelaskan alasannya.' },
          { id: 'm5-l4-q2', text: 'Tulis satu dampak positif dan satu dampak negatif dari kebiasaan memakai gawai tersebut, beserta satu saran untuk mengatasinya.' },
        ],
      },
    },
    teacherKey: [
      'Mean = 40/10 = 4 jam, Median = 3 jam, Modus = 3 jam (muncul 5 kali).',
      'Median dan modus (3 jam) paling mewakili karena ada nilai ekstrem 8 jam yang menarik mean ke atas.',
    ],
    stepPrompts: {
      understand: { title: 'Layar 1, Memahami masalah', guide: '', placeholder: '' },
      plan: { title: 'Layar 2, Menyusun rencana', guide: '', placeholder: '' },
      execute: { title: 'Layar 3, Melaksanakan rencana', guide: '', placeholder: '' },
      review: { title: 'Layar 4, Memeriksa kembali', guide: '', placeholder: '' },
    },
  },
  {
    id: 'misi-6',
    meeting: 2,
    number: '06',
    caseCode: 'MISI 6',
    title: 'Grafik menyesatkan dan data pribadi yang bocor',
    tagLabel: 'Pertemuan 2 · Bagian A & Bagian B',
    durationLabel: 'Pertemuan 2',
    focus: 'Mengenali grafik menyesatkan (sumbu tidak dari nol) serta menganalisis tabel frekuensi kebocoran data pribadi.',
    artwork: ASSET_PATHS.mission2,
    narrative: [
      'Misi ini terdiri dari dua bagian terpisah: Bagian A (iklan dengan grafik menyesatkan) dan Bagian B (data pribadi pelanggan yang bocor).',
    ],
    tasks: [],
    teacherKey: [],
    parts: [
      {
        id: 'part-a',
        label: 'Bagian A',
        title: 'Bagian A: Grafik menyesatkan',
        narrative: [
          'Sebuah akun palsu memasang iklan "Penjualan naik drastis!" dengan diagram batang bersumbu tegak dimulai dari angka 96, padahal data asli menunjukkan pesanan hanya naik dari 98 minggu lalu menjadi 100 minggu ini.',
        ],
        caseTables: [
          {
            title: 'Data Asli Pesanan',
            headers: ['Periode', 'Jumlah pesanan'],
            rows: [
              ['Minggu lalu', '98'],
              ['Minggu ini', '100'],
            ],
          },
        ],
        evidenceNote: 'Sumbu tegak pada iklan palsu dimulai dari 96 (bukan 0). Kamu juga dapat membandingkannya di Data Exploration Pertemuan 2.',
        screens: {
          understand: {
            title: 'Layar 1, Memahami masalah',
            questions: [
              { id: 'm6a-l1-q1', text: 'Apa yang membuat diagram pada iklan akun palsu itu terlihat mencurigakan dibanding data aslinya?' },
            ],
          },
          plan: {
            title: 'Layar 2, Menyusun rencana',
            questions: [
              { id: 'm6a-l2-q1', text: 'Perubahan apa yang perlu kamu buat pada diagramnya supaya kenaikan penjualan terlihat sebagaimana adanya?' },
            ],
          },
          execute: {
            title: 'Layar 3, Melaksanakan rencana',
            questions: [
              { id: 'm6a-l3-q1', text: 'Gambar ulang diagram batang jumlah pesanan dengan sumbu tegak dimulai dari 0, lalu hitung kenaikan sebenarnya dalam jumlah dan persen.', diagramType: 'bar', placeholder: 'Tuliskan perhitungan kenaikan sebenarnya (jumlah dan persen) di sini...' },
            ],
          },
          review: {
            title: 'Layar 4, Memeriksa kembali',
            questions: [
              { id: 'm6a-l4-q1', text: 'Dengan sumbu dimulai dari 0, apakah kenaikan penjualan itu masih terlihat drastis?' },
              { id: 'm6a-l4-q2', text: 'Aturan UU ITE apa yang berkaitan dengan iklan yang menyesatkan seperti ini?' },
            ],
          },
        },
        teacherKey: [
          'Kenaikan sebenarnya = 2 pesanan, sekitar 2% (2/98 ≈ 2,04%).',
          'Dengan sumbu dimulai dari 0, kedua batang hampir sama tinggi (tidak drastis).',
          'Aturan terkait: UU ITE Pasal 45A ayat (1).',
        ],
      },
      {
        id: 'part-b',
        label: 'Bagian B',
        title: 'Bagian B: Data pribadi yang bocor',
        narrative: [
          'Daftar 20 pelanggan Bu Rini (nama dan nomor HP) bocor dan jatuh ke tangan penipu, yang lalu mengirim pesan palsu mengatasnamakan toko Bu Rini. Bu Rini lalu bertanya ke 20 pelanggannya, berapa pesan mencurigakan yang mereka terima minggu ini:',
        ],
        caseTables: [
          {
            title: 'Tabel Frekuensi Pesan Mencurigakan (20 Pelanggan)',
            headers: ['Banyak pesan mencurigakan', '0', '1', '2', '3', '4', '5'],
            rows: [['Banyak pelanggan', '4', '3', '6', '4', '2', '1']],
          },
        ],
        screens: {
          understand: {
            title: 'Layar 1, Memahami masalah',
            questions: [
              { id: 'm6b-l1-q1', text: 'Apa yang terjadi pada data pelanggan Bu Rini, dan bagaimana dampaknya ke pelanggan?' },
            ],
          },
          plan: {
            title: 'Layar 2, Menyusun rencana',
            questions: [
              { id: 'm6b-l2-q1', text: 'Bagaimana caramu menghitung mean, median, dan modus dari data yang sudah berbentuk tabel frekuensi seperti ini, bukan data tunggal?' },
            ],
          },
          execute: {
            title: 'Layar 3, Melaksanakan rencana',
            questions: [
              { id: 'm6b-l3-q1', text: 'Hitung mean, median, dan modus banyak pesan mencurigakan yang diterima 20 pelanggan dari tabel frekuensi.' },
              { id: 'm6b-l3-q2', text: 'Hitung berapa persen pelanggan yang menerima 3 pesan mencurigakan atau lebih.' },
            ],
          },
          review: {
            title: 'Layar 4, Memeriksa kembali',
            questions: [
              { id: 'm6b-l4-q1', text: 'Menyebarkan data pribadi pelanggan tanpa izin seperti ini termasuk pelanggaran apa menurut UU ITE? Apa yang sebaiknya dilakukan Bu Rini, dan apa yang bisa kita lakukan supaya data pribadi kita tidak ikut bocor?' },
              { id: 'm6b-l4-q2', text: 'Diketahui data lain, 3, 4, 4, 5, 24. Hitung mean, median, dan modusnya. Ukuran mana yang paling mewakili data ini, dan kenapa?' },
            ],
          },
        },
        teacherKey: [
          'Total pelanggan = 20, total pesan = 40. Mean = 2, Median = 2, Modus = 2.',
          'Pelanggan yang menerima ≥ 3 pesan: 4 + 2 + 1 = 7 pelanggan → 35%.',
          'Termasuk pelanggaran pelindungan/penyalahgunaan data pribadi (UU PDP & terkait UU ITE). Tindakan: jangan membalas pesan penipu, beri peringatan ke pelanggan, lapor ke pihak berwenang, jangan bagikan kode OTP/data pribadi.',
          'Data 3, 4, 4, 5, 24: Mean = 8, Median = 4, Modus = 4. Median atau modus lebih mewakili karena ada nilai ekstrem 24.',
        ],
      },
    ],
    stepPrompts: {
      understand: { title: 'Layar 1, Memahami masalah', guide: '', placeholder: '' },
      plan: { title: 'Layar 2, Menyusun rencana', guide: '', placeholder: '' },
      execute: { title: 'Layar 3, Melaksanakan rencana', guide: '', placeholder: '' },
      review: { title: 'Layar 4, Memeriksa kembali', guide: '', placeholder: '' },
    },
  },
];

export const EXIT_TICKETS: Record<MeetingNumber, ExitTicketDefinition> = {
  1: {
    meeting: 1,
    title: 'Exit Ticket Pertemuan 1 (Menyajikan Data)',
    questions: [
      {
        id: 'p1-et-a',
        label: '(a) Dari 40 pesanan, 10 untuk getuk. Berapa persen dan berapa sudut juringnya?',
        placeholder: 'Tuliskan langkah hitung persentase dan sudut juringnya...',
        key: '25% dan 90°',
      },
      {
        id: 'p1-et-b',
        label: '(b) Data jumlah pengunjung tiap jam dari pukul 08.00 sampai 14.00, diagram apa yang paling tepat? Mengapa?',
        placeholder: 'Sebutkan jenis diagram dan alasannya...',
        key: 'Diagram garis, karena data berubah menurut waktu.',
      },
    ],
  },
  2: {
    meeting: 2,
    title: 'Exit Ticket Pertemuan 2 (Menafsirkan Data)',
    questions: [
      {
        id: 'p2-et-a',
        label: 'Diberikan data: 3, 4, 4, 5, 24. Hitung mean, median, modus, lalu tentukan mana yang paling mewakili!',
        placeholder: 'Mean = ..., Median = ..., Modus = ... Ukuran yang paling mewakili adalah ... karena ...',
        key: 'Mean = 8, Median = 4, Modus = 4. Median atau modus lebih mewakili karena ada nilai ekstrem 24.',
      },
    ],
  },
};

function createEmptyMissionProgress(): MissionProgress {
  return {
    status: 'not_started',
    checklist: {
      understand: false,
      plan: false,
      execute: false,
      review: false,
    },
    answers: {
      understand: '',
      plan: '',
      execute: '',
      review: '',
    },
  };
}

export function createInitialState(): AppPersistedState {
  const missions: Record<string, MissionProgress> = {};
  for (const m of MISSIONS) {
    missions[m.id] = createEmptyMissionProgress();
  }

  return {
    activeMeeting: 1,
    meeting2Unlocked: false, // Default terkunci saat masih di Pertemuan 1
    showTeacherKeys: false,
    learningVideoUrlP1: '',
    learningVideoUrlP2: '',
    completedChaptersP1: [],
    completedChaptersP2: [],
    learningDoneP1: false,
    learningDoneP2: false,
    customDatasets: DEFAULT_DATASETS.map((d) => ({
      ...d,
      entries: d.entries.map((e) => ({ ...e })),
    })),
    activeDatasetIdP1: 'p1-jajanan',
    activeDatasetIdP2: 'p2-tunggu-sesudah',
    groupName: '',
    groupMembers: '',
    groupNumber: '',
    missions,
    exitTickets: {
      p1: { 'p1-et-a': '', 'p1-et-b': '' },
      p2: { 'p2-et-a': '' },
    },
    reflection: {
      keyInsight: '',
      challenge: '',
      questionForTeacher: '',
    },
    quiz: {
      url: DEFAULT_WAYGROUND_URL,
      code: '',
      readinessChecks: {
        watchedVideo: false,
        exploredData: false,
        completedMissions: false,
      },
    },
  };
}
