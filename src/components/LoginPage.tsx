import { useState } from 'react';
import {
  BarChart3,
  Eye,
  EyeOff,
  GraduationCap,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import {
  signInAnonymously,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import {
  auth,
  db,
  TEACHER_EMAIL,
  TEACHER_USERNAME_DOMAIN,
} from '../firebase';

export const CLASS_OPTIONS = [
  'VIII A',
  'VIII B',
  'VIII C',
  'VIII D',
  'VIII E',
  'VIII F',
  'VIII G',
  'VIII H',
] as const;

interface LoginPageProps {
  initialStudentName?: string;
  initialStudentClass?: string;
  onStudentLoginSuccess: (studentName: string, className: string) => void;
  onTeacherLoginSuccess: () => void;
}

type RoleTab = 'student' | 'teacher';

function formatAuthError(code: string, role: RoleTab): string {
  if (code === 'auth/operation-not-allowed') {
    return role === 'student'
      ? 'Login siswa belum diaktifkan di Firebase. Minta guru mengaktifkan metode Anonymous di menu Authentication Firebase Console.'
      : 'Login username/password guru belum diaktifkan di Firebase. Aktifkan metode Email/Password di menu Authentication Firebase Console.';
  }
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/user-not-found' ||
    code === 'auth/wrong-password'
  ) {
    return 'Username atau kata sandi salah. Pastikan akun guru sudah dibuat di Firebase Console.';
  }
  if (code === 'auth/invalid-email') {
    return 'Format username guru tidak valid.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Terlalu banyak percobaan masuk. Tunggu beberapa saat lalu coba lagi.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Koneksi internet bermasalah. Periksa jaringan lalu coba lagi.';
  }
  return role === 'student'
    ? 'Gagal masuk sebagai siswa. Coba ulangi beberapa saat lagi.'
    : 'Gagal masuk sebagai guru. Periksa kembali data akunmu.';
}

export function LoginPage({
  initialStudentName = '',
  initialStudentClass = '',
  onStudentLoginSuccess,
  onTeacherLoginSuccess,
}: LoginPageProps) {
  const [role, setRole] = useState<RoleTab>('student');
  const [studentName, setStudentName] = useState(initialStudentName);
  const [studentClass, setStudentClass] = useState(initialStudentClass);

  const [teacherUsername, setTeacherUsername] = useState('');
  const [teacherPassword, setTeacherPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleStudentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedName = studentName.trim().slice(0, 60);
    const cleanedClass = studentClass.trim().slice(0, 20);
    if (!cleanedName) {
      setErrorMsg('Tuliskan nama lengkapmu terlebih dahulu.');
      return;
    }
    if (!cleanedClass) {
      setErrorMsg('Pilih kelasmu terlebih dahulu.');
      return;
    }

    setErrorMsg('');
    setSubmitting(true);
    try {
      await signInAnonymously(auth);
      onStudentLoginSuccess(cleanedName, cleanedClass);
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: unknown }).code)
          : '';
      setErrorMsg(formatAuthError(code, 'student'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleTeacherSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const rawUser = teacherUsername.trim().toLowerCase().replace(/\s+/g, '');
    if (!rawUser) {
      setErrorMsg('Masukkan username guru.');
      return;
    }
    if (!teacherPassword) {
      setErrorMsg('Masukkan kata sandi guru.');
      return;
    }

    const internalAccount = rawUser.includes('@')
      ? rawUser
      : `${rawUser}@${TEACHER_USERNAME_DOMAIN}`;

    setErrorMsg('');
    setSubmitting(true);
    try {
      const credential = await signInWithEmailAndPassword(
        auth,
        internalAccount,
        teacherPassword
      );
      const user = credential.user;
      let allowed =
        Boolean(user.emailVerified) &&
        user.email?.toLowerCase() === TEACHER_EMAIL.toLowerCase();

      if (!allowed) {
        try {
          const adminDoc = await getDoc(doc(db, 'admins', user.uid));
          allowed = adminDoc.exists();
        } catch {
          allowed = false;
        }
      }

      if (!allowed) {
        await signOut(auth);
        setErrorMsg(
          `Akun ini berhasil masuk tetapi belum terdaftar sebagai Guru. Tambahkan dokumen /admins/${user.uid} dengan field role = "admin" di Firebase Console.`
        );
        return;
      }

      onTeacherLoginSuccess();
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: unknown }).code)
          : '';
      setErrorMsg(formatAuthError(code, 'teacher'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#EAF3FC] bg-math-dots flex flex-col justify-center items-center px-4 py-10">
      <div className="w-full max-w-md space-y-6 animate-panel-in">
        {/* Brand Heading */}
        <div className="text-center space-y-2.5">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-[#1B5E9A] text-white shadow-sm">
            <BarChart3 className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h1 className="font-display text-3xl font-bold tracking-tight text-[#132338]">
              SINAU PRABHA
            </h1>
            <p className="text-sm text-[#455870]">
              Statistika Kelas VIII SMP · Pilih peran untuk mulai belajar
            </p>
          </div>
        </div>

        {/* Login Card */}
        <div className="bg-white border border-[#C2D6EA] rounded-2xl overflow-hidden shadow-sm">
          {/* Role Selector Tabs */}
          <div
            className="grid grid-cols-2 border-b border-[#C2D6EA] bg-[#DCEAF8]/50 p-1.5 gap-1.5"
            role="tablist"
            aria-label="Pilih peran masuk"
          >
            <button
              type="button"
              role="tab"
              aria-selected={role === 'student'}
              onClick={() => {
                setRole('student');
                setErrorMsg('');
              }}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-sm font-semibold transition-colors cursor-pointer min-h-[44px] ${
                role === 'student'
                  ? 'bg-[#1B5E9A] text-white shadow-sm'
                  : 'text-[#455870] hover:bg-white/80 hover:text-[#132338]'
              }`}
            >
              <GraduationCap className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Siswa</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={role === 'teacher'}
              onClick={() => {
                setRole('teacher');
                setErrorMsg('');
              }}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-sm font-semibold transition-colors cursor-pointer min-h-[44px] ${
                role === 'teacher'
                  ? 'bg-[#1B5E9A] text-white shadow-sm'
                  : 'text-[#455870] hover:bg-white/80 hover:text-[#132338]'
              }`}
            >
              <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Guru</span>
            </button>
          </div>

          <div className="p-6">
            {role === 'student' ? (
              <form onSubmit={handleStudentSubmit} className="space-y-4">
                <div className="space-y-1">
                  <h2 className="font-display text-lg font-bold text-[#132338]">
                    Masuk sebagai Siswa
                  </h2>
                  <p className="text-xs text-[#455870] leading-relaxed">
                    Cukup ketik namamu — tidak perlu akun Google atau kata sandi.
                  </p>
                </div>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#132338]">
                    Nama Lengkap <span className="text-[#BA1A1A]">*</span>
                  </span>
                  <input
                    type="text"
                    value={studentName}
                    onChange={(e) => {
                      setStudentName(e.target.value);
                      if (errorMsg) setErrorMsg('');
                    }}
                    maxLength={60}
                    autoComplete="name"
                    className="w-full rounded-xl border border-[#C2D6EA] bg-[#DCEAF8] px-3.5 py-2.5 text-sm text-[#132338] focus:bg-white focus:border-[#1B5E9A] outline-none min-h-[44px]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#132338]">
                    Kelas <span className="text-[#BA1A1A]">*</span>
                  </span>
                  <select
                    value={studentClass}
                    onChange={(e) => {
                      setStudentClass(e.target.value);
                      if (errorMsg) setErrorMsg('');
                    }}
                    className="w-full rounded-xl border border-[#C2D6EA] bg-[#DCEAF8] px-3.5 py-2.5 text-sm text-[#132338] focus:bg-white focus:border-[#1B5E9A] outline-none min-h-[44px] cursor-pointer"
                  >
                    <option value="">-- Pilih Kelas --</option>
                    {CLASS_OPTIONS.map((cls) => (
                      <option key={cls} value={cls}>
                        Kelas {cls}
                      </option>
                    ))}
                  </select>
                </label>

                {errorMsg && (
                  <p
                    role="alert"
                    className="rounded-xl border border-[#BA1A1A]/30 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-[#BA1A1A] leading-relaxed"
                  >
                    {errorMsg}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#1B5E9A] hover:bg-[#2A72B5] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer min-h-[46px]"
                >
                  <UserCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{submitting ? 'Memasuki kelas...' : 'Masuk ke Kelas'}</span>
                </button>
              </form>
            ) : (
              <form onSubmit={handleTeacherSubmit} className="space-y-4">
                <div className="space-y-1">
                  <h2 className="font-display text-lg font-bold text-[#132338]">
                    Masuk sebagai Guru
                  </h2>
                  <p className="text-xs text-[#455870] leading-relaxed">
                    Pantau siswa online, buka/kunci Pertemuan 2, lihat kunci jawaban, dan nilai tugas siswa.
                  </p>
                </div>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#132338]">
                    Username
                  </span>
                  <input
                    type="text"
                    value={teacherUsername}
                    onChange={(e) => {
                      setTeacherUsername(e.target.value);
                      if (errorMsg) setErrorMsg('');
                    }}
                    autoComplete="username"
                    placeholder="Masukkan username"
                    className="w-full rounded-xl border border-[#C2D6EA] bg-[#DCEAF8] px-3.5 py-2.5 text-sm text-[#132338] focus:bg-white focus:border-[#1B5E9A] outline-none min-h-[44px]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#132338]">
                    Kata Sandi
                  </span>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={teacherPassword}
                      onChange={(e) => {
                        setTeacherPassword(e.target.value);
                        if (errorMsg) setErrorMsg('');
                      }}
                      autoComplete="current-password"
                      placeholder="Masukkan kata sandi"
                      className="w-full rounded-xl border border-[#C2D6EA] bg-[#DCEAF8] pl-3.5 pr-11 py-2.5 text-sm text-[#132338] focus:bg-white focus:border-[#1B5E9A] outline-none min-h-[44px]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={
                        showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'
                      }
                      className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg inline-flex items-center justify-center text-[#455870] hover:bg-white/70 cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </label>

                {errorMsg && (
                  <p
                    role="alert"
                    className="rounded-xl border border-[#BA1A1A]/30 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-[#BA1A1A] leading-relaxed"
                  >
                    {errorMsg}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#1B5E9A] hover:bg-[#2A72B5] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer min-h-[46px]"
                >
                  <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{submitting ? 'Memeriksa akun...' : 'Masuk Ruang Guru'}</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
