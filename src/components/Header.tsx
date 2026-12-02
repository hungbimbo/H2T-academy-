import React from 'react';
import {
  BookOpen,
  Briefcase,
  CreditCard,
  GraduationCap,
  LayoutDashboard,
  LogIn,
  Moon,
  ShieldCheck,
  Sun,
  User,
} from 'lucide-react';
import { Member, UserRole, ViewTab } from '../types';
import { getRoleLabel } from '../utils/format';
import { H2TLogo } from './H2TLogo';

interface HeaderProps {
  activeView: ViewTab;
  onSelectView: (view: ViewTab) => void;
  currentUser: Member;
  unreadNotifications: number;
  onOpenAccountDrawer: () => void;
  onOpenLoginModal: () => void;
}

const NAV_ITEMS: { id: ViewTab; label: string }[] = [
  { id: 'catalog', label: 'Khóa học' },
  { id: 'classroom', label: 'Phòng học' },
  { id: 'affiliate', label: 'Affiliate' },
  { id: 'transactions', label: 'Giao dịch' },
  { id: 'admin', label: 'Quản trị' },
];

export const Header: React.FC<HeaderProps> = ({
  activeView,
  onSelectView,
  currentUser,
  unreadNotifications,
  onOpenAccountDrawer,
  onOpenLoginModal,
}) => {
  return (
    <>
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border-b border-slate-200 dark:border-slate-800 no-print transition-colors duration-150">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: H2T Brand Mark */}
          <button
            type="button"
            onClick={() => onSelectView('catalog')}
            aria-label="Trang chủ thương hiệu H2T"
            className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 dark:focus-visible:ring-blue-400 rounded"
          >
            <H2TLogo size="sm" />
          </button>

          {/* Zone 2: 5 concise single-line text navigation links */}
          <nav
            aria-label="Điều hướng chính"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-400"
          >
            {NAV_ITEMS.map((item) => {
              const isActive =
                activeView === item.id ||
                (item.id === 'admin' && activeView === 'instructor');
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectView(item.id)}
                  className={`relative py-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 dark:focus-visible:ring-blue-400 rounded ${
                    isActive
                      ? 'text-slate-900 dark:text-white font-semibold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 right-0 -bottom-[21px] h-0.5 bg-blue-700 dark:bg-blue-500"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            {currentUser.role === 'guest' ? (
              <button
                type="button"
                onClick={onOpenLoginModal}
                className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 dark:focus-visible:ring-blue-400"
              >
                <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Đăng nhập</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAccountDrawer}
                className="inline-flex items-center gap-2.5 px-4 py-2 min-h-[40px] text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 dark:focus-visible:ring-blue-400"
              >
                <User className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="max-w-[140px] truncate">{currentUser.name}</span>
                {unreadNotifications > 0 && (
                  <span className="tabular-nums font-mono text-[11px] bg-blue-600 dark:bg-slate-900 text-white px-1.5 py-0.5 rounded">
                    {unreadNotifications}
                  </span>
                )}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Bottom Navigation (56px height, well below 15% mobile viewport cap) */}
      <nav
        aria-label="Điều hướng di động"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 h-14 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 grid grid-cols-5 no-print"
      >
        <button
          type="button"
          onClick={() => onSelectView('catalog')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            activeView === 'catalog'
              ? 'text-blue-700 dark:text-blue-400'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <BookOpen className="w-4 h-4" aria-hidden="true" />
          <span className="whitespace-nowrap">Khóa học</span>
        </button>
        <button
          type="button"
          onClick={() => onSelectView('classroom')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            activeView === 'classroom'
              ? 'text-blue-700 dark:text-blue-400'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <GraduationCap className="w-4 h-4" aria-hidden="true" />
          <span className="whitespace-nowrap">Phòng học</span>
        </button>
        <button
          type="button"
          onClick={() => onSelectView('affiliate')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            activeView === 'affiliate'
              ? 'text-blue-700 dark:text-blue-400'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <Briefcase className="w-4 h-4" aria-hidden="true" />
          <span className="whitespace-nowrap">Affiliate</span>
        </button>
        <button
          type="button"
          onClick={() => onSelectView('transactions')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            activeView === 'transactions'
              ? 'text-blue-700 dark:text-blue-400'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <CreditCard className="w-4 h-4" aria-hidden="true" />
          <span className="whitespace-nowrap">Giao dịch</span>
        </button>
        <button
          type="button"
          onClick={() =>
            onSelectView(currentUser.role === 'instructor' ? 'instructor' : 'admin')
          }
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            activeView === 'admin' || activeView === 'instructor'
              ? 'text-blue-700 dark:text-blue-400'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          {currentUser.role === 'instructor' ? (
            <LayoutDashboard className="w-4 h-4" aria-hidden="true" />
          ) : (
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
          )}
          <span className="whitespace-nowrap">
            {currentUser.role === 'instructor' ? 'Giảng dạy' : 'Quản trị'}
          </span>
        </button>
      </nav>
    </>
  );
};

export const WorkspaceRoleBar: React.FC<{
  currentUser: Member;
  activeView: ViewTab;
  onSelectView: (view: ViewTab) => void;
  onSwitchRoleUser: (role: UserRole) => void;
  onOpenLoginModal: () => void;
  activeRefCode: string | null;
  onClearRefCode: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}> = ({
  currentUser,
  activeView,
  onSelectView,
  onSwitchRoleUser,
  onOpenLoginModal,
  activeRefCode,
  onClearRefCode,
  theme,
  onToggleTheme,
}) => {
  const roles: { role: UserRole; label: string; view: ViewTab }[] = [
    { role: 'guest', label: 'Khách', view: 'catalog' },
    { role: 'student', label: 'Học viên', view: 'classroom' },
    { role: 'instructor', label: 'Giảng viên', view: 'instructor' },
    { role: 'affiliate', label: 'Cộng tác viên', view: 'affiliate' },
    { role: 'admin', label: 'Quản trị viên', view: 'admin' },
  ];

  return (
    <div className="bg-slate-100/80 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 no-print transition-colors duration-150">
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-slate-500 dark:text-slate-400 font-medium">Chế độ xem vai trò:</span>
          <div className="inline-flex flex-wrap items-center gap-1 p-0.5 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg">
            {roles.map((r) => {
              const selected = currentUser.role === r.role;
              return (
                <button
                  key={r.role}
                  type="button"
                  onClick={() => {
                    onSwitchRoleUser(r.role);
                    if (
                      activeView !== 'catalog' &&
                      !(r.role === 'guest' && activeView === 'classroom')
                    ) {
                      onSelectView(r.view);
                    }
                  }}
                  className={`px-2.5 py-1 rounded-md font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    selected
                      ? 'bg-slate-900 text-white dark:bg-blue-600 dark:text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {r.label}
                </button>
              );
            })}
          </div>
          <span className="hidden sm:inline text-slate-400 dark:text-slate-600">·</span>
          {currentUser.role === 'guest' ? (
            <span className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-400">
              <span>Chưa có tài khoản</span>
              <button
                type="button"
                onClick={onOpenLoginModal}
                className="font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
              >
                Đăng nhập ngay
              </button>
            </span>
          ) : (
            <span className="hidden sm:inline text-slate-600 dark:text-slate-400">
              Đang đăng nhập: <strong className="font-semibold text-slate-900 dark:text-slate-100">{currentUser.name}</strong> ({getRoleLabel(currentUser.role)})
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {activeRefCode && (
            <div className="inline-flex items-center gap-2 text-blue-800 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 px-2.5 py-1 rounded-md">
              <span>
                Mã giới thiệu đang áp dụng: <strong className="font-mono">{activeRefCode}</strong>
              </span>
              <button
                type="button"
                onClick={onClearRefCode}
                className="text-blue-700 dark:text-blue-300 hover:text-blue-900 dark:hover:text-blue-100 underline cursor-pointer"
              >
                Gỡ
              </button>
            </div>
          )}
          {currentUser.role === 'instructor' && activeView !== 'instructor' && (
            <button
              type="button"
              onClick={() => onSelectView('instructor')}
              className="text-blue-700 dark:text-blue-400 hover:text-blue-900 dark:hover:text-blue-300 font-semibold underline cursor-pointer whitespace-nowrap"
            >
              Mở Bảng điều khiển Giảng viên
            </button>
          )}
          <button
            type="button"
            onClick={onToggleTheme}
            aria-pressed={theme === 'dark'}
            aria-label={
              theme === 'dark'
                ? 'Chuyển sang giao diện sáng'
                : 'Chuyển sang giao diện tối'
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[32px] bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 text-slate-700 dark:text-slate-200 font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 dark:focus-visible:ring-blue-400"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                <span>Chế độ sáng</span>
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
                <span>Chế độ tối</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
