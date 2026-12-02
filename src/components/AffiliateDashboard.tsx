import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Check,
  Copy,
  ExternalLink,
  Pencil,
  PhoneCall,
  Plus,
  Star,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import {
  AffiliatePayout,
  AffiliatePayoutAccount,
  Course,
  Member,
  PaymentSettings,
  TaxSettings,
  Transaction,
} from '../types';
import { formatDateTimeVN, formatNumberVN, formatVND } from '../utils/format';
import { H2TLogo } from './H2TLogo';

const POPULAR_BANKS = [
  'Vietcombank',
  'Techcombank',
  'MB Bank',
  'ACB',
  'BIDV',
  'VietinBank',
  'VPBank',
  'TPBank',
  'Sacombank',
];

interface AffiliateDashboardProps {
  currentUser: Member;
  courses: Course[];
  transactions: Transaction[];
  payouts: AffiliatePayout[];
  taxSettings: TaxSettings;
  paymentSettings: PaymentSettings;
  onSimulateRefVisit: (code: string) => void;
  onToggleCareStatus: (txId: string) => void;
  onRedeemPoints: (payload: {
    points: number;
    redeemType: 'cash' | 'voucher';
    method: string;
    destination: string;
  }) => void;
  onAddPayoutAccount: (
    account: Omit<AffiliatePayoutAccount, 'id' | 'createdAt'>
  ) => void;
  onUpdatePayoutAccount: (account: AffiliatePayoutAccount) => void;
  onSetDefaultPayoutAccount: (accountId: string) => void;
  onDeletePayoutAccount: (accountId: string) => void;
}

export const AffiliateDashboard: React.FC<AffiliateDashboardProps> = ({
  currentUser,
  courses,
  transactions,
  payouts,
  taxSettings,
  paymentSettings,
  onSimulateRefVisit,
  onToggleCareStatus,
  onRedeemPoints,
  onAddPayoutAccount,
  onUpdatePayoutAccount,
  onSetDefaultPayoutAccount,
  onDeletePayoutAccount,
}) => {
  const savedAccounts = useMemo<AffiliatePayoutAccount[]>(() => {
    if (currentUser.payoutAccounts && currentUser.payoutAccounts.length > 0) {
      return currentUser.payoutAccounts;
    }
    if (currentUser.bankAccount) {
      return [
        {
          id: `PA-LEGACY-${currentUser.id}`,
          channel: 'bank',
          providerName: currentUser.bankName || 'Ngân hàng',
          accountNumber: currentUser.bankAccount,
          accountHolder: currentUser.name.toUpperCase(),
          isDefault: true,
          createdAt: currentUser.joinedAt,
        },
      ];
    }
    return [];
  }, [currentUser]);

  const defaultAccount = useMemo(
    () => savedAccounts.find((a) => a.isDefault) || savedAccounts[0] || null,
    [savedAccounts]
  );

  const [copied, setCopied] = useState(false);
  const [redeemPoints, setRedeemPoints] = useState<number>(
    Math.min(1000, currentUser.points)
  );
  const [selectedAccountId, setSelectedAccountId] = useState<string>(
    defaultAccount?.id || 'manual'
  );
  const [payoutMethod, setPayoutMethod] = useState<string>(
    defaultAccount
      ? defaultAccount.channel === 'bank'
        ? `Chuyển khoản (${defaultAccount.providerName})`
        : defaultAccount.providerName
      : 'Ví MoMo'
  );
  const [payoutDest, setPayoutDest] = useState<string>(
    defaultAccount
      ? `${defaultAccount.accountNumber} - ${defaultAccount.accountHolder}`
      : currentUser.phone
  );
  const [redeemMessage, setRedeemMessage] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  // Add/Edit Payout Account Modal State
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [editingAccount, setEditingAccount] =
    useState<AffiliatePayoutAccount | null>(null);
  const [accChannel, setAccChannel] =
    useState<AffiliatePayoutAccount['channel']>('bank');
  const [accProvider, setAccProvider] = useState('Techcombank');
  const [accNumber, setAccNumber] = useState('');
  const [accHolder, setAccHolder] = useState(currentUser.name.toUpperCase());
  const [accBranch, setAccBranch] = useState('');
  const [accIsDefault, setAccIsDefault] = useState(true);
  const [accError, setAccError] = useState<string | null>(null);
  const [confirmDeleteAccountId, setConfirmDeleteAccountId] = useState<
    string | null
  >(null);

  useEffect(() => {
    if (defaultAccount) {
      setSelectedAccountId(defaultAccount.id);
      setPayoutMethod(
        defaultAccount.channel === 'bank'
          ? `Chuyển khoản (${defaultAccount.providerName})`
          : defaultAccount.providerName
      );
      setPayoutDest(
        `${defaultAccount.accountNumber} - ${defaultAccount.accountHolder}`
      );
    } else {
      setSelectedAccountId('manual');
    }
  }, [currentUser.id, defaultAccount]);

  const referralUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}?ref=${currentUser.affiliateCode}`
      : `https://h2t.edu.vn/?ref=${currentUser.affiliateCode}`;

  const attributedOrders = useMemo(
    () =>
      transactions.filter(
        (t) =>
          t.affiliateCode?.toUpperCase() ===
          currentUser.affiliateCode.toUpperCase()
      ),
    [transactions, currentUser.affiliateCode]
  );

  const myPayouts = useMemo(
    () => payouts.filter((p) => p.affiliateId === currentUser.id),
    [payouts, currentUser.id]
  );

  const totalEarnedVND = useMemo(
    () =>
      attributedOrders.reduce((sum, t) => sum + t.affiliateCommissionVND, 0),
    [attributedOrders]
  );

  const grossRedeemVND = redeemPoints * 1000;

  const withholdingTaxVND =
    grossRedeemVND >= taxSettings.withholdingThresholdVND
      ? Math.round((grossRedeemVND * taxSettings.affiliateWithholdingRate) / 100)
      : 0;

  const netRedeemVND = grossRedeemVND - withholdingTaxVND;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(referralUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleOpenAddAccount = () => {
    setEditingAccount(null);
    setAccChannel('bank');
    setAccProvider('Techcombank');
    setAccNumber('');
    setAccHolder(currentUser.name.toUpperCase());
    setAccBranch('');
    setAccIsDefault(savedAccounts.length === 0);
    setAccError(null);
    setShowAccountModal(true);
  };

  const handleOpenEditAccount = (acc: AffiliatePayoutAccount) => {
    setEditingAccount(acc);
    setAccChannel(acc.channel);
    setAccProvider(acc.providerName);
    setAccNumber(acc.accountNumber);
    setAccHolder(acc.accountHolder);
    setAccBranch(acc.branch || '');
    setAccIsDefault(acc.isDefault);
    setAccError(null);
    setShowAccountModal(true);
  };

  const handleSaveAccountForm = (e: React.FormEvent) => {
    e.preventDefault();
    setAccError(null);
    if (!accNumber.trim()) {
      setAccError('Vui lòng nhập số tài khoản ngân hàng hoặc số điện thoại ví.');
      return;
    }
    if (!accHolder.trim()) {
      setAccError('Vui lòng nhập họ tên chủ tài khoản nhận tiền.');
      return;
    }

    const resolvedProvider =
      accChannel === 'bank'
        ? accProvider.trim() || 'Ngân hàng nội địa'
        : accChannel === 'momo'
          ? 'Ví MoMo'
          : accChannel === 'zalopay'
            ? 'Ví ZaloPay'
            : 'Viettel Money';

    if (editingAccount) {
      onUpdatePayoutAccount({
        ...editingAccount,
        channel: accChannel,
        providerName: resolvedProvider,
        accountNumber: accNumber.trim(),
        accountHolder: accHolder.trim().toUpperCase(),
        branch: accChannel === 'bank' ? accBranch.trim() || undefined : undefined,
        isDefault: accIsDefault,
      });
    } else {
      onAddPayoutAccount({
        channel: accChannel,
        providerName: resolvedProvider,
        accountNumber: accNumber.trim(),
        accountHolder: accHolder.trim().toUpperCase(),
        branch: accChannel === 'bank' ? accBranch.trim() || undefined : undefined,
        isDefault: accIsDefault,
      });
    }
    setShowAccountModal(false);
  };

  const handleSelectSavedAccount = (accountId: string) => {
    setSelectedAccountId(accountId);
    if (accountId === 'manual') return;
    const found = savedAccounts.find((a) => a.id === accountId);
    if (found) {
      setPayoutMethod(
        found.channel === 'bank'
          ? `Chuyển khoản (${found.providerName})`
          : found.providerName
      );
      setPayoutDest(`${found.accountNumber} - ${found.accountHolder}`);
    }
  };

  const minWithdrawalPoints = Math.ceil(paymentSettings.minWithdrawalVND / 1000);
  const belowMinWithdrawal =
    paymentSettings.minWithdrawalVND > 0 &&
    grossRedeemVND < paymentSettings.minWithdrawalVND;

  const handleRedeemSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (redeemPoints <= 0 || redeemPoints > currentUser.points) {
      setRedeemMessage({
        ok: false,
        text: 'Số điểm quy đổi không hợp lệ hoặc vượt quá số dư hiện có.',
      });
      return;
    }
    if (belowMinWithdrawal) {
      setRedeemMessage({
        ok: false,
        text: `Ngưỡng rút tiền tối thiểu là ${formatVND(
          paymentSettings.minWithdrawalVND
        )} (tương đương ${formatNumberVN(minWithdrawalPoints)} điểm).`,
      });
      return;
    }
    if (!payoutDest.trim()) {
      setRedeemMessage({
        ok: false,
        text: 'Vui lòng chọn hoặc thêm tài khoản nhận hoa hồng trước khi rút tiền.',
      });
      return;
    }
    onRedeemPoints({
      points: redeemPoints,
      redeemType: 'cash',
      method: payoutMethod,
      destination: payoutDest.trim() || currentUser.phone,
    });
    setRedeemMessage({
      ok: true,
      text: `Đã tạo lệnh quy đổi ${formatNumberVN(redeemPoints)} điểm thành công (${formatVND(
        netRedeemVND
      )} thực nhận).`,
    });
    setRedeemPoints(0);
  };

  return (
    <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-8 pb-24 md:pb-12 space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <H2TLogo size="xs" />
            <span>Hệ thống Tiếp thị Liên kết Minh bạch · Cộng tác viên: {currentUser.name}</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white mt-1">
            Bảng điều khiển Cộng tác viên & Quy đổi điểm
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="px-3.5 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-xs text-slate-700 dark:text-slate-300">
            Mã CTV: <strong className="font-mono text-blue-700 dark:text-blue-400">{currentUser.affiliateCode}</strong>
          </div>
          <button
            type="button"
            onClick={() => onSimulateRefVisit(currentUser.affiliateCode)}
            className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap"
          >
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Dùng thử link giới thiệu mua hàng</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Điểm tích lũy khả dụng</p>
          <p className="font-mono text-2xl font-bold text-blue-700 dark:text-blue-400 mt-1 tabular-nums">
            {formatNumberVN(currentUser.points)} điểm
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            Tương đương {formatVND(currentUser.points * 1000)}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Đơn hàng ghi nhận</p>
          <p className="font-mono text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
            {attributedOrders.length} đơn
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Tỷ lệ chuyển đổi trung bình 4,8%
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Tổng hoa hồng phát sinh</p>
          <p className="font-mono text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
            {formatVND(totalEarnedVND)}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            1.000 ₫ hoa hồng = {taxSettings.pointPerThousandVND} điểm
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Đã rút / quy đổi</p>
          <p className="font-mono text-2xl font-bold text-emerald-700 dark:text-emerald-400 mt-1 tabular-nums">
            {formatVND(currentUser.totalWithdrawnVND)}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Khấu trừ TNCN {taxSettings.affiliateWithholdingRate}% từ 2 triệu
          </p>
        </div>
      </div>

      {/* Share Link + Points Redemption */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Link Generator & Course Commission Rates */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Liên kết giới thiệu cá nhân
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Mọi khách hàng truy cập qua liên kết này được lưu cookie phân bổ trong 30 ngày và giảm ngay 5% khi đăng ký khóa học.
            </p>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                readOnly
                value={referralUrl}
                aria-label="Liên kết giới thiệu Affiliate"
                className="flex-1 px-3 py-2.5 min-h-[42px] bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-xs font-mono text-slate-800 dark:text-slate-200"
              />
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[42px] bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                    <span>Đã sao chép</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" aria-hidden="true" />
                    <span>Sao chép link</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Payout Accounts Manager */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                  Tài khoản nhận hoa hồng ({savedAccounts.length})
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Ngưỡng rút tối thiểu: {formatVND(paymentSettings.minWithdrawalVND)} · {paymentSettings.payoutScheduleLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={handleOpenAddAccount}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Thêm tài khoản nhận hoa hồng</span>
              </button>
            </div>

            {savedAccounts.length === 0 ? (
              <div className="p-6 text-center space-y-2.5">
                <Building2 className="w-6 h-6 text-slate-400 mx-auto" aria-hidden="true" />
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Chưa có tài khoản nhận hoa hồng nào được lưu
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Hãy thêm tài khoản ngân hàng hoặc ví điện tử để rút hoa hồng nhanh chóng.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {savedAccounts.map((acc) => (
                  <div
                    key={acc.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {acc.providerName}
                        </span>
                        <span aria-hidden="true" className="text-slate-400">·</span>
                        <span className="font-mono font-semibold text-blue-700 dark:text-blue-400 tabular-nums">
                          {acc.accountNumber}
                        </span>
                        {acc.isDefault && (
                          <>
                            <span aria-hidden="true" className="text-slate-400">·</span>
                            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                              <Star className="w-3 h-3 fill-current" aria-hidden="true" />
                              Mặc định
                            </span>
                          </>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        Chủ tài khoản: <strong className="text-slate-800 dark:text-slate-200">{acc.accountHolder}</strong>
                        {acc.branch ? ` · ${acc.branch}` : ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 text-xs">
                      {!acc.isDefault && (
                        <button
                          type="button"
                          onClick={() => onSetDefaultPayoutAccount(acc.id)}
                          className="px-2.5 py-1.5 min-h-[34px] border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-medium rounded-md cursor-pointer"
                        >
                          Đặt mặc định
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleOpenEditAccount(acc)}
                        aria-label={`Sửa tài khoản ${acc.providerName}`}
                        className="p-1.5 min-h-[34px] border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-md cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      {confirmDeleteAccountId === acc.id ? (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              onDeletePayoutAccount(acc.id);
                              setConfirmDeleteAccountId(null);
                            }}
                            className="px-2.5 py-1.5 min-h-[34px] bg-red-600 hover:bg-red-700 text-white font-semibold rounded-md cursor-pointer"
                          >
                            Xác nhận xóa
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteAccountId(null)}
                            className="px-2 py-1.5 min-h-[34px] border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-md cursor-pointer"
                          >
                            Hủy
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteAccountId(acc.id)}
                          aria-label={`Xóa tài khoản ${acc.providerName}`}
                          className="p-1.5 min-h-[34px] text-slate-400 hover:text-red-600 dark:hover:text-red-400 rounded-md cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800">
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                Bảng mức hoa hồng & Điểm thưởng theo khóa học
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 px-4 font-medium">Khóa học</th>
                    <th className="py-2.5 px-4 font-medium text-right">Giá niêm yết</th>
                    <th className="py-2.5 px-4 font-medium text-right">Tỷ lệ</th>
                    <th className="py-2.5 px-4 font-medium text-right">Hoa hồng / Điểm</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {courses.map((c) => {
                    const comm = Math.round(c.priceVND * c.commissionRate);
                    const pts = Math.round(comm / 1000) * taxSettings.pointPerThousandVND;
                    return (
                      <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                        <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100 max-w-[260px] truncate">
                          {c.title}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                          {formatVND(c.priceVND)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-blue-700 dark:text-blue-400 font-semibold">
                          {Math.round(c.commissionRate * 100)}%
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100 font-semibold">
                          {formatVND(comm)} ({pts} đ)
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right: Interactive Points Redemption Engine */}
        <form
          onSubmit={handleRedeemSubmit}
          className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
        >
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Quy đổi điểm & Rút hoa hồng
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Minh bạch thuế TNCN theo Thông tư 111/2013/TT-BTC
            </p>
          </div>

          <div>
            <button
              type="button"
              className="w-full flex items-center justify-center gap-1.5 py-2.5 px-3 min-h-[42px] text-xs font-semibold rounded-lg border border-blue-700 dark:border-blue-500 bg-blue-50 dark:bg-blue-950/50 text-blue-800 dark:text-blue-300 cursor-pointer"
            >
              <Wallet className="w-4 h-4" aria-hidden="true" />
              <span>Rút tiền</span>
            </button>
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <label className="font-medium text-slate-700 dark:text-slate-300">Số điểm muốn quy đổi</label>
              <button
                type="button"
                onClick={() => setRedeemPoints(currentUser.points)}
                className="text-blue-700 dark:text-blue-400 hover:underline cursor-pointer font-medium"
              >
                Tối đa ({formatNumberVN(currentUser.points)})
              </button>
            </div>
            <input
              type="number"
              min={0}
              max={currentUser.points}
              step={10}
              value={redeemPoints}
              onChange={(e) => setRedeemPoints(Math.max(0, Number(e.target.value)))}
              className="w-full px-3 py-2.5 min-h-[42px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-700 dark:focus:border-blue-500"
            />
          </div>

          <div className="space-y-3">
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Tài khoản nhận hoa hồng
                </label>
                <button
                  type="button"
                  onClick={handleOpenAddAccount}
                  className="text-[11px] font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  + Thêm tài khoản mới
                </button>
              </div>
              <select
                value={selectedAccountId}
                onChange={(e) => handleSelectSavedAccount(e.target.value)}
                className="w-full px-3 py-2.5 min-h-[42px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-900 dark:text-slate-100"
              >
                {savedAccounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.providerName} · {acc.accountNumber} ({acc.accountHolder})
                    {acc.isDefault ? ' — Mặc định' : ''}
                  </option>
                ))}
                <option value="manual">Nhập tài khoản nhận khác...</option>
              </select>
            </div>

            {selectedAccountId === 'manual' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Kênh nhận tiền
                  </label>
                  <select
                    value={payoutMethod}
                    onChange={(e) => setPayoutMethod(e.target.value)}
                    className="w-full px-3 py-2.5 min-h-[42px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-900 dark:text-slate-100"
                  >
                    <option value="Ví MoMo">Ví điện tử MoMo</option>
                    <option value="Chuyển khoản Ngân hàng">Chuyển khoản Ngân hàng</option>
                    <option value="Viettel Money">Ví Viettel Money</option>
                    <option value="Ví ZaloPay">Ví ZaloPay</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Số tài khoản / Số điện thoại nhận
                  </label>
                  <input
                    type="text"
                    value={payoutDest}
                    onChange={(e) => setPayoutDest(e.target.value)}
                    className="w-full px-3 py-2.5 min-h-[42px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100"
                  />
                </div>
              </>
            )}
          </div>

          <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-600 dark:text-slate-400">Giá trị quy đổi gộp</span>
              <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                {formatVND(grossRedeemVND)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600 dark:text-slate-400">Ngưỡng rút tối thiểu</span>
              <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                {formatVND(paymentSettings.minWithdrawalVND)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600 dark:text-slate-400">
                Thuế TNCN ({withholdingTaxVND > 0 ? `${taxSettings.affiliateWithholdingRate}%` : '0%'})
              </span>
              <span className="font-mono tabular-nums text-amber-700 dark:text-amber-400">
                -{formatVND(withholdingTaxVND)}
              </span>
            </div>
            <div className="flex justify-between pt-2 border-t border-slate-200 dark:border-slate-800 font-bold text-sm text-slate-900 dark:text-white">
              <span>Thực nhận</span>
              <span className="font-mono tabular-nums text-blue-700 dark:text-blue-400">
                {formatVND(netRedeemVND)}
              </span>
            </div>
          </div>

          {belowMinWithdrawal && redeemPoints > 0 && (
            <p className="text-xs text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/70 rounded-lg px-3 py-2">
              Số tiền rút tối thiểu là {formatVND(paymentSettings.minWithdrawalVND)} (cần tối thiểu{' '}
              {formatNumberVN(minWithdrawalPoints)} điểm).
            </p>
          )}

          {redeemMessage && (
            <p
              className={`text-xs rounded-lg px-3 py-2 border ${
                redeemMessage.ok
                  ? 'text-emerald-800 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800/70'
                  : 'text-red-800 dark:text-red-200 bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-800/70'
              }`}
            >
              {redeemMessage.text}
            </p>
          )}

          <button
            type="submit"
            disabled={currentUser.points <= 0 || redeemPoints <= 0 || belowMinWithdrawal}
            className="w-full py-3 min-h-[44px] bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 disabled:bg-slate-300 dark:disabled:bg-slate-700 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
          >
            Xác nhận quy đổi {formatNumberVN(redeemPoints)} điểm
          </button>
        </form>
      </div>

      {/* New Referred Learners Care & Support Queue */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <PhoneCall className="w-4 h-4 text-blue-700 dark:text-blue-400" aria-hidden="true" />
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
              Học viên đăng ký qua mã của bạn cần chăm sóc & hỗ trợ
            </h3>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {attributedOrders.filter((o) => o.careStatus !== 'supported').length} học viên chờ liên hệ
          </span>
        </div>
        {attributedOrders.length === 0 ? (
          <p className="p-6 text-xs text-slate-500 dark:text-slate-400">
            Chưa có học viên nào đăng ký qua mã {currentUser.affiliateCode}. Khi có người đăng ký, thông tin SĐT & Email sẽ hiển thị tại đây để bạn hỗ trợ.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-4 font-medium">Học viên & Liên hệ</th>
                  <th className="py-2.5 px-4 font-medium">Khóa học & Quà tặng</th>
                  <th className="py-2.5 px-4 font-medium">Mã học đã cấp</th>
                  <th className="py-2.5 px-4 font-medium">Trạng thái chăm sóc</th>
                  <th className="py-2.5 px-4 font-medium text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {attributedOrders.map((tx) => {
                  const isSupported = tx.careStatus === 'supported';
                  return (
                    <tr key={tx.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900 dark:text-slate-100">{tx.buyerName}</p>
                        <p className="text-slate-600 dark:text-slate-400 font-mono">
                          {tx.buyerPhone} · {tx.buyerEmail}
                        </p>
                      </td>
                      <td className="py-3 px-4 max-w-[260px]">
                        <p className="font-medium text-slate-900 dark:text-slate-100 truncate">{tx.courseTitle}</p>
                        {tx.bonusCourseTitle && (
                          <p className="text-[11px] text-emerald-700 dark:text-emerald-400 truncate">
                            Tặng kèm: {tx.bonusCourseTitle}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-800 dark:text-slate-200">
                        {tx.studyAccessCode}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`font-semibold ${
                            isSupported ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {isSupported ? 'Đã hỗ trợ vào học' : 'Cần liên hệ hỗ trợ'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onToggleCareStatus(tx.id)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                            isSupported
                              ? 'border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                              : 'bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white'
                          }`}
                        >
                          {isSupported ? 'Đã hỗ trợ' : 'Đánh dấu đã hỗ trợ'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Attributed Orders & Payout Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
              Lịch sử đơn hàng ghi nhận hoa hồng
            </h3>
          </div>
          {attributedOrders.length === 0 ? (
            <p className="p-6 text-xs text-slate-500 dark:text-slate-400">
              Chưa có đơn hàng nào phát sinh qua mã {currentUser.affiliateCode}.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 px-4 font-medium">Mã đơn</th>
                    <th className="py-2.5 px-4 font-medium">Ngày</th>
                    <th className="py-2.5 px-4 font-medium text-right">Hoa hồng</th>
                    <th className="py-2.5 px-4 font-medium text-right">Điểm</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {attributedOrders.map((tx) => (
                    <tr key={tx.id}>
                      <td className="py-2.5 px-4 font-mono text-slate-900 dark:text-slate-100">{tx.orderCode}</td>
                      <td className="py-2.5 px-4 text-slate-500 dark:text-slate-400 tabular-nums">
                        {formatDateTimeVN(tx.createdAt)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                        +{formatVND(tx.affiliateCommissionVND)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-slate-900 dark:text-slate-100 tabular-nums">
                        +{tx.affiliatePointsAwarded}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
              Lịch sử quy đổi & Rút tiền
            </h3>
          </div>
          {myPayouts.length === 0 ? (
            <p className="p-6 text-xs text-slate-500 dark:text-slate-400">
              Chưa có giao dịch rút tiền nào.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 px-4 font-medium">Kênh nhận</th>
                    <th className="py-2.5 px-4 font-medium text-right">Điểm</th>
                    <th className="py-2.5 px-4 font-medium text-right">Thuế TNCN</th>
                    <th className="py-2.5 px-4 font-medium text-right">Thực nhận</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {myPayouts.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2.5 px-4">
                        <p className="font-medium text-slate-900 dark:text-slate-100">{p.method}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">{p.destination}</p>
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        {formatNumberVN(p.pointsRedeemed)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-amber-700 dark:text-amber-400 tabular-nums">
                        {formatVND(p.taxWithheldVND)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                        {formatVND(p.netAmountVND)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Add / Edit Payout Account Modal */}
      {showAccountModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/65 dark:bg-black/80 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="payout-account-modal-title"
        >
          <form
            onSubmit={handleSaveAccountForm}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <H2TLogo size="xs" />
                <h2
                  id="payout-account-modal-title"
                  className="font-display text-base font-bold text-slate-900 dark:text-white"
                >
                  {editingAccount
                    ? 'Cập nhật tài khoản nhận hoa hồng'
                    : 'Thêm tài khoản nhận hoa hồng'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowAccountModal(false)}
                aria-label="Đóng cửa sổ tài khoản nhận hoa hồng"
                className="p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              {accError && (
                <p
                  role="alert"
                  className="px-3 py-2 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200 font-medium"
                >
                  {accError}
                </p>
              )}

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Loại tài khoản
                </label>
                <select
                  value={accChannel}
                  onChange={(e) => {
                    const next = e.target.value as AffiliatePayoutAccount['channel'];
                    setAccChannel(next);
                    if (next === 'bank') setAccProvider('Techcombank');
                    else if (next === 'momo') setAccProvider('Ví MoMo');
                    else if (next === 'zalopay') setAccProvider('Ví ZaloPay');
                    else setAccProvider('Viettel Money');
                  }}
                  className="w-full px-3 py-2.5 min-h-[42px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                >
                  <option value="bank">Tài khoản Ngân hàng nội địa</option>
                  <option value="momo">Ví điện tử MoMo</option>
                  <option value="zalopay">Ví điện tử ZaloPay</option>
                  <option value="viettel_pay">Ví Viettel Money</option>
                </select>
              </div>

              {accChannel === 'bank' && (
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Tên Ngân hàng *
                  </label>
                  <input
                    type="text"
                    list="h2t-banks-list"
                    required
                    value={accProvider}
                    onChange={(e) => setAccProvider(e.target.value)}
                    placeholder="Ví dụ: Vietcombank, Techcombank, MB Bank..."
                    className="w-full px-3 py-2.5 min-h-[42px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                  <datalist id="h2t-banks-list">
                    {POPULAR_BANKS.map((b) => (
                      <option key={b} value={b} />
                    ))}
                  </datalist>
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {accChannel === 'bank' ? 'Số tài khoản ngân hàng *' : 'Số điện thoại ví *'}
                </label>
                <input
                  type="text"
                  required
                  value={accNumber}
                  onChange={(e) => setAccNumber(e.target.value)}
                  placeholder={accChannel === 'bank' ? 'Ví dụ: 19036812904011' : 'Ví dụ: 0979551304'}
                  className="w-full px-3 py-2.5 min-h-[42px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg font-mono text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Tên chủ tài khoản (không dấu hoặc đầy đủ) *
                </label>
                <input
                  type="text"
                  required
                  value={accHolder}
                  onChange={(e) => setAccHolder(e.target.value.toUpperCase())}
                  placeholder="Ví dụ: LE THAO VY"
                  className="w-full px-3 py-2.5 min-h-[42px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg uppercase text-slate-900 dark:text-slate-100"
                />
              </div>

              {accChannel === 'bank' && (
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Chi nhánh ngân hàng (không bắt buộc)
                  </label>
                  <input
                    type="text"
                    value={accBranch}
                    onChange={(e) => setAccBranch(e.target.value)}
                    placeholder="Ví dụ: Chi nhánh Cầu Giấy, Hà Nội"
                    className="w-full px-3 py-2.5 min-h-[42px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                </div>
              )}

              <label className="flex items-center gap-2.5 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={accIsDefault}
                  onChange={(e) => setAccIsDefault(e.target.checked)}
                  className="w-4 h-4 accent-blue-700 dark:accent-blue-500"
                />
                <span className="font-medium text-slate-800 dark:text-slate-200">
                  Đặt làm tài khoản nhận hoa hồng mặc định
                </span>
              </label>
            </div>

            <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-950/70 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAccountModal(false)}
                className="px-4 py-2 min-h-[40px] border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-lg cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="px-4 py-2 min-h-[40px] bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                {editingAccount ? 'Lưu tài khoản' : 'Thêm tài khoản'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
