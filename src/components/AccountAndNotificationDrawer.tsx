import React from 'react';
import {
  Bell,
  CheckCheck,
  KeyRound,
  LogIn,
  LogOut,
  Moon,
  Shield,
  Sun,
  UserCheck,
  X,
} from 'lucide-react';
import {
  Member,
  NotificationPrefs,
  PushNotification,
} from '../types';
import { formatDateTimeVN, getRoleLabel } from '../utils/format';

interface AccountAndNotificationDrawerProps {
  open: boolean;
  onClose: () => void;
  currentUser: Member;
  members: Member[];
  notifications: PushNotification[];
  prefs: NotificationPrefs;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onSwitchMember: (memberId: string) => void;
  onOpenLoginModal: () => void;
  onOpenChangePassword: () => void;
  onLogoutToGuest: () => void;
  onMarkAllRead: () => void;
  onClickNotification: (n: PushNotification) => void;
  onUpdatePrefs: (next: NotificationPrefs) => void;
  onRequestBrowserPush: () => void;
  onSendTestPush: () => void;
}

export const AccountAndNotificationDrawer: React.FC<
  AccountAndNotificationDrawerProps
> = ({
  open,
  onClose,
  currentUser,
  members,
  notifications,
  prefs,
  theme,
  onToggleTheme,
  onSwitchMember,
  onOpenLoginModal,
  onOpenChangePassword,
  onLogoutToGuest,
  onMarkAllRead,
  onClickNotification,
  onUpdatePrefs,
  onRequestBrowserPush,
  onSendTestPush,
}) => {
  if (!open) return null;

  const userNotifications = notifications.filter(
    (n) => n.userId === currentUser.id || currentUser.role === 'admin'
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 dark:bg-black/75 backdrop-blur-[2px] flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Tài khoản và Thông báo cá nhân hóa"
    >
      <div className="bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 w-full max-w-md h-full overflow-y-auto flex flex-col">
        <div className="sticky top-0 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-5 py-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Hồ sơ thành viên & Thông báo</p>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              {currentUser.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng bảng tài khoản"
            className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-6 flex-1">
          {/* Theme Switcher Row */}
          <div className="flex items-center justify-between bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 text-xs">
            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200 font-semibold">
              {theme === 'dark' ? (
                <Moon className="w-4 h-4 text-blue-400" aria-hidden="true" />
              ) : (
                <Sun className="w-4 h-4 text-amber-600" aria-hidden="true" />
              )}
              <span>Giao diện hiển thị</span>
            </div>
            <button
              type="button"
              onClick={onToggleTheme}
              className="px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 font-semibold rounded-lg cursor-pointer transition-colors"
            >
              {theme === 'dark' ? 'Đang bật: Tối' : 'Đang bật: Sáng'}
            </button>
          </div>

          {/* Active Member Info */}
          <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-500 dark:text-slate-400">Vai trò hiện tại</span>
              <span className="font-semibold text-blue-700 dark:text-blue-400">
                {getRoleLabel(currentUser.role)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500 dark:text-slate-400">Email bảo mật</span>
              <span className="font-medium text-slate-900 dark:text-slate-100">{currentUser.email}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500 dark:text-slate-400">Mã giới thiệu Affiliate</span>
              <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                {currentUser.affiliateCode}
              </span>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800">
              <span className="text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                <Shield className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                <span>Bảo vệ dữ liệu cá nhân</span>
              </span>
              <span className="text-emerald-700 dark:text-emerald-400 font-medium">Mã hóa TLS / PII</span>
            </div>
            <div className="pt-2.5 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenChangePassword();
                }}
                className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 font-semibold rounded-lg cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" aria-hidden="true" />
                <span>Đổi mật khẩu</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenLoginModal();
                }}
                className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 font-semibold rounded-lg cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" aria-hidden="true" />
                <span>Đổi tài khoản</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onLogoutToGuest();
                }}
                className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 bg-white dark:bg-slate-900 border border-red-200 dark:border-red-900/70 hover:bg-red-50 dark:hover:bg-red-950/40 text-red-700 dark:text-red-400 font-semibold rounded-lg cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Đăng xuất</span>
              </button>
            </div>
          </div>

          {/* Quick Account Switcher */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              Chuyển nhanh tài khoản trải nghiệm
            </h3>
            <div className="grid grid-cols-1 gap-2">
              {members.map((m) => {
                const active = m.id === currentUser.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      onSwitchMember(m.id);
                    }}
                    className={`w-full text-left px-3.5 py-2.5 rounded-lg border text-xs flex items-center justify-between cursor-pointer transition-colors ${
                      active
                        ? 'border-blue-700 dark:border-blue-500 bg-blue-50/70 dark:bg-blue-950/50 text-slate-900 dark:text-white'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <div>
                      <p className="font-semibold text-slate-900 dark:text-slate-100">{m.name}</p>
                      <p className="text-slate-500 dark:text-slate-400">{getRoleLabel(m.role)} · {m.email}</p>
                    </div>
                    {active && <UserCheck className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Personalized Push Notification Preferences */}
          <div className="border-t border-slate-200 dark:border-slate-800 pt-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <Bell className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" aria-hidden="true" />
                <span>Thông báo đẩy cá nhân hóa</span>
              </h3>
              <button
                type="button"
                onClick={onSendTestPush}
                className="text-xs text-blue-700 dark:text-blue-400 hover:underline font-semibold cursor-pointer"
              >
                Gửi thử thông báo
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <button
                type="button"
                onClick={onRequestBrowserPush}
                className="w-full py-2 px-3 bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white font-semibold rounded-lg cursor-pointer"
              >
                {prefs.browserPushEnabled
                  ? 'Đã bật thông báo đẩy trình duyệt'
                  : 'Cho phép nhận thông báo đẩy trình duyệt'}
              </button>

              <label className="flex items-center justify-between py-1.5 cursor-pointer">
                <span className="text-slate-700 dark:text-slate-300">Nhắc nhở tiến độ học tập hàng tuần</span>
                <input
                  type="checkbox"
                  checked={prefs.learningReminders}
                  onChange={(e) =>
                    onUpdatePrefs({ ...prefs, learningReminders: e.target.checked })
                  }
                  className="accent-blue-700 dark:accent-blue-500"
                />
              </label>
              <label className="flex items-center justify-between py-1.5 cursor-pointer">
                <span className="text-slate-700 dark:text-slate-300">Biên lai thanh toán & Hóa đơn VAT</span>
                <input
                  type="checkbox"
                  checked={prefs.invoiceAlerts}
                  onChange={(e) =>
                    onUpdatePrefs({ ...prefs, invoiceAlerts: e.target.checked })
                  }
                  className="accent-blue-700 dark:accent-blue-500"
                />
              </label>
              <label className="flex items-center justify-between py-1.5 cursor-pointer">
                <span className="text-slate-700 dark:text-slate-300">Biến động điểm & hoa hồng Affiliate</span>
                <input
                  type="checkbox"
                  checked={prefs.affiliateAlerts}
                  onChange={(e) =>
                    onUpdatePrefs({ ...prefs, affiliateAlerts: e.target.checked })
                  }
                  className="accent-blue-700 dark:accent-blue-500"
                />
              </label>
            </div>
          </div>

          {/* Notification Inbox */}
          <div className="border-t border-slate-200 dark:border-slate-800 pt-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Hộp thư thông báo ({userNotifications.length})
              </h3>
              <button
                type="button"
                onClick={onMarkAllRead}
                className="inline-flex items-center gap-1 text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Đánh dấu đã đọc</span>
              </button>
            </div>

            {userNotifications.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">Chưa có thông báo mới.</p>
            ) : (
              <div className="space-y-2">
                {userNotifications.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => {
                      onClickNotification(n);
                      onClose();
                    }}
                    className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                      n.read
                        ? 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                        : 'border-blue-200 dark:border-blue-800/80 bg-blue-50/50 dark:bg-blue-950/40'
                    }`}
                  >
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">{n.title}</p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                      {n.body}
                    </p>
                    <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1 tabular-nums">
                      {formatDateTimeVN(n.createdAt)}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
