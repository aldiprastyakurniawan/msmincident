import { useState } from 'react';
import { ShieldCheck, Lock } from 'lucide-react';
import { loginAccount, setupAdminAccount } from '../api';
import { COMPANY_LOGO_SRC } from '../constants';
import type { AuthStatusResponse } from '../types';

interface LoginViewProps {
  authStatus: AuthStatusResponse;
  onAuthenticated: (token: string, username: string) => void;
  onToast: (msg: string) => void;
}

export function LoginView({ authStatus, onAuthenticated, onToast }: LoginViewProps) {
  const [username, setUsername] = useState(authStatus.defaultUsername || 'msm');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    if (authStatus.needsSetup) {
      if (password.length < 8) {
        onToast('Password minimal 8 karakter.');
        return;
      }
      if (password !== confirmPassword) {
        onToast('Konfirmasi password tidak sama.');
        return;
      }
      setSubmitting(true);
      try {
        const res = await setupAdminAccount(username.trim(), password);
        onAuthenticated(res.token, res.username);
        onToast('Akun admin berhasil diaktifkan untuk seluruh komputer.');
      } catch (err) {
        onToast(err instanceof Error ? err.message : 'Gagal mengaktifkan akun.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    setSubmitting(true);
    try {
      const res = await loginAccount(username.trim(), password);
      onAuthenticated(res.token, res.username);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Username atau password tidak sesuai.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen grid place-items-center p-5 bg-[radial-gradient(circle_at_15%_15%,#3978c5_0,#153765_42%,#0c1e3c_100%)]">
      <div className="bg-white rounded-2xl p-8 w-full max-w-[430px] shadow-[0_25px_80px_rgba(6,21,45,0.45)] border border-white/10">
        <div className="flex items-center gap-3.5">
          <div className="w-[72px] h-[46px] rounded-lg bg-white border border-slate-200 p-1 flex items-center justify-center shrink-0 overflow-hidden">
            <img
              src={COMPANY_LOGO_SRC}
              alt="Logo PT Meta Sedaya Mineral"
              className="w-full h-full object-contain"
              referrerPolicy="no-referrer"
            />
          </div>
          <div className="w-11 h-11 rounded-xl bg-[#e8f1ff] text-[#2463b5] grid place-items-center shrink-0">
            {authStatus.needsSetup ? <ShieldCheck className="w-6 h-6" /> : <Lock className="w-5 h-5" />}
          </div>
        </div>

        <h1 className="text-[22px] font-extrabold text-[#17243a] mt-5 mb-1 tracking-tight">
          {authStatus.needsSetup ? 'Aktivasi Akun Workspace' : 'Incident Management'}
        </h1>
        <p className="text-[#6b7890] text-[13px] leading-relaxed">
          {authStatus.needsSetup
            ? 'Buat kredensial akses pertama untuk server sinkronisasi MSM. Komputer lain akan masuk menggunakan kredensial ini.'
            : 'MSM · Site BPN & KPI · Sistem pencatatan dan pemantauan insiden tersinkronisasi antar komputer'}
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          <div>
            <label className="block text-[11px] font-bold text-[#46546b] tracking-wide mb-1.5">
              Username
            </label>
            <input
              type="text"
              autoComplete="username"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full border border-[#d8e0eb] rounded-lg px-3 py-2.5 text-sm bg-white text-[#17243a] outline-none focus:border-[#5b8ed2] focus:ring-2 focus:ring-[#2463b5]/15"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-[#46546b] tracking-wide mb-1.5">
              {authStatus.needsSetup ? 'Password Baru (min. 8 karakter)' : 'Password'}
            </label>
            <input
              type="password"
              autoComplete={authStatus.needsSetup ? 'new-password' : 'current-password'}
              required
              minLength={authStatus.needsSetup ? 8 : undefined}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full border border-[#d8e0eb] rounded-lg px-3 py-2.5 text-sm bg-white text-[#17243a] outline-none focus:border-[#5b8ed2] focus:ring-2 focus:ring-[#2463b5]/15"
            />
          </div>

          {authStatus.needsSetup && (
            <div>
              <label className="block text-[11px] font-bold text-[#46546b] tracking-wide mb-1.5">
                Konfirmasi Password
              </label>
              <input
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full border border-[#d8e0eb] rounded-lg px-3 py-2.5 text-sm bg-white text-[#17243a] outline-none focus:border-[#5b8ed2] focus:ring-2 focus:ring-[#2463b5]/15"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full mt-2 bg-[#2463b5] hover:bg-[#1e549b] disabled:opacity-60 text-white font-semibold text-sm py-3 px-4 rounded-lg transition-colors cursor-pointer"
          >
            {submitting
              ? 'Memproses...'
              : authStatus.needsSetup
                ? 'Aktifkan & Masuk Dashboard'
                : 'Masuk ke Dashboard'}
          </button>
        </form>

        <p className="text-[11px] text-[#8792a5] mt-4 leading-relaxed">
          {authStatus.needsSetup
            ? 'Setelah aktif, Anda dapat mengubah username/password kapan saja di menu Pengaturan Akun.'
            : 'Seluruh perubahan data di komputer ini otomatis tersinkron ke komputer lain yang terhubung.'}
        </p>
      </div>
    </div>
  );
}
