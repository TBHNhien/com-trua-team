import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bug,
  Building2,
  CheckCircle2,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  User,
} from 'lucide-react';
import { api } from '../api';
import type { AuthUser } from '../types';
import { detectClientEnvironment } from '../utils';

interface AuthScreenProps {
  userCount: number;
  emailConfigured: boolean;
  onAuthenticated: (user: AuthUser) => void;
}

type AuthMode = 'login' | 'register' | 'forgot' | 'reset';

export function AuthScreen({ userCount, emailConfigured, onAuthenticated }: AuthScreenProps) {
  const [mode, setMode] = useState<AuthMode>(() => (userCount === 0 ? 'register' : 'login'));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [department, setDepartment] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  // Quick feedback modal on login screen
  const [showBugModal, setShowBugModal] = useState(false);
  const [bugTitle, setBugTitle] = useState('');
  const [bugDesc, setBugDesc] = useState('');
  const [bugSending, setBugSending] = useState(false);

  // Tự động nhận ?reset_token=...&email=... khi người dùng bấm link từ email
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const tok = sp.get('reset_token');
    const em = sp.get('email');
    if (tok) {
      setResetToken(tok);
      if (em) setEmail(em);
      setMode('reset');
      setInfoMsg('Đã nhận liên kết đặt lại mật khẩu từ email. Hãy nhập mật khẩu mới bên dưới.');
    }
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMsg('');
    setSubmitting(true);
    try {
      const res = await api.login({ email, password });
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đăng nhập thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMsg('');
    setSubmitting(true);
    try {
      const res = await api.register({ email, full_name: fullName, password, department });
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đăng ký thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMsg('');
    setSubmitting(true);
    try {
      const res = await api.forgotPassword(email);
      setInfoMsg(res.message);
      setMode('reset');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không gửi được yêu cầu quên mật khẩu');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMsg('');
    setSubmitting(true);
    try {
      const res = await api.resetPassword(
        resetToken
          ? { token: resetToken, new_password: newPassword }
          : { email, code: resetCode, new_password: newPassword }
      );
      setInfoMsg(res.message);
      setPassword('');
      setNewPassword('');
      setResetCode('');
      setResetToken('');
      window.history.replaceState({}, '', window.location.pathname);
      setMode('login');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đặt lại mật khẩu thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitLoginBug = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bugTitle.trim() || !bugDesc.trim()) return;
    setBugSending(true);
    try {
      const env = detectClientEnvironment();
      await api.submitFeedback({
        screen_name: 'Trang Đăng nhập / Quên mật khẩu',
        category: 'Lỗi đăng nhập',
        severity: 'Cao',
        title: bugTitle.trim(),
        description: bugDesc.trim(),
        browser_info: env.browser,
        os_info: env.os,
        viewport_info: env.viewport,
        page_url: env.url,
        contact_email: email,
      });
      setBugTitle('');
      setBugDesc('');
      setShowBugModal(false);
      setInfoMsg('Đã gửi báo lỗi tới Admin! Cảm ơn bạn đã phản hồi.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không gửi được báo lỗi');
    } finally {
      setBugSending(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-orange-50 via-stone-50 to-amber-50/70 px-4 py-10">
      <div className="w-full max-w-md">
        {/* Brand */}
        <div className="mb-6 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-500 to-amber-500 text-3xl shadow-lg shadow-orange-500/25">
            🍱
          </div>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-stone-900">
            Cơm Trưa Team
          </h1>
          <p className="mt-1 text-sm text-stone-500">
            Đăng nhập bằng email công ty để đặt cơm & xem lịch sử
          </p>
        </div>

        {/* First-time Admin notice */}
        {userCount === 0 && (
          <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <div>
              <p className="font-bold">Thiết lập hệ thống lần đầu</p>
              <p className="mt-0.5 text-emerald-800">
                Tài khoản đầu tiên đăng ký sẽ tự động được cấp quyền <b>Admin (Quản trị viên)</b> để
                quản lý thực đơn, phân quyền và xem nhật ký hệ thống.
              </p>
            </div>
          </div>
        )}

        {/* Main Card */}
        <div className="rounded-3xl border border-stone-200/80 bg-white p-6 shadow-xl shadow-stone-900/5">
          {(mode === 'login' || mode === 'register') && (
            <div className="mb-5 flex rounded-2xl bg-stone-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
                className={`flex-1 rounded-xl py-2 text-sm font-bold transition ${
                  mode === 'login' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-500 hover:text-stone-800'
                }`}
              >
                Đăng nhập
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError('');
                }}
                className={`flex-1 rounded-xl py-2 text-sm font-bold transition ${
                  mode === 'register' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-500 hover:text-stone-800'
                }`}
              >
                Tạo tài khoản
              </button>
            </div>
          )}

          {error && (
            <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
              ⚠️ {error}
            </div>
          )}

          {infoMsg && (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>{infoMsg}</span>
            </div>
          )}

          {/* LOGIN FORM */}
          {mode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-bold text-stone-700">Email</label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="ten.ban@congty.com"
                    className="w-full rounded-xl border border-stone-200 py-2.5 pl-10 pr-3.5 text-sm outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-100"
                    autoFocus
                  />
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="text-xs font-bold text-stone-700">Mật khẩu</label>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('forgot');
                      setError('');
                      setInfoMsg('');
                    }}
                    className="text-xs font-semibold text-orange-600 hover:underline"
                  >
                    Quên mật khẩu?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-stone-200 py-2.5 pl-10 pr-3.5 text-sm outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-100"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-orange-500 py-3 text-sm font-bold text-white shadow-md shadow-orange-500/20 transition hover:bg-orange-600 disabled:opacity-50"
              >
                {submitting ? 'Đang đăng nhập...' : 'Đăng nhập bằng Email'}
              </button>
            </form>
          )}

          {/* REGISTER FORM */}
          {mode === 'register' && (
            <form onSubmit={handleRegister} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-bold text-stone-700">Họ và tên *</label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="VD: Nguyễn Minh Anh"
                    className="w-full rounded-xl border border-stone-200 py-2.5 pl-10 pr-3.5 text-sm outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100"
                    autoFocus
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-stone-700">Email công ty *</label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="ten.ban@congty.com"
                    className="w-full rounded-xl border border-stone-200 py-2.5 pl-10 pr-3.5 text-sm outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-stone-700">Phòng ban (tùy chọn)</label>
                <div className="relative">
                  <Building2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                  <input
                    type="text"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="VD: Kỹ thuật, Kế toán, Marketing..."
                    className="w-full rounded-xl border border-stone-200 py-2.5 pl-10 pr-3.5 text-sm outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-stone-700">Mật khẩu (tối thiểu 6 ký tự) *</label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Nhập mật khẩu"
                    className="w-full rounded-xl border border-stone-200 py-2.5 pl-10 pr-3.5 text-sm outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-orange-500 py-3 text-sm font-bold text-white shadow-md shadow-orange-500/20 transition hover:bg-orange-600 disabled:opacity-50"
              >
                {submitting
                  ? 'Đang tạo tài khoản...'
                  : userCount === 0
                  ? 'Đăng ký tài khoản Admin đầu tiên'
                  : 'Đăng ký & Vào đặt cơm'}
              </button>
            </form>
          )}

          {/* FORGOT PASSWORD FORM */}
          {mode === 'forgot' && (
            <form onSubmit={handleForgot} className="space-y-4">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-stone-500 hover:text-stone-900"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Quay lại đăng nhập
              </button>
              <div>
                <h2 className="text-lg font-extrabold text-stone-900">Quên mật khẩu?</h2>
                <p className="mt-1 text-xs text-stone-500">
                  {emailConfigured
                    ? 'Nhập email đã đăng ký, hệ thống sẽ gửi mã 6 số & link đặt lại mật khẩu vào hộp thư của bạn.'
                    : 'Nhập email đã đăng ký để tạo mã đặt lại mật khẩu (có hiệu lực 30 phút). Nếu chưa gắn gửi mail Resend, Admin sẽ xem được mã hỗ trợ trong mục Quản trị.'}
                </p>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-stone-700">Email của bạn</label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="ten.ban@congty.com"
                    className="w-full rounded-xl border border-stone-200 py-2.5 pl-10 pr-3.5 text-sm outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100"
                    autoFocus
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-stone-900 py-3 text-sm font-bold text-white transition hover:bg-stone-800 disabled:opacity-50"
              >
                {submitting ? 'Đang gửi yêu cầu...' : 'Gửi mã đặt lại mật khẩu'}
              </button>
            </form>
          )}

          {/* RESET PASSWORD FORM */}
          {mode === 'reset' && (
            <form onSubmit={handleReset} className="space-y-4">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                  setResetToken('');
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-stone-500 hover:text-stone-900"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Quay lại đăng nhập
              </button>

              <div>
                <h2 className="text-lg font-extrabold text-stone-900">Đặt lại mật khẩu mới</h2>
                <p className="mt-1 text-xs text-stone-500">
                  Nhập mã xác nhận 6 số đã gửi về email (hoặc từ Admin) và mật khẩu mới.
                </p>
              </div>

              {!resetToken && (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-stone-700">Email</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm outline-none focus:border-orange-500"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-stone-700">Mã xác nhận 6 số</label>
                    <div className="relative">
                      <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                      <input
                        type="text"
                        required
                        maxLength={6}
                        value={resetCode}
                        onChange={(e) => setResetCode(e.target.value)}
                        placeholder="VD: 482910"
                        className="w-full rounded-xl border border-stone-200 py-2.5 pl-10 pr-3.5 text-sm font-bold tracking-widest outline-none focus:border-orange-500"
                      />
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="mb-1 block text-xs font-bold text-stone-700">Mật khẩu mới (tối thiểu 6 ký tự)</label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Nhập mật khẩu mới"
                    className="w-full rounded-xl border border-stone-200 py-2.5 pl-10 pr-3.5 text-sm outline-none focus:border-orange-500"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-orange-500 py-3 text-sm font-bold text-white transition hover:bg-orange-600 disabled:opacity-50"
              >
                {submitting ? 'Đang cập nhật...' : 'Xác nhận đổi mật khẩu'}
              </button>
            </form>
          )}
        </div>

        {/* Report login bug link */}
        <div className="mt-4 text-center">
          <button
            type="button"
            onClick={() => setShowBugModal(true)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-500 transition hover:text-orange-600"
          >
            <Bug className="h-3.5 w-3.5" />
            Gặp lỗi không đăng nhập được? Gửi báo lỗi (Feedback)
          </button>
        </div>
      </div>

      {/* Quick bug modal on Login screen */}
      {showBugModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/50 p-4 backdrop-blur-xs"
          onClick={() => setShowBugModal(false)}
        >
          <form
            onSubmit={handleSubmitLoginBug}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-3 rounded-3xl bg-white p-5 shadow-2xl"
          >
            <h3 className="text-base font-extrabold text-stone-900">🐞 Báo lỗi màn hình Đăng nhập</h3>
            <p className="text-xs text-stone-500">
              Hệ thống sẽ tự đính kèm thông tin trình duyệt và hệ điều hành của bạn để Admin xử lý nhanh.
            </p>
            <input
              type="text"
              required
              value={bugTitle}
              onChange={(e) => setBugTitle(e.target.value)}
              placeholder="Tiêu đề lỗi (VD: Không nhận được mail quên mật khẩu)"
              className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm outline-none focus:border-orange-500"
            />
            <textarea
              required
              rows={3}
              value={bugDesc}
              onChange={(e) => setBugDesc(e.target.value)}
              placeholder="Mô tả chi tiết lỗi bạn gặp phải..."
              className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm outline-none focus:border-orange-500"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowBugModal(false)}
                className="rounded-xl border border-stone-200 px-4 py-2 text-xs font-bold text-stone-600"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={bugSending}
                className="rounded-xl bg-orange-500 px-4 py-2 text-xs font-bold text-white hover:bg-orange-600 disabled:opacity-50"
              >
                {bugSending ? 'Đang gửi...' : 'Gửi báo lỗi'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
