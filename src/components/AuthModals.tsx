import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogIn,
  Mail,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import { EmailDispatchLog, Member } from '../types';
import { formatDateTimeVN, getRoleLabel } from '../utils/format';
import { H2TLogo } from './H2TLogo';

interface LoginModalProps {
  open: boolean;
  initialEmail?: string;
  members: Member[];
  emailLogs: EmailDispatchLog[];
  onClose: () => void;
  onLoginWithCredentials: (
    email: string,
    password: string
  ) => Promise<{ ok: boolean; message: string; mustChangePassword?: boolean }>;
  onRequestTempPassword: (
    email: string
  ) => Promise<{ ok: boolean; message: string }>;
  onQuickSwitchMember: (memberId: string) => void;
  onGoToCatalog: () => void;
}

export const LoginModal: React.FC<LoginModalProps> = ({
  open,
  initialEmail,
  members,
  emailLogs,
  onClose,
  onLoginWithCredentials,
  onRequestTempPassword,
  onQuickSwitchMember,
  onGoToCatalog,
}) => {
  const [tab, setTab] = useState<'login' | 'inbox'>('login');
  const [email, setEmail] = useState(initialEmail || '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [inboxFilter, setInboxFilter] = useState('');

  useEffect(() => {
    if (open) {
      setTab('login');
      setEmail(initialEmail || '');
      setPassword('');
      setErrorMsg(null);
      setInfoMsg(null);
      setInboxFilter(initialEmail || '');
    }
  }, [open, initialEmail]);

  const credentialEmails = useMemo(() => {
    const q = inboxFilter.trim().toLowerCase();
    return emailLogs.filter((log) => {
      const matchesQuery =
        !q ||
        log.toEmail.toLowerCase().includes(q) ||
        log.subject.toLowerCase().includes(q) ||
        log.htmlBody.toLowerCase().includes(q);
      return matchesQuery;
    });
  }, [emailLogs, inboxFilter]);

  if (!open) return null;

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    if (!email.trim() || !password) {
      setErrorMsg('Vui lòng nhập đầy đủ Email và Mật khẩu.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await onLoginWithCredentials(email.trim(), password);
      if (!res.ok) {
        setErrorMsg(res.message);
      } else {
        onClose();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendTempPassword = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    if (!email.trim()) {
      setErrorMsg('Hãy nhập Email tài khoản đã đăng ký trước khi yêu cầu cấp mật khẩu tạm.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await onRequestTempPassword(email.trim());
      if (res.ok) {
        setInfoMsg(res.message);
        setInboxFilter(email.trim());
      } else {
        setErrorMsg(res.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 dark:bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="login-modal-title"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-xl w-full max-h-[92vh] overflow-y-auto">
        <div className="sticky top-0 z-10 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <H2TLogo size="xs" />
            <h2
              id="login-modal-title"
              className="font-display text-base font-bold text-slate-900 dark:text-white"
            >
              Đăng nhập tài khoản H2T
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ đăng nhập"
            className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sub-navigation Tabs */}
        <div className="px-6 pt-4 flex items-center gap-2 border-b border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setTab('login')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold border-b-2 -mb-px cursor-pointer transition-colors ${
              tab === 'login'
                ? 'border-blue-700 dark:border-blue-500 text-blue-700 dark:text-blue-400'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Đăng nhập Email</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('inbox')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold border-b-2 -mb-px cursor-pointer transition-colors ${
              tab === 'inbox'
                ? 'border-blue-700 dark:border-blue-500 text-blue-700 dark:text-blue-400'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <Mail className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Hộp thư Email đã gửi ({emailLogs.length})</span>
          </button>
        </div>

        {tab === 'login' ? (
          <div className="p-6 space-y-5">
            {/* Registration via Bank Transfer Guide */}
            <div className="bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/80 rounded-xl p-4 text-xs text-blue-950 dark:text-blue-100 space-y-1.5">
              <p className="font-semibold flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 shrink-0" aria-hidden="true" />
                <span>Chưa có tài khoản học viên?</span>
              </p>
              <p className="text-blue-900/90 dark:text-blue-200/90 leading-relaxed">
                Hệ thống tự động tạo tài khoản theo <strong>Email</strong> của bạn ngay khi hoàn tất chuyển khoản đăng ký khóa học và gửi mật khẩu tạm vào hộp thư Email để bạn đăng nhập &amp; đổi mật khẩu.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onGoToCatalog();
                }}
                className="text-blue-700 dark:text-blue-400 font-semibold hover:underline cursor-pointer"
              >
                Chọn khóa học để đăng ký ngay →
              </button>
            </div>

            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Email đăng nhập
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="hocvien@email.vn"
                  className="w-full px-3.5 py-2.5 min-h-[42px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-700 dark:focus:border-blue-500"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Mật khẩu
                  </label>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleSendTempPassword}
                    className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    Cấp mật khẩu tạm qua Email
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Nhập mật khẩu được gửi trong Email..."
                    className="w-full px-3.5 py-2.5 pr-10 min-h-[42px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-700 dark:focus:border-blue-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {errorMsg && (
                <div className="flex items-start gap-2 text-xs font-medium text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/70 rounded-lg px-3.5 py-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {infoMsg && (
                <div className="flex items-start justify-between gap-3 text-xs font-medium text-emerald-800 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 rounded-lg px-3.5 py-2.5">
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{infoMsg}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTab('inbox')}
                    className="font-semibold underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Mở Email
                  </button>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 min-h-[44px] bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
              >
                {submitting ? 'Đang kiểm tra...' : 'Đăng nhập'}
              </button>
            </form>

            {/* Quick Role Demo Access */}
            <div className="border-t border-slate-200 dark:border-slate-800 pt-4 space-y-2.5">
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                Hoặc truy cập nhanh tài khoản mẫu để kiểm thử hệ thống:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {members.slice(0, 6).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      onQuickSwitchMember(m.id);
                      onClose();
                    }}
                    className="text-left px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-600 bg-slate-50/70 dark:bg-slate-950/60 hover:bg-blue-50/50 dark:hover:bg-blue-950/30 transition-colors cursor-pointer flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {m.name}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {getRoleLabel(m.role)} · {m.email}
                      </p>
                    </div>
                    <UserCheck className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Kiểm tra Email chứa <strong>mật khẩu tạm</strong> &amp; <strong>mã học</strong> vừa được hệ thống gửi sau khi chuyển khoản.
              </p>
            </div>
            <input
              type="text"
              value={inboxFilter}
              onChange={(e) => setInboxFilter(e.target.value)}
              placeholder="Lọc theo email người nhận (ví dụ: hocvien@email.vn)..."
              className="w-full px-3.5 py-2 min-h-[40px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-700 dark:focus:border-blue-500"
            />
            <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
              {credentialEmails.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
                  Không tìm thấy email nào khớp bộ lọc.
                </p>
              ) : (
                credentialEmails.map((log) => (
                  <div
                    key={log.id}
                    className="border border-slate-200 dark:border-slate-800 rounded-xl p-4 bg-slate-50/60 dark:bg-slate-950/60 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                          {log.subject}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          Tới: <span className="font-mono text-slate-700 dark:text-slate-300">{log.toEmail}</span> ·{' '}
                          {formatDateTimeVN(log.sentAt)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setEmail(log.toEmail);
                          setTab('login');
                        }}
                        className="px-2.5 py-1 bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-[11px] font-semibold rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Dùng email này
                      </button>
                    </div>
                    <pre className="whitespace-pre-wrap font-sans text-xs text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3 leading-relaxed select-all">
                      {log.htmlBody}
                    </pre>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

interface ChangePasswordModalProps {
  open: boolean;
  currentUser: Member;
  forced: boolean;
  onClose: () => void;
  onSubmitPasswordChange: (payload: {
    currentPassword?: string;
    newPassword: string;
  }) => Promise<{ ok: boolean; message: string }>;
  onLogoutToGuest?: () => void;
}

export const ChangePasswordModal: React.FC<ChangePasswordModalProps> = ({
  open,
  currentUser,
  forced,
  onClose,
  onSubmitPasswordChange,
  onLogoutToGuest,
}) => {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setErrorMsg(null);
    }
  }, [open, currentUser.id]);

  if (!open || currentUser.role === 'guest') return null;

  const requireCurrentPassword = !forced && Boolean(currentUser.passwordHash);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (newPassword.length < 6) {
      setErrorMsg('Mật khẩu mới cần có ít nhất 6 ký tự.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('Mật khẩu nhập lại không khớp.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await onSubmitPasswordChange({
        currentPassword: requireCurrentPassword ? currentPassword : undefined,
        newPassword,
      });
      if (!res.ok) {
        setErrorMsg(res.message);
      } else {
        onClose();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 dark:bg-black/80 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="change-password-title"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-blue-700 dark:text-blue-400" aria-hidden="true" />
            <h2
              id="change-password-title"
              className="font-display text-base font-bold text-slate-900 dark:text-white"
            >
              {forced ? 'Đổi mật khẩu sau khi đăng nhập lần đầu' : 'Đổi mật khẩu tài khoản'}
            </h2>
          </div>
          {!forced && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng cửa sổ đổi mật khẩu"
              className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white rounded-lg cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {forced ? (
            <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 rounded-xl p-3.5 text-xs text-amber-950 dark:text-amber-100 leading-relaxed">
              Xin chào <strong>{currentUser.name}</strong> ({currentUser.email}). Bạn vừa đăng nhập bằng mật khẩu tạm được gửi qua Email. Vui lòng đặt mật khẩu mới để bảo mật tài khoản học tập trước khi tiếp tục.
            </div>
          ) : (
            <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
              <span>Tài khoản: <strong className="text-slate-900 dark:text-slate-100">{currentUser.email}</strong></span>
            </div>
          )}

          {requireCurrentPassword && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Mật khẩu hiện tại
              </label>
              <input
                type={showPasswords ? 'text' : 'password'}
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Nhập mật khẩu hiện tại..."
                className="w-full px-3.5 py-2.5 min-h-[42px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-700 dark:focus:border-blue-500"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Mật khẩu mới (tối thiểu 6 ký tự)
            </label>
            <input
              type={showPasswords ? 'text' : 'password'}
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Nhập mật khẩu mới..."
              className="w-full px-3.5 py-2.5 min-h-[42px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-700 dark:focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Xác nhận mật khẩu mới
            </label>
            <input
              type={showPasswords ? 'text' : 'password'}
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Nhập lại mật khẩu mới..."
              className="w-full px-3.5 py-2.5 min-h-[42px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-700 dark:focus:border-blue-500"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
            <input
              type="checkbox"
              checked={showPasswords}
              onChange={(e) => setShowPasswords(e.target.checked)}
              className="accent-blue-700 dark:accent-blue-500"
            />
            <span>Hiển thị mật khẩu</span>
          </label>

          {errorMsg && (
            <p className="text-xs font-medium text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/70 rounded-lg px-3 py-2">
              {errorMsg}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
            {forced && onLogoutToGuest && (
              <button
                type="button"
                onClick={onLogoutToGuest}
                className="px-4 py-2.5 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                Đăng xuất về Khách
              </button>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 min-h-[42px] bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-semibold rounded-lg cursor-pointer"
            >
              {submitting ? 'Đang cập nhật...' : 'Lưu mật khẩu mới'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
