import React, { useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  FileText,
  Gift,
  KeyRound,
  Lock,
  LogIn,
  Mail,
  QrCode,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import {
  Course,
  EInvoiceInfo,
  EmailDispatchLog,
  Member,
  PaymentMethod,
  PaymentSettings,
  TaxSettings,
  Transaction,
} from '../types';
import {
  formatVND,
  generateQRMatrix,
  getPaymentMethodLabel,
} from '../utils/format';
import { H2TLogo } from './H2TLogo';

interface CheckoutModalProps {
  course: Course;
  allCourses: Course[];
  members: Member[];
  currentUser: Member;
  taxSettings: TaxSettings;
  paymentSettings: PaymentSettings;
  initialAffiliateCode: string | null;
  onClose: () => void;
  onCompletePayment: (payload: {
    course: Course;
    bonusCourse?: Course;
    buyerName: string;
    buyerPhone: string;
    buyerEmail: string;
    paymentReferenceCode: string;
    paymentMethod: PaymentMethod;
    bankSelected?: string;
    affiliateCode?: string;
    eInvoiceRequest?: Omit<
      EInvoiceInfo,
      'invoiceSerial' | 'invoiceNumber' | 'taxAuthorityCode' | 'issuedAt'
    >;
  }) => Promise<{
    transaction: Transaction;
    provisionedAccountEmail?: string;
    dispatchedEmail?: EmailDispatchLog;
  }>;
  onOpenClassroom: (courseId: string) => void;
  onViewEInvoice: (tx: Transaction) => void;
  onOpenLoginWithEmail?: (email: string) => void;
}

const PAYMENT_CHANNELS: {
  id: PaymentMethod;
  title: string;
  subtitle: string;
  badge: string;
}[] = [
  {
    id: 'vietqr',
    title: 'Chuyển khoản QR Code (VietQR)',
    subtitle: 'Quét mã qua mọi ứng dụng ngân hàng 24/7',
    badge: 'Napas 247',
  },
  {
    id: 'momo',
    title: 'Ví điện tử MoMo',
    subtitle: 'Quét QR MoMo hoặc xác thực trực tiếp',
    badge: 'Tức thì',
  },
  {
    id: 'zalopay',
    title: 'Ví điện tử ZaloPay',
    subtitle: 'Thanh toán nhanh qua ZaloPay QR',
    badge: 'Tức thì',
  },
  {
    id: 'viettel_pay',
    title: 'Ví Viettel Money (ViettelPay)',
    subtitle: 'Thanh toán qua tài khoản ViettelPay',
    badge: 'Miễn phí',
  },
  {
    id: 'internet_banking',
    title: 'Internet Banking / Thẻ ATM nội địa',
    subtitle: 'Vietcombank, Techcombank, MB Bank, BIDV, ACB',
    badge: 'Bảo mật OTP',
  },
];

const BANKS = ['Vietcombank', 'Techcombank', 'MB Bank', 'BIDV', 'ACB'];

export const CheckoutModal: React.FC<CheckoutModalProps> = ({
  course,
  allCourses,
  members,
  currentUser,
  taxSettings,
  paymentSettings,
  initialAffiliateCode,
  onClose,
  onCompletePayment,
  onOpenClassroom,
  onViewEInvoice,
  onOpenLoginWithEmail,
}) => {
  const availableChannels = useMemo(() => {
    const filtered = PAYMENT_CHANNELS.filter((ch) =>
      paymentSettings.enabledMethods.includes(ch.id)
    );
    return filtered.length > 0 ? filtered : PAYMENT_CHANNELS;
  }, [paymentSettings.enabledMethods]);

  const [buyerName, setBuyerName] = useState<string>(
    currentUser.role === 'guest' ? '' : currentUser.name || ''
  );
  const [buyerPhone, setBuyerPhone] = useState<string>(currentUser.phone || '');
  const [buyerEmail, setBuyerEmail] = useState<string>(currentUser.email || '');
  const [paymentReferenceCode, setPaymentReferenceCode] = useState<string>(() => {
    const prefix = (paymentSettings.transferNotePrefix || 'TT-H2T').trim().toUpperCase();
    return `${prefix}-${Math.floor(1000 + Math.random() * 9000)}`;
  });

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(() =>
    availableChannels.some((ch) => ch.id === paymentSettings.defaultMethod)
      ? paymentSettings.defaultMethod
      : availableChannels[0].id
  );
  const [selectedBank, setSelectedBank] = useState<string>(
    paymentSettings.receivingBankName || 'Vietcombank'
  );
  const [affiliateCode, setAffiliateCode] = useState<string>(
    initialAffiliateCode || ''
  );

  const bonusCandidates = useMemo(
    () => allCourses.filter((c) => c.id !== course.id),
    [allCourses, course.id]
  );

  const [bonusCourseId, setBonusCourseId] = useState<string>(
    () => bonusCandidates[0]?.id || ''
  );

  // Optional VAT E-Invoice fields
  const [requestInvoice, setRequestInvoice] = useState<boolean>(false);
  const [taxCode, setTaxCode] = useState<string>('0316928471');
  const [companyName, setCompanyName] = useState<string>(
    'Công ty TNHH Công nghệ Minh Anh'
  );
  const [companyAddress, setCompanyAddress] = useState<string>(
    '128 Nguyễn Thị Minh Khai, Quận 3, TP. Hồ Chí Minh'
  );
  const [invoiceEmail, setInvoiceEmail] = useState<string>(currentUser.email || '');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [completedTx, setCompletedTx] = useState<Transaction | null>(null);
  const [provisionedAccountEmail, setProvisionedAccountEmail] = useState<string | undefined>(undefined);
  const [dispatchedEmail, setDispatchedEmail] = useState<EmailDispatchLog | undefined>(undefined);
  const [showEmailPreview, setShowEmailPreview] = useState<boolean>(false);

  const subtotal = course.priceVND;
  const normalizedRef = affiliateCode.trim().toUpperCase();
  const matchedReferrer = useMemo(
    () =>
      normalizedRef
        ? members.find(
            (m) =>
              m.affiliateCode.toUpperCase() === normalizedRef &&
              m.id !== currentUser.id
          )
        : undefined,
    [members, normalizedRef, currentUser.id]
  );

  const hasValidReferral =
    Boolean(normalizedRef) &&
    normalizedRef !== currentUser.affiliateCode.toUpperCase();

  const selectedBonusCourse = useMemo(
    () =>
      hasValidReferral
        ? bonusCandidates.find((c) => c.id === bonusCourseId) ||
          bonusCandidates[0]
        : undefined,
    [hasValidReferral, bonusCandidates, bonusCourseId]
  );

  const discount = hasValidReferral ? Math.round(subtotal * 0.05) : 0;
  const taxableBase = subtotal - discount;
  const vatRate = taxSettings.vatEnabled ? taxSettings.defaultVatRate : 0;
  const vatAmount = Math.round((taxableBase * vatRate) / 100);
  const grandTotal = taxableBase + vatAmount;

  const qrMatrix = useMemo(
    () =>
      generateQRMatrix(
        `${paymentReferenceCode}-${course.id}-${paymentMethod}-${grandTotal}`
      ),
    [paymentReferenceCode, course.id, paymentMethod, grandTotal]
  );

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (
      !buyerName.trim() ||
      !buyerPhone.trim() ||
      !buyerEmail.trim() ||
      !paymentReferenceCode.trim()
    ) {
      setErrorMsg(
        'Vui lòng nhập đầy đủ Họ tên, Số điện thoại, Email nhận tài khoản & mã học, và Mã thanh toán.'
      );
      return;
    }

    if (requestInvoice) {
      if (
        !taxCode.trim() ||
        !companyName.trim() ||
        !companyAddress.trim() ||
        !invoiceEmail.trim()
      ) {
        setErrorMsg(
          'Vui lòng điền đầy đủ Mã số thuế, Tên đơn vị, Địa chỉ và Email nhận hóa đơn điện tử.'
        );
        return;
      }
    }

    setSubmitting(true);
    try {
      const result = await onCompletePayment({
        course,
        bonusCourse: selectedBonusCourse,
        buyerName: buyerName.trim(),
        buyerPhone: buyerPhone.trim(),
        buyerEmail: buyerEmail.trim(),
        paymentReferenceCode: paymentReferenceCode.trim().toUpperCase(),
        paymentMethod,
        bankSelected:
          paymentMethod === 'internet_banking' || paymentMethod === 'vietqr'
            ? selectedBank
            : undefined,
        affiliateCode: hasValidReferral ? normalizedRef : undefined,
        eInvoiceRequest: requestInvoice
          ? {
              requested: true,
              taxCode: taxCode.trim(),
              companyName: companyName.trim(),
              address: companyAddress.trim(),
              email: invoiceEmail.trim(),
            }
          : undefined,
      });

      setCompletedTx(result.transaction);
      setProvisionedAccountEmail(result.provisionedAccountEmail);
      setDispatchedEmail(result.dispatchedEmail);
      setShowEmailPreview(Boolean(result.provisionedAccountEmail));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 dark:bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkout-modal-title"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-4xl w-full max-h-[92vh] overflow-y-auto">
        <div className="sticky top-0 z-10 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 text-sm font-semibold text-slate-900 dark:text-white">
            <H2TLogo size="xs" />
            <Lock className="w-4 h-4 text-blue-700 dark:text-blue-400" aria-hidden="true" />
            <h2 id="checkout-modal-title" className="font-display">
              {completedTx
                ? completedTx.status === 'pending'
                  ? 'Đã ghi nhận đơn hàng · Chờ Quản trị viên đối soát'
                  : 'Thanh toán thành công & Đã cấp mã học H2T'
                : 'Đăng ký học & Thanh toán bảo mật H2T'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ thanh toán"
            className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {completedTx ? (
          <div className="p-6 sm:p-8 space-y-6">
            {completedTx.status === 'pending' ? (
              <div className="flex items-start gap-4 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 rounded-xl p-5">
                <Clock
                  className="w-7 h-7 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <h3 className="font-display text-lg font-bold text-amber-950 dark:text-amber-100">
                    Đơn hàng {completedTx.orderCode} đang chờ đối soát thanh toán
                  </h3>
                  <p className="text-sm text-amber-900 dark:text-amber-200">
                    Hệ thống đang bật chế độ duyệt thủ công. Quản trị viên H2T sẽ đối chiếu mã chuyển khoản{' '}
                    <strong className="font-mono">{completedTx.paymentReferenceCode}</strong> và kích hoạt mã học gửi tới{' '}
                    <strong className="font-medium">{completedTx.buyerEmail}</strong> ngay sau khi xác nhận tiền vào tài khoản.
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex items-start gap-4 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 rounded-xl p-5">
                <CheckCircle2
                  className="w-7 h-7 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <h3 className="font-display text-lg font-bold text-emerald-950 dark:text-emerald-100">
                    Giao dịch {completedTx.orderCode} đã hoàn tất
                  </h3>
                  <p className="text-sm text-emerald-900 dark:text-emerald-200">
                    Hệ thống đã gửi <strong>Mã học vào lớp</strong> tới email{' '}
                    <strong className="font-medium">{completedTx.buyerEmail}</strong>{' '}
                    và thông báo tới{' '}
                    {completedTx.affiliateCode
                      ? 'người giới thiệu để hỗ trợ chăm sóc cùng Quản trị viên.'
                      : 'Quản trị viên hệ thống.'}
                  </p>
                </div>
              </div>
            )}

            {/* Study Access Code Banner */}
            <div className="bg-slate-900 dark:bg-slate-950 border border-slate-800 text-white rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs text-slate-300 flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-blue-400" aria-hidden="true" />
                  <span>
                    {completedTx.status === 'pending'
                      ? `Mã học dự kiến (Kích hoạt sau khi đối soát):`
                      : `Mã học kích hoạt đã gửi qua Email (${completedTx.buyerEmail})`}
                  </span>
                </p>
                <p className="font-mono text-2xl font-bold tracking-wider text-blue-300">
                  {completedTx.studyAccessCode}
                </p>
              </div>
              <div className="text-xs text-slate-300 space-y-0.5 sm:text-right">
                <p>SĐT đăng ký: <span className="font-mono text-white">{completedTx.buyerPhone}</span></p>
                <p>Mã thanh toán: <span className="font-mono text-white">{completedTx.paymentReferenceCode}</span></p>
              </div>
            </div>

            <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {completedTx.status === 'pending' ? 'Khóa học đăng ký' : 'Khóa học chính đã mở'}
                </p>
                <p className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                  {completedTx.courseTitle}
                </p>
              </div>
              {completedTx.bonusCourseTitle && (
                <div>
                  <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
                    Khóa học tặng kèm (Mã giới thiệu {completedTx.affiliateCode})
                  </p>
                  <p className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                    {completedTx.bonusCourseTitle} (0 ₫)
                  </p>
                </div>
              )}
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Phương thức thanh toán</p>
                <p className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                  {getPaymentMethodLabel(completedTx.paymentMethod)}
                  {completedTx.bankSelected ? ` (${completedTx.bankSelected})` : ''}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Tổng thanh toán (gồm VAT {completedTx.vatRate}%)</p>
                <p className="font-mono text-lg font-bold text-blue-700 dark:text-blue-400 mt-0.5 tabular-nums">
                  {formatVND(completedTx.totalVND)}
                </p>
              </div>
            </div>

            {provisionedAccountEmail && dispatchedEmail && (
              <div className="border border-blue-200 dark:border-blue-800/80 bg-blue-50/70 dark:bg-blue-950/30 rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-blue-950 dark:text-blue-100">
                    <Mail className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" aria-hidden="true" />
                    <span>
                      Đã tạo tài khoản theo Email <strong>{provisionedAccountEmail}</strong> và gửi mật khẩu tạm vào hộp thư!
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowEmailPreview((v) => !v)}
                    className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    {showEmailPreview ? 'Ẩn nội dung Email' : 'Xem Email đã gửi'}
                  </button>
                </div>
                {showEmailPreview && (
                  <div className="bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-800/60 rounded-lg p-3.5 space-y-2">
                    <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      {dispatchedEmail.subject}
                    </p>
                    <pre className="whitespace-pre-wrap font-sans text-xs text-slate-700 dark:text-slate-300 leading-relaxed select-all">
                      {dispatchedEmail.htmlBody}
                    </pre>
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              {completedTx.eInvoice && (
                <button
                  type="button"
                  onClick={() => onViewEInvoice(completedTx)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 text-sm font-semibold rounded-lg cursor-pointer"
                >
                  <FileText className="w-4 h-4 text-blue-700 dark:text-blue-400" aria-hidden="true" />
                  <span>Xem & Tải Hóa đơn điện tử</span>
                </button>
              )}
              {completedTx.status === 'pending' ? (
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2.5 min-h-[42px] bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-sm font-semibold rounded-lg cursor-pointer"
                >
                  Đóng &amp; Chờ xác nhận
                </button>
              ) : currentUser.role === 'guest' && onOpenLoginWithEmail ? (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenLoginWithEmail(completedTx.buyerEmail);
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[42px] bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-sm font-semibold rounded-lg cursor-pointer"
                >
                  <LogIn className="w-4 h-4" aria-hidden="true" />
                  <span>Đăng nhập &amp; Đổi mật khẩu ngay</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenClassroom(completedTx.courseId);
                  }}
                  className="px-5 py-2.5 min-h-[42px] bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-sm font-semibold rounded-lg cursor-pointer"
                >
                  Dùng mã học vào lớp ngay
                </button>
              )}
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleConfirm}
            className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6"
          >
            {/* Left: Registration Info + Payment Channels + E-Invoice */}
            <div className="lg:col-span-7 space-y-6">
              {/* Step 1: Learner Registration Details */}
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  1. Thông tin đăng ký học & Mã thanh toán
                </h3>
                {currentUser.role === 'guest' && (
                  <div className="bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/80 rounded-xl p-3 text-xs text-blue-950 dark:text-blue-100 leading-relaxed">
                    Bạn đang đăng ký với vai trò <strong>Khách chưa có tài khoản</strong>. Sau khi hoàn tất chuyển khoản, hệ thống sẽ tự động tạo tài khoản theo <strong>Email</strong> bên dưới và gửi mật khẩu tạm vào Email để bạn đăng nhập và đổi mật khẩu.
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Họ và tên học viên *
                    </label>
                    <input
                      type="text"
                      required
                      value={buyerName}
                      onChange={(e) => setBuyerName(e.target.value)}
                      placeholder="Ví dụ: Nguyễn Văn An"
                      className="w-full px-3 py-2.5 min-h-[42px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-700 dark:focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Số điện thoại (SĐT) *
                    </label>
                    <input
                      type="tel"
                      required
                      value={buyerPhone}
                      onChange={(e) => setBuyerPhone(e.target.value)}
                      placeholder="0908 412 889"
                      className="w-full px-3 py-2.5 min-h-[42px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-700 dark:focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Email nhận tài khoản &amp; mã học *
                    </label>
                    <input
                      type="email"
                      required
                      value={buyerEmail}
                      onChange={(e) => setBuyerEmail(e.target.value)}
                      placeholder="hocvien@email.vn"
                      className="w-full px-3 py-2.5 min-h-[42px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-700 dark:focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Mã thanh toán *
                    </label>
                    <input
                      type="text"
                      required
                      value={paymentReferenceCode}
                      onChange={(e) =>
                        setPaymentReferenceCode(e.target.value.toUpperCase())
                      }
                      className="w-full px-3 py-2.5 min-h-[42px] bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-mono font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-700 dark:focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Mã giới thiệu (nếu có)
                    </label>
                    <input
                      type="text"
                      value={affiliateCode}
                      onChange={(e) => setAffiliateCode(e.target.value)}
                      placeholder="Ví dụ: VY2026"
                      className="w-full px-3 py-2.5 min-h-[42px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-mono uppercase text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-700 dark:focus:border-blue-500"
                    />
                  </div>
                </div>

                {/* Bonus Gift Course Selector when Referral Code is entered */}
                {hasValidReferral && (
                  <div className="bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 rounded-xl p-4 space-y-2.5">
                    <div className="flex items-start gap-2 text-xs text-blue-900 dark:text-blue-200">
                      <Gift className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0 mt-0.5" aria-hidden="true" />
                      <div>
                        <p className="font-semibold">
                          Ưu đãi mã giới thiệu {normalizedRef}
                          {matchedReferrer ? ` (${matchedReferrer.name})` : ''}: Giảm 5% & Tặng thêm 1 khóa học tùy chọn
                        </p>
                        <p className="text-blue-800 dark:text-blue-300 mt-0.5">
                          Người giới thiệu sẽ nhận thông báo để chăm sóc và hỗ trợ bạn trong suốt quá trình học.
                        </p>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
                        Chọn 1 khóa học tặng kèm miễn phí (0 ₫):
                      </label>
                      <select
                        value={bonusCourseId}
                        onChange={(e) => setBonusCourseId(e.target.value)}
                        className="w-full px-3 py-2 min-h-[40px] bg-white dark:bg-slate-950 border border-blue-300 dark:border-blue-700 rounded-lg text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-700 dark:focus:border-blue-500"
                      >
                        {bonusCandidates.map((bc) => (
                          <option key={bc.id} value={bc.id}>
                            Tặng kèm: {bc.title} (Trị giá {formatVND(bc.priceVND)})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}
              </div>

              {/* Step 2: Payment Method */}
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  2. Chọn phương thức thanh toán
                </h3>
                <div className="space-y-2">
                  {availableChannels.map((ch) => {
                    const selected = paymentMethod === ch.id;
                    const isDefault = ch.id === paymentSettings.defaultMethod;
                    return (
                      <label
                        key={ch.id}
                        className={`flex items-center justify-between gap-3 p-3 min-h-[52px] rounded-xl border cursor-pointer transition-colors ${
                          selected
                            ? 'border-blue-700 dark:border-blue-500 bg-blue-50/50 dark:bg-blue-950/40'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <input
                            type="radio"
                            name="payment-channel"
                            checked={selected}
                            onChange={() => setPaymentMethod(ch.id)}
                            className="accent-blue-700 dark:accent-blue-500 w-4 h-4 shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                              {ch.title}
                              {isDefault && (
                                <span className="ml-2 text-[11px] font-medium text-blue-700 dark:text-blue-400">
                                  · Mặc định
                                </span>
                              )}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                              {ch.subtitle}
                            </p>
                          </div>
                        </div>
                        <span className="text-xs font-medium text-slate-600 dark:text-slate-400 shrink-0">
                          {ch.badge}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {(paymentMethod === 'internet_banking' ||
                paymentMethod === 'vietqr') && (
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Ngân hàng thanh toán
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {BANKS.map((bank) => (
                      <button
                        key={bank}
                        type="button"
                        onClick={() => setSelectedBank(bank)}
                        className={`px-3 py-1.5 min-h-[36px] text-xs font-medium rounded-lg border cursor-pointer ${
                          selectedBank === bank
                            ? 'border-blue-700 dark:border-blue-500 bg-blue-700 dark:bg-blue-600 text-white'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                        }`}
                      >
                        {bank}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Optional Electronic Invoice Toggle */}
              <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-4 bg-slate-50/60 dark:bg-slate-950/50">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={requestInvoice}
                    onChange={(e) => setRequestInvoice(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-blue-700 dark:accent-blue-500"
                  />
                  <div>
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                      <Building2
                        className="w-4 h-4 text-blue-700 dark:text-blue-400"
                        aria-hidden="true"
                      />
                      <span>Xuất hóa đơn điện tử VAT ngay sau giao dịch</span>
                    </span>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Hóa đơn điện tử có mã Cơ quan Thuế được phát hành tức thì và gửi qua email.
                    </p>
                  </div>
                </label>

                {requestInvoice && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Mã số thuế (MST)
                      </label>
                      <input
                        type="text"
                        value={taxCode}
                        onChange={(e) => setTaxCode(e.target.value)}
                        placeholder="0316928471"
                        className="w-full px-3 py-2 min-h-[40px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-700 dark:focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Email nhận hóa đơn
                      </label>
                      <input
                        type="email"
                        value={invoiceEmail}
                        onChange={(e) => setInvoiceEmail(e.target.value)}
                        className="w-full px-3 py-2 min-h-[40px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-700 dark:focus:border-blue-500"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Tên công ty / Tổ chức
                      </label>
                      <input
                        type="text"
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                        className="w-full px-3 py-2 min-h-[40px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-700 dark:focus:border-blue-500"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Địa chỉ trụ sở trên hóa đơn
                      </label>
                      <input
                        type="text"
                        value={companyAddress}
                        onChange={(e) => setCompanyAddress(e.target.value)}
                        className="w-full px-3 py-2 min-h-[40px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-700 dark:focus:border-blue-500"
                      />
                    </div>
                  </div>
                )}
              </div>

              {errorMsg && (
                <p className="text-xs font-medium text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/70 rounded-lg px-3 py-2">
                  {errorMsg}
                </p>
              )}
            </div>

            {/* Right: QR Preview & Tax Summary */}
            <div className="lg:col-span-5 space-y-4">
              <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Khóa học đăng ký</p>
                  <p className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                    {course.title}
                  </p>
                  {selectedBonusCourse && (
                    <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium mt-1">
                      + Tặng kèm: {selectedBonusCourse.title} (0 ₫)
                    </p>
                  )}
                </div>

                {/* Tax & Price Breakdown */}
                <div className="border-t border-slate-200 dark:border-slate-800 pt-3 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-600 dark:text-slate-400">Học phí gốc</span>
                    <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      {formatVND(subtotal)}
                    </span>
                  </div>
                  {discount > 0 && (
                    <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                      <span>Ưu đãi mã {normalizedRef} (-5%)</span>
                      <span className="font-mono tabular-nums">
                        -{formatVND(discount)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-slate-600 dark:text-slate-400">
                      Thuế GTGT tự động ({vatRate}%)
                    </span>
                    <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      {formatVND(vatAmount)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-slate-200 dark:border-slate-800 text-sm font-bold text-slate-900 dark:text-white">
                    <span>Tổng thanh toán</span>
                    <span className="font-mono text-base text-blue-700 dark:text-blue-400 tabular-nums">
                      {formatVND(grandTotal)}
                    </span>
                  </div>
                </div>

                {/* Dynamic QR / Channel Gateway Box */}
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col items-center text-center space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {paymentMethod === 'internet_banking' ? (
                      <CreditCard
                        className="w-4 h-4 text-blue-700 dark:text-blue-400"
                        aria-hidden="true"
                      />
                    ) : paymentMethod === 'vietqr' ? (
                      <QrCode
                        className="w-4 h-4 text-blue-700 dark:text-blue-400"
                        aria-hidden="true"
                      />
                    ) : (
                      <Smartphone
                        className="w-4 h-4 text-blue-700 dark:text-blue-400"
                        aria-hidden="true"
                      />
                    )}
                    <span>
                      {getPaymentMethodLabel(paymentMethod)}
                      {paymentMethod === 'internet_banking' ||
                      paymentMethod === 'vietqr'
                        ? ` · ${selectedBank}`
                        : ''}
                    </span>
                  </div>

                  <svg
                    viewBox="0 0 21 21"
                    className="w-32 h-32 p-2 border border-slate-200 rounded-lg bg-white"
                    aria-label="Mã QR thanh toán"
                  >
                    {qrMatrix.map((row, r) =>
                      row.map(
                        (cell, c) =>
                          cell && (
                            <rect
                              key={`${r}-${c}`}
                              x={c}
                              y={r}
                              width={1}
                              height={1}
                              fill="#0F172A"
                            />
                          )
                      )
                    )}
                  </svg>

                  <div className="w-full pt-1 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-300 space-y-0.5">
                    {paymentMethod === 'vietqr' || paymentMethod === 'internet_banking' ? (
                      <>
                        <p className="font-semibold text-slate-800 dark:text-slate-100">
                          {paymentSettings.receivingBankName} ·{' '}
                          <span className="font-mono">{paymentSettings.receivingAccountNumber}</span>
                        </p>
                        <p>{paymentSettings.receivingAccountHolder}</p>
                      </>
                    ) : paymentMethod === 'momo' ? (
                      <p className="font-semibold text-slate-800 dark:text-slate-100">
                        Ví MoMo: <span className="font-mono">{paymentSettings.momoPhone}</span> ·{' '}
                        {paymentSettings.receivingAccountHolder}
                      </p>
                    ) : paymentMethod === 'zalopay' ? (
                      <p className="font-semibold text-slate-800 dark:text-slate-100">
                        Ví ZaloPay: <span className="font-mono">{paymentSettings.zalopayPhone}</span> ·{' '}
                        {paymentSettings.receivingAccountHolder}
                      </p>
                    ) : (
                      <p className="font-semibold text-slate-800 dark:text-slate-100">
                        Viettel Money: <span className="font-mono">{paymentSettings.viettelPayPhone}</span> ·{' '}
                        {paymentSettings.receivingAccountHolder}
                      </p>
                    )}
                    <p className="text-slate-500 dark:text-slate-400">
                      Nội dung CK:{' '}
                      <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                        {paymentReferenceCode}
                      </span>
                    </p>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 min-h-[44px] bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
                >
                  {submitting
                    ? 'Đang xử lý thanh toán...'
                    : `Xác nhận đã thanh toán ${formatVND(grandTotal)}`}
                </button>

                <p className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 text-center">
                  <ShieldCheck
                    className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0"
                    aria-hidden="true"
                  />
                  <span>
                    {paymentSettings.autoApproveOrders
                      ? 'Cấp mã học tự động qua Email sau khi thanh toán'
                      : 'Đơn hàng sẽ được Quản trị viên đối soát & cấp mã học'}
                  </span>
                </p>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
