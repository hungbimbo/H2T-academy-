import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  FileText,
  Globe,
  Image as ImageIcon,
  KeyRound,
  Lock,
  Mail,
  MessageCircle,
  Pencil,
  Play,
  Plus,
  QrCode,
  RefreshCw,
  RotateCcw,
  Send,
  Settings,
  ShieldCheck,
  Smartphone,
  Trash2,
  Upload,
  Webhook,
  X,
} from 'lucide-react';
import {
  AffiliatePayout,
  Article,
  Course,
  DomainRecord,
  EmailDispatchLog,
  Member,
  PaymentMethod,
  PaymentSettings,
  SiteSettings,
  TaxSettings,
  Transaction,
  UserRole,
} from '../types';
import {
  downloadTextFile,
  formatDateOnlyVN,
  formatDateTimeVN,
  formatNumberVN,
  formatVND,
  getPaymentMethodLabel,
  getRoleLabel,
} from '../utils/format';
import {
  isSafeHttpUrl,
  isSafeImageSrc,
  readAndCompressImageFile,
} from '../utils/mediaStorage';
import {
  buildDomainDnsRecord,
  isValidDomainHostname,
  normalizeDomainHostname,
  verifyDomainDnsLookup,
} from '../utils/domainUtils';
import { ArticleEditorModal } from './ArticleEditorModal';
import { CourseArtwork } from './CourseArtwork';
import { CourseEditorModal } from './CourseEditorModal';
import { H2TLogo } from './H2TLogo';

interface AdminDashboardProps {
  members: Member[];
  courses: Course[];
  articles: Article[];
  transactions: Transaction[];
  payouts: AffiliatePayout[];
  taxSettings: TaxSettings;
  paymentSettings: PaymentSettings;
  siteSettings: SiteSettings;
  emailLogs: EmailDispatchLog[];
  onUpdateTaxSettings: (next: TaxSettings) => void;
  onUpdatePaymentSettings: (next: PaymentSettings) => void;
  onUpdateSiteSettings: (next: SiteSettings) => void;
  currentAdminId: string;
  onApproveTransaction: (txId: string) => void;
  onApprovePayout: (payoutId: string) => void;
  onToggleMemberStatus: (memberId: string) => void;
  onResetMemberDevices: (memberId: string) => void;
  onChangeMemberRole: (memberId: string, nextRole: UserRole) => void;
  onResetMemberPassword: (memberId: string) => void;
  onAddMember: (payload: { name: string; email: string; phone: string; role: UserRole }) => void;
  onSendProgressEmailBatch: () => void;
  onSaveCourse: (course: Course, isNew: boolean) => void;
  onDeleteCourse: (courseId: string) => void;
  onSaveArticle: (article: Article, isNew: boolean) => void;
  onDeleteArticle: (articleId: string) => void;
  onResetContentToDefault: () => void;
  onOpenClassroom: (courseId: string) => void;
}

const ALL_PAYMENT_CHANNELS: { id: PaymentMethod; label: string; desc: string }[] = [
  { id: 'vietqr', label: 'Chuyển khoản QR Code (VietQR)', desc: 'Napas 24/7, đối soát tự động qua nội dung chuyển khoản' },
  { id: 'momo', label: 'Ví điện tử MoMo', desc: 'Quét QR MoMo hoặc liên kết ứng dụng MoMo' },
  { id: 'zalopay', label: 'Ví điện tử ZaloPay', desc: 'Thanh toán nhanh qua ZaloPay QR' },
  { id: 'viettel_pay', label: 'Ví Viettel Money', desc: 'Thanh toán trực tiếp từ ViettelPay / Viettel Money' },
  { id: 'internet_banking', label: 'Internet Banking / Thẻ ATM nội địa', desc: 'Chuyển khoản qua ứng dụng ngân hàng (VCB, TCB, MB, BIDV, ACB)' },
];

const GATEWAY_GUIDES: {
  id: PaymentSettings['gatewayProvider'];
  name: string;
  shortLabel: string;
  feeNote: string;
  credentials: string[];
  steps: string[];
  samplePayload: string;
}[] = [
  {
    id: 'vietqr_sepay',
    name: 'VietQR + SePay / Casso (Đối soát biến động số dư)',
    shortLabel: 'VietQR · SePay / Casso',
    feeNote: '0% phí cổng · Phù hợp chuyển khoản ngân hàng trực tiếp 24/7',
    credentials: [
      'Số tài khoản ngân hàng doanh nghiệp / cá nhân nhận tiền (VD: Techcombank, MBBank, ACB)',
      'API Token / Webhook Secret từ trang quản trị SePay hoặc Casso',
      'Tiền tố mã nội dung chuyển khoản (Transfer Prefix, VD: TT-H2T)',
    ],
    steps: [
      'Đăng ký tài khoản tại SePay.vn hoặc Casso.vn và liên kết tài khoản ngân hàng nhận tiền của H2T.',
      'Khai báo Webhook URL của hệ thống vào mục Cấu hình Webhook trên SePay/Casso.',
      'Đặt tiền tố nội dung chuyển khoản khớp với trường "Tiền tố mã thanh toán" bên trên (ví dụ TT-H2T) để hệ thống tách đúng mã đơn.',
      'Khi có giao dịch khớp số tiền & mã thanh toán, backend xác thực chữ ký Bearer Token rồi chuyển trạng thái đơn sang Hoàn tất và cấp mã học.',
    ],
    samplePayload: `{
  "id": 928410,
  "gateway": "Techcombank",
  "transactionDate": "2026-12-01 14:25:10",
  "accountNumber": "19038849201188",
  "transferType": "in",
  "transferAmount": 1933200,
  "content": "TT-H2T-4821 Nguyen Van A",
  "referenceCode": "FT26335819201"
}`,
  },
  {
    id: 'payos',
    name: 'PayOS (Cổng thanh toán QR tự động chuẩn VietQR Pro)',
    shortLabel: 'PayOS',
    feeNote: 'Khớp lệnh tức thì 1-3 giây · Không cần đọc biến động SMS thủ công',
    credentials: [
      'PAYOS_CLIENT_ID (Lấy từ kênh thanh toán trên my.payos.vn)',
      'PAYOS_API_KEY (Khóa gọi API tạo Payment Link)',
      'PAYOS_CHECKSUM_KEY (Dùng để ký HMAC-SHA256 và xác thực Webhook)',
    ],
    steps: [
      'Tạo Kênh thanh toán trên PayOS và liên kết ngân hàng thụ hưởng (VietQR Pro).',
      'Lưu 3 biến môi trường PAYOS_CLIENT_ID, PAYOS_API_KEY, PAYOS_CHECKSUM_KEY trên máy chủ backend (.env).',
      'Cấu hình Webhook URL tại dashboard PayOS trỏ về endpoint nhận giao dịch bên dưới.',
      'Backend kiểm tra chữ ký `signature` bằng Checksum Key trước khi mở khóa học và xuất hóa đơn VAT điện tử.',
    ],
    samplePayload: `{
  "code": "00",
  "desc": "success",
  "data": {
    "orderCode": 202612014821,
    "amount": 1933200,
    "description": "TT-H2T-4821",
    "accountNumber": "19038849201188",
    "reference": "PAYOS-991024",
    "transactionDateTime": "2026-12-01 14:25:12"
  },
  "signature": "8f3c...hmac_sha256..."
}`,
  },
  {
    id: 'momo_business',
    name: 'MoMo Business & ZaloPay Merchant',
    shortLabel: 'MoMo · ZaloPay',
    feeNote: 'Thanh toán 1 chạm qua app ví · Phí giao dịch theo hợp đồng Merchant',
    credentials: [
      'Partner Code / App ID do MoMo Business hoặc ZaloPay cấp',
      'Access Key & Secret Key (hoặc Key1 / Key2 với ZaloPay) để ký HMAC SHA256',
      'Notify / IPN URL (HTTPS công khai, không chặn tường lửa)',
    ],
    steps: [
      'Đăng ký tài khoản Doanh nghiệp trên MoMo Business (business.momo.vn) hoặc ZaloPay Merchant.',
      'Lấy bộ Partner Code, Access Key, Secret Key từ mục Tích hợp API (Production).',
      'Cài đặt IPN URL trỏ về Webhook Endpoint của H2T để nhận kết quả thanh toán bất đồng bộ (`resultCode === 0`).',
      'Thử nghiệm đơn hàng 10.000 ₫ trên môi trường Sandbox trước khi bật Production.',
    ],
    samplePayload: `{
  "partnerCode": "MOMOH2T2026",
  "orderId": "H2T-20261201-4821",
  "requestId": "REQ-4821",
  "amount": 1933200,
  "orderInfo": "Thanh toan khoa hoc H2T",
  "transId": 4092817263,
  "resultCode": 0,
  "message": "Successful.",
  "signature": "a491...hmac_sha256..."
}`,
  },
  {
    id: 'vnpay',
    name: 'VNPay QR & Thẻ ATM nội địa (Napas)',
    shortLabel: 'VNPay QR & ATM',
    feeNote: 'Hỗ trợ hơn 40 ngân hàng & thẻ ATM/Visa/Mastercard qua cổng VNPay',
    credentials: [
      'vnp_TmnCode (Mã website / Terminal ID do VNPay cấp)',
      'vnp_HashSecret (Chuỗi bí mật tạo chữ ký vnp_SecureHash)',
      'Return URL & IPN URL đã khai báo với kỹ thuật VNPay',
    ],
    steps: [
      'Ký hợp đồng Merchant với VNPay và nhận thông số Sandbox (vnp_TmnCode, vnp_HashSecret).',
      'Cấu hình Return URL cho học viên quay lại phòng học và IPN URL cho máy chủ cập nhật trạng thái đơn.',
      'Đảm bảo IPN Endpoint kiểm tra đúng `vnp_SecureHash`, mã đơn `vnp_TxnRef`, và số tiền `vnp_Amount / 100`.',
      'Hoàn tất bộ test case nghiệm thu của VNPay để nhận thông số Live.',
    ],
    samplePayload: `{
  "vnp_TmnCode": "H2TACAD1",
  "vnp_TxnRef": "H2T-20261201-4821",
  "vnp_Amount": "193320000",
  "vnp_BankCode": "VNPAYQR",
  "vnp_ResponseCode": "00",
  "vnp_TransactionStatus": "00",
  "vnp_TransactionNo": "14682910",
  "vnp_SecureHash": "9c2e...sha512..."
}`,
  },
];

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  members,
  courses,
  articles,
  transactions,
  payouts,
  taxSettings,
  paymentSettings,
  siteSettings,
  emailLogs,
  onUpdateTaxSettings,
  onUpdatePaymentSettings,
  onUpdateSiteSettings,
  currentAdminId,
  onApproveTransaction,
  onApprovePayout,
  onToggleMemberStatus,
  onResetMemberDevices,
  onChangeMemberRole,
  onResetMemberPassword,
  onAddMember,
  onSendProgressEmailBatch,
  onSaveCourse,
  onDeleteCourse,
  onSaveArticle,
  onDeleteArticle,
  onResetContentToDefault,
  onOpenClassroom,
}) => {
  const [activeTab, setActiveTab] = useState<
    'revenue' | 'courses' | 'articles' | 'payments' | 'site' | 'tax' | 'members' | 'emails'
  >('revenue');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [memberSearch, setMemberSearch] = useState('');
  const [previewEmail, setPreviewEmail] = useState<EmailDispatchLog | null>(null);

  // Course & Article management state
  const [courseSearch, setCourseSearch] = useState('');
  const [courseCatFilter, setCourseCatFilter] = useState('all');
  const [editingCourse, setEditingCourse] = useState<Course | null | undefined>(undefined);
  const [confirmDeleteCourseId, setConfirmDeleteCourseId] = useState<string | null>(null);

  const [articleSearch, setArticleSearch] = useState('');
  const [articleCatFilter, setArticleCatFilter] = useState('all');
  const [editingArticle, setEditingArticle] = useState<Article | null | undefined>(undefined);
  const [confirmDeleteArticleId, setConfirmDeleteArticleId] = useState<string | null>(null);
  const [confirmResetContent, setConfirmResetContent] = useState(false);

  // Add Member Modal state
  const [showAddMember, setShowAddMember] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('student');
  const [taxSavedMsg, setTaxSavedMsg] = useState<string | null>(null);
  const [paymentSavedMsg, setPaymentSavedMsg] = useState<string | null>(null);
  const [emailConfigSavedMsg, setEmailConfigSavedMsg] = useState<string | null>(null);
  const [copiedWebhook, setCopiedWebhook] = useState(false);
  const [copiedPayload, setCopiedPayload] = useState(false);
  const [simOrderAmount, setSimOrderAmount] = useState(2000000);
  const [previewProofImage, setPreviewProofImage] = useState<{
    src: string;
    orderCode: string;
    buyerName: string;
  } | null>(null);
  const [qrUploadError, setQrUploadError] = useState<string | null>(null);
  const [zaloQrUploadError, setZaloQrUploadError] = useState<string | null>(null);
  const [copiedTxZaloId, setCopiedTxZaloId] = useState<string | null>(null);
  const [recentlyApprovedOrder, setRecentlyApprovedOrder] = useState<{
    orderCode: string;
    buyerName: string;
    buyerEmail: string;
    studyAccessCode: string;
  } | null>(null);

  // Site settings & Custom Domain state (Admin only)
  const [newDomainInput, setNewDomainInput] = useState('');
  const [domainError, setDomainError] = useState<string | null>(null);
  const [checkingDomainId, setCheckingDomainId] = useState<string | null>(null);
  const [copiedDnsKey, setCopiedDnsKey] = useState<string | null>(null);
  const [siteSavedMsg, setSiteSavedMsg] = useState<string | null>(null);

  const pendingTransactions = useMemo(
    () => transactions.filter((t) => t.status === 'pending'),
    [transactions]
  );

  const pendingPayouts = useMemo(
    () => payouts.filter((p) => p.status === 'processing'),
    [payouts]
  );

  const activeGuide = useMemo(
    () =>
      GATEWAY_GUIDES.find((g) => g.id === paymentSettings.gatewayProvider) ||
      GATEWAY_GUIDES[0],
    [paymentSettings.gatewayProvider]
  );

  const revenueSummary = useMemo(() => {
    const completed = transactions.filter((t) => t.status === 'completed');
    const grossTotal = completed.reduce((s, t) => s + t.totalVND, 0);
    const totalVat = completed.reduce((s, t) => s + t.vatAmountVND, 0);
    const totalAffiliate = completed.reduce((s, t) => s + t.affiliateCommissionVND, 0);
    const netRevenue = grossTotal - totalVat - totalAffiliate;

    const byMethod: Record<PaymentMethod, number> = {
      vietqr: 0,
      momo: 0,
      zalopay: 0,
      viettel_pay: 0,
      internet_banking: 0,
    };
    completed.forEach((t) => {
      byMethod[t.paymentMethod] += t.totalVND;
    });

    return { grossTotal, totalVat, totalAffiliate, netRevenue, byMethod, count: completed.length };
  }, [transactions]);

  const filteredMembers = useMemo(() => {
    return members.filter((m) => {
      const matchRole = roleFilter === 'all' || m.role === roleFilter;
      const q = memberSearch.trim().toLowerCase();
      const matchQ =
        !q ||
        m.name.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        m.affiliateCode.toLowerCase().includes(q);
      return matchRole && matchQ;
    });
  }, [members, roleFilter, memberSearch]);

  const filteredCourses = useMemo(() => {
    const q = courseSearch.trim().toLowerCase();
    return courses.filter((c) => {
      const matchCat = courseCatFilter === 'all' || c.category === courseCatFilter;
      const matchQ =
        !q ||
        c.title.toLowerCase().includes(q) ||
        c.subtitle.toLowerCase().includes(q) ||
        c.instructorName.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q);
      return matchCat && matchQ;
    });
  }, [courses, courseSearch, courseCatFilter]);

  const articleCategories = useMemo(
    () => Array.from(new Set(articles.map((a) => a.category))),
    [articles]
  );

  const filteredArticles = useMemo(() => {
    const q = articleSearch.trim().toLowerCase();
    return articles.filter((a) => {
      const matchCat = articleCatFilter === 'all' || a.category === articleCatFilter;
      const matchQ =
        !q ||
        a.title.toLowerCase().includes(q) ||
        a.excerpt.toLowerCase().includes(q) ||
        a.authorName.toLowerCase().includes(q);
      return matchCat && matchQ;
    });
  }, [articles, articleSearch, articleCatFilter]);

  const handleExportRevenueReport = () => {
    const header = 'ChiTieu,GiaTriVND\n';
    const body = [
      `TongDoanhThuGop,${revenueSummary.grossTotal}`,
      `TongThueGTGT_VAT,${revenueSummary.totalVat}`,
      `TongHoaHongAffiliate,${revenueSummary.totalAffiliate}`,
      `DoanhThuThuanSauThue,${revenueSummary.netRevenue}`,
      `SoDonHangHoanTat,${revenueSummary.count}`,
    ].join('\n');
    downloadTextFile('bao_cao_doanh_thu_h2t.csv', '\uFEFF' + header + body, 'text/csv;charset=utf-8');
  };

  const simVat = taxSettings.vatEnabled
    ? Math.round((simOrderAmount * taxSettings.defaultVatRate) / 100)
    : 0;

  return (
    <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-8 pb-24 md:pb-12 space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <H2TLogo size="xs" />
            <span>Trung tâm Quản trị Hệ thống · Thương hiệu H2T</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white mt-1">
            Báo cáo Doanh thu, Thuế tự động & Thành viên
          </h1>
        </div>
        <button
          type="button"
          onClick={handleExportRevenueReport}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[40px] bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap"
        >
          <Download className="w-4 h-4" aria-hidden="true" />
          <span>Xuất báo cáo doanh thu CSV</span>
        </button>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {[
          { id: 'revenue', label: 'Báo cáo doanh thu' },
          { id: 'courses', label: `Quản lý khóa học (${courses.length})` },
          { id: 'articles', label: `Quản lý bài đăng (${articles.length})` },
          {
            id: 'payments',
            label:
              pendingTransactions.length + pendingPayouts.length > 0
                ? `Ngân hàng & Duyệt (${pendingTransactions.length + pendingPayouts.length})`
                : 'Cài đặt Ngân hàng & QR',
          },
          {
            id: 'site',
            label: `Cài đặt trang & Tên miền (${siteSettings.domains.length})`,
          },
          { id: 'tax', label: 'Cài đặt thuế tự động' },
          { id: 'members', label: `Quản lý thành viên (${members.length})` },
          { id: 'emails', label: `Email tự động (${emailLogs.length})` },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id as typeof activeTab)}
            className={`px-4 py-2 min-h-[40px] text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              activeTab === tab.id
                ? 'bg-blue-700 dark:bg-blue-600 text-white'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: Revenue Analytics */}
      {activeTab === 'revenue' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">Tổng doanh thu gộp (có VAT)</p>
              <p className="font-mono text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
                {formatVND(revenueSummary.grossTotal)}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                Trên {revenueSummary.count} giao dịch thành công
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">Thuế GTGT đã thu hộ</p>
              <p className="font-mono text-2xl font-bold text-amber-700 dark:text-amber-400 mt-1 tabular-nums">
                {formatVND(revenueSummary.totalVat)}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Thuế suất cấu hình: {taxSettings.vatEnabled ? `${taxSettings.defaultVatRate}%` : '0%'}
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">Chi phí hoa hồng Affiliate</p>
              <p className="font-mono text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
                {formatVND(revenueSummary.totalAffiliate)}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Đã quy đổi điểm thưởng</p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">Doanh thu thuần sau thuế</p>
              <p className="font-mono text-2xl font-bold text-blue-700 dark:text-blue-400 mt-1 tabular-nums">
                {formatVND(revenueSummary.netRevenue)}
              </p>
              <p className="text-xs text-emerald-700 dark:text-emerald-400 mt-1 font-medium">
                Sẵn sàng chia sẻ giảng viên
              </p>
            </div>
          </div>

          {/* Channel Breakdown Chart */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Phân bổ doanh thu theo kênh thanh toán
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400">Đơn vị: VNĐ</span>
            </div>
            <div className="space-y-3">
              {(Object.entries(revenueSummary.byMethod) as [PaymentMethod, number][]).map(
                ([method, val]) => {
                  const pct =
                    revenueSummary.grossTotal > 0
                      ? Math.round((val / revenueSummary.grossTotal) * 100)
                      : 0;
                  return (
                    <div key={method} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-slate-800 dark:text-slate-200">
                          {getPaymentMethodLabel(method)}
                        </span>
                        <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100 font-semibold">
                          {formatVND(val)} ({pct}%)
                        </span>
                      </div>
                      <div className="w-full h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div
                          style={{ width: `${Math.max(pct, 2)}%` }}
                          className="h-full bg-blue-700 dark:bg-blue-500 rounded-full"
                        />
                      </div>
                    </div>
                  );
                }
              )}
            </div>
          </div>

          {/* Admin Live Enrollment & Payment Notification Log */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                Thông báo đăng ký mới & Cấp mã học cho Quản trị viên
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {transactions.length} lượt đăng ký
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 px-4 font-medium">Học viên (SĐT / Email)</th>
                    <th className="py-2.5 px-4 font-medium">Mã thanh toán / Mã học</th>
                    <th className="py-2.5 px-4 font-medium">Khóa học & Quà tặng</th>
                    <th className="py-2.5 px-4 font-medium">Người giới thiệu</th>
                    <th className="py-2.5 px-4 font-medium text-right">Tổng tiền</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {transactions.slice(0, 6).map((tx) => (
                    <tr key={tx.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900 dark:text-slate-100">{tx.buyerName}</p>
                        <p className="text-slate-500 dark:text-slate-400 font-mono">
                          {tx.buyerPhone} · {tx.buyerEmail}
                        </p>
                      </td>
                      <td className="py-3 px-4 font-mono">
                        <p className="text-slate-900 dark:text-slate-100">{tx.paymentReferenceCode}</p>
                        <p className="text-blue-700 dark:text-blue-400 font-semibold">{tx.studyAccessCode}</p>
                      </td>
                      <td className="py-3 px-4 max-w-[240px]">
                        <p className="font-medium text-slate-900 dark:text-slate-100 truncate">{tx.courseTitle}</p>
                        {tx.bonusCourseTitle && (
                          <p className="text-[11px] text-emerald-700 dark:text-emerald-400 truncate">
                            Tặng kèm: {tx.bonusCourseTitle}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {tx.affiliateCode ? (
                          <div>
                            <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                              {tx.affiliateCode}
                            </span>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              {tx.careStatus === 'supported' ? 'Đã chăm sóc' : 'Đã báo CTV chăm sóc'}
                            </p>
                          </div>
                        ) : (
                          <span className="text-slate-400 dark:text-slate-500">Đăng ký trực tiếp</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                        {formatVND(tx.totalVND)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Course Management (CRUD) */}
      {activeTab === 'courses' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="search"
                value={courseSearch}
                onChange={(e) => setCourseSearch(e.target.value)}
                placeholder="Tìm tên khóa học, mã khóa, giảng viên..."
                className="px-3 py-2 min-h-[40px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 w-full sm:w-64"
              />
              <select
                value={courseCatFilter}
                onChange={(e) => setCourseCatFilter(e.target.value)}
                className="px-3 py-2 min-h-[40px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-900 dark:text-slate-100"
              >
                <option value="all">Tất cả danh mục</option>
                <option value="Gói Học Chính Thức">Gói Học Chính Thức</option>
                <option value="Creative & Content Ads">Creative &amp; Content Ads</option>
                <option value="Kỹ thuật Pixel & CAPI">Kỹ thuật Pixel &amp; CAPI</option>
                <option value="Tối ưu & Scale Ngân sách">Tối ưu &amp; Scale Ngân sách</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {confirmResetContent ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onResetContentToDefault();
                      setConfirmResetContent(false);
                    }}
                    className="px-3 py-2 min-h-[40px] bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    Xác nhận khôi phục
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmResetContent(false)}
                    className="px-3 py-2 min-h-[40px] border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    Hủy
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmResetContent(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Khôi phục mặc định</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setEditingCourse(null)}
                className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Thêm khóa học mới</span>
              </button>
            </div>
          </div>

          {filteredCourses.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-3">
              <BookOpen className="w-7 h-7 text-slate-400 mx-auto" aria-hidden="true" />
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Chưa có khóa học phù hợp bộ lọc
              </p>
              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setCourseSearch('');
                    setCourseCatFilter('all');
                  }}
                  className="px-3.5 py-2 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-lg cursor-pointer"
                >
                  Xóa bộ lọc
                </button>
                <button
                  type="button"
                  onClick={() => setEditingCourse(null)}
                  className="px-3.5 py-2 bg-blue-700 dark:bg-blue-600 text-white text-xs font-semibold rounded-lg cursor-pointer"
                >
                  Tạo khóa học mới
                </button>
              </div>
            </div>
          ) : (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                      <th className="py-3 px-4 font-semibold">Khóa học</th>
                      <th className="py-3 px-4 font-semibold">Danh mục &amp; Cấp độ</th>
                      <th className="py-3 px-4 font-semibold text-right">Bài học</th>
                      <th className="py-3 px-4 font-semibold text-right">Học phí</th>
                      <th className="py-3 px-4 font-semibold text-right">Hoa hồng</th>
                      <th className="py-3 px-4 font-semibold text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {filteredCourses.map((course) => (
                      <tr
                        key={course.id}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/40"
                      >
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3 min-w-[240px]">
                            <div className="w-16 h-12 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 shrink-0">
                              <CourseArtwork course={course} />
                            </div>
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-900 dark:text-slate-100 line-clamp-1">
                                {course.title}
                              </p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                {course.id} · {course.instructorName} · {course.totalHours} giờ
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          <span>{course.category}</span>
                          <span className="mx-1.5 text-slate-400">·</span>
                          <span className="font-medium text-slate-900 dark:text-slate-100">
                            {course.level}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                          {course.lessons.length} bài
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                          <p className="font-bold text-slate-900 dark:text-white">
                            {formatVND(course.priceVND)}
                          </p>
                          <p className="text-[11px] text-slate-400 line-through">
                            {formatVND(course.originalPriceVND)}
                          </p>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                          {Math.round(course.commissionRate * 100)}%
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingCourse(course)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 hover:bg-blue-100 dark:hover:bg-blue-900/60 text-blue-800 dark:text-blue-300 font-semibold rounded-md cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" aria-hidden="true" />
                              <span>Chỉnh sửa</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenClassroom(course.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-medium rounded-md cursor-pointer"
                            >
                              <Play className="w-3 h-3" aria-hidden="true" />
                              <span>Học thử</span>
                            </button>
                            {confirmDeleteCourseId === course.id ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    onDeleteCourse(course.id);
                                    setConfirmDeleteCourseId(null);
                                  }}
                                  className="px-2.5 py-1.5 min-h-[34px] bg-red-600 hover:bg-red-700 text-white font-semibold rounded-md cursor-pointer"
                                >
                                  Xác nhận xóa
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteCourseId(null)}
                                  className="px-2 py-1.5 min-h-[34px] border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-md cursor-pointer"
                                >
                                  Hủy
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteCourseId(course.id)}
                                aria-label={`Xóa khóa học ${course.title}`}
                                className="p-1.5 min-h-[34px] text-slate-400 hover:text-red-600 dark:hover:text-red-400 rounded-md cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Article / Post Management (CRUD) */}
      {activeTab === 'articles' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="search"
                value={articleSearch}
                onChange={(e) => setArticleSearch(e.target.value)}
                placeholder="Tìm tiêu đề bài đăng, tóm tắt, tác giả..."
                className="px-3 py-2 min-h-[40px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 w-full sm:w-64"
              />
              <select
                value={articleCatFilter}
                onChange={(e) => setArticleCatFilter(e.target.value)}
                className="px-3 py-2 min-h-[40px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-900 dark:text-slate-100"
              >
                <option value="all">Tất cả chuyên mục</option>
                {articleCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => setEditingArticle(null)}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[40px] bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Viết bài đăng mới</span>
            </button>
          </div>

          {filteredArticles.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-3">
              <FileText className="w-7 h-7 text-slate-400 mx-auto" aria-hidden="true" />
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Không tìm thấy bài đăng phù hợp
              </p>
              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setArticleSearch('');
                    setArticleCatFilter('all');
                  }}
                  className="px-3.5 py-2 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-lg cursor-pointer"
                >
                  Xóa bộ lọc
                </button>
                <button
                  type="button"
                  onClick={() => setEditingArticle(null)}
                  className="px-3.5 py-2 bg-blue-700 dark:bg-blue-600 text-white text-xs font-semibold rounded-lg cursor-pointer"
                >
                  Viết bài đăng mới
                </button>
              </div>
            </div>
          ) : (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-200 dark:divide-slate-800 overflow-hidden">
              {filteredArticles.map((art) => {
                const linkedCourse = courses.find((c) => c.id === art.relatedCourseId);
                return (
                  <div
                    key={art.id}
                    className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/40"
                  >
                    <div className="min-w-0 space-y-1.5 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-mono font-semibold text-blue-700 dark:text-blue-400">
                          {art.id}
                        </span>
                        <span>·</span>
                        <span className="font-medium text-slate-700 dark:text-slate-300">
                          {art.category}
                        </span>
                        <span>·</span>
                        <span className="tabular-nums">{art.readMinutes} phút đọc</span>
                        <span>·</span>
                        <span className="tabular-nums">{formatDateOnlyVN(art.publishedAt)}</span>
                      </div>
                      <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                        {art.title}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                        {art.excerpt}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 pt-0.5">
                        <span>Tác giả: {art.authorName}</span>
                        <span>·</span>
                        <span>{art.sections.length} mục nội dung</span>
                        {linkedCourse && (
                          <>
                            <span>·</span>
                            <span className="text-slate-700 dark:text-slate-300 font-medium">
                              Gắn khóa: {linkedCourse.title}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setEditingArticle(art)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 hover:bg-blue-100 dark:hover:bg-blue-900/60 text-blue-800 dark:text-blue-300 text-xs font-semibold rounded-lg cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Chỉnh sửa</span>
                      </button>

                      {confirmDeleteArticleId === art.id ? (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteArticle(art.id);
                              setConfirmDeleteArticleId(null);
                            }}
                            className="px-3 py-2 min-h-[38px] bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-lg cursor-pointer"
                          >
                            Xác nhận xóa
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteArticleId(null)}
                            className="px-2.5 py-2 min-h-[38px] border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-lg cursor-pointer"
                          >
                            Hủy
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteArticleId(art.id)}
                          aria-label={`Xóa bài đăng ${art.title}`}
                          className="p-2 min-h-[38px] border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-red-600 dark:hover:text-red-400 rounded-lg cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: Payment Settings, Reconciliation Queue & Gateway Integration Guide */}
      {activeTab === 'payments' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Payment Channel, Default Method & Min Withdrawal Threshold */}
            <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-blue-700 dark:text-blue-400" aria-hidden="true" />
                  <span>Cấu hình Thanh toán Mặc định &amp; Ngưỡng rút hoa hồng</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Thiết lập kênh thanh toán ưu tiên khi học viên mở cổng đăng ký và ngưỡng rút tiền tối thiểu của Cộng tác viên.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Phương thức thanh toán mặc định
                  </label>
                  <select
                    value={paymentSettings.defaultMethod}
                    onChange={(e) => {
                      const nextDefault = e.target.value as PaymentMethod;
                      const nextEnabled = paymentSettings.enabledMethods.includes(nextDefault)
                        ? paymentSettings.enabledMethods
                        : [...paymentSettings.enabledMethods, nextDefault];
                      onUpdatePaymentSettings({
                        ...paymentSettings,
                        defaultMethod: nextDefault,
                        enabledMethods: nextEnabled,
                      });
                    }}
                    className="w-full px-3 py-2.5 min-h-[42px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-900 dark:text-slate-100"
                  >
                    {ALL_PAYMENT_CHANNELS.map((ch) => (
                      <option key={ch.id} value={ch.id}>
                        {ch.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Ngưỡng rút tiền tối thiểu (VNĐ)
                  </label>
                  <input
                    type="number"
                    min={50000}
                    step={50000}
                    value={paymentSettings.minWithdrawalVND}
                    onChange={(e) =>
                      onUpdatePaymentSettings({
                        ...paymentSettings,
                        minWithdrawalVND: Math.max(50000, Number(e.target.value) || 50000),
                      })
                    }
                    className="w-full px-3 py-2.5 min-h-[42px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
                  />
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {[100000, 200000, 500000, 1000000].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() =>
                          onUpdatePaymentSettings({
                            ...paymentSettings,
                            minWithdrawalVND: preset,
                          })
                        }
                        className={`px-2.5 py-1 text-[11px] font-mono rounded-md border cursor-pointer ${
                          paymentSettings.minWithdrawalVND === preset
                            ? 'bg-blue-700 dark:bg-blue-600 border-blue-700 dark:border-blue-600 text-white'
                            : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        {formatVND(preset)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Enabled Channels Checklist */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Các kênh thanh toán đang bật cho học viên
                </p>
                <div className="grid grid-cols-1 gap-2">
                  {ALL_PAYMENT_CHANNELS.map((ch) => {
                    const checked = paymentSettings.enabledMethods.includes(ch.id);
                    const isDefault = paymentSettings.defaultMethod === ch.id;
                    return (
                      <label
                        key={ch.id}
                        className={`flex items-center justify-between gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                          checked
                            ? 'border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/60'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 opacity-75'
                        }`}
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={isDefault}
                            onChange={(e) => {
                              const nextEnabled = e.target.checked
                                ? [...paymentSettings.enabledMethods, ch.id]
                                : paymentSettings.enabledMethods.filter((m) => m !== ch.id);
                              if (nextEnabled.length === 0) return;
                              onUpdatePaymentSettings({
                                ...paymentSettings,
                                enabledMethods: nextEnabled,
                              });
                            }}
                            className="mt-0.5 w-4 h-4 accent-blue-700 dark:accent-blue-500"
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                              {ch.label}
                              {isDefault && (
                                <span className="ml-2 text-[11px] font-medium text-blue-700 dark:text-blue-400">
                                  · Đang đặt làm mặc định
                                </span>
                              )}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              {ch.desc}
                            </p>
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Admin-Only Payment QR Upload Module */}
              <div className="border border-blue-200 dark:border-blue-800/70 bg-blue-50/40 dark:bg-blue-950/25 rounded-xl p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <QrCode className="w-4 h-4 text-blue-700 dark:text-blue-400" aria-hidden="true" />
                      <span>Tải mã QR nhận tiền từ học viên</span>
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                      Mã QR này hiển thị trực tiếp cho học viên khi thanh toán học phí. Học viên chuyển khoản xong sẽ nhắn Zalo để Admin cấp mã học thủ công.
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-900 dark:bg-blue-900/70 text-white text-[11px] font-semibold">
                    <Lock className="w-3 h-3" aria-hidden="true" />
                    <span>Chỉ Quản trị viên</span>
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-start">
                  <div className="sm:col-span-5 flex flex-col items-center justify-center bg-white dark:bg-slate-950 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-4 text-center space-y-3">
                    {isSafeImageSrc(paymentSettings.uploadedQrImageUrl) ? (
                      <>
                        <img
                          src={paymentSettings.uploadedQrImageUrl}
                          alt="Mã QR nhận tiền của Quản trị viên H2T"
                          className="w-44 h-44 object-contain rounded-lg border border-slate-200 dark:border-slate-800 bg-white p-1"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setQrUploadError(null);
                            onUpdatePaymentSettings({
                              ...paymentSettings,
                              uploadedQrImageUrl: '',
                            });
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/70 rounded-lg hover:bg-red-100 dark:hover:bg-red-900/40 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Xóa ảnh QR</span>
                        </button>
                      </>
                    ) : (
                      <div className="py-4 space-y-2">
                        <ImageIcon className="w-9 h-9 text-slate-400 mx-auto" aria-hidden="true" />
                        <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                          Chưa tải ảnh mã QR ngân hàng / ví điện tử
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Hỗ trợ PNG, JPG, WebP (tối đa 10 MB)
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="sm:col-span-7 space-y-3">
                    <label className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[40px] bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold rounded-lg cursor-pointer">
                      <Upload className="w-4 h-4" aria-hidden="true" />
                      <span>
                        {isSafeImageSrc(paymentSettings.uploadedQrImageUrl)
                          ? 'Thay đổi ảnh mã QR nhận tiền'
                          : 'Tải lên ảnh mã QR nhận tiền'}
                      </span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="sr-only"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (!file) return;
                          setQrUploadError(null);
                          try {
                            const compressed = await readAndCompressImageFile(file, 960, 0.85);
                            onUpdatePaymentSettings({
                              ...paymentSettings,
                              uploadedQrImageUrl: compressed,
                            });
                            setPaymentSavedMsg('Đã tải lên mã QR nhận tiền thành công.');
                          } catch (err) {
                            setQrUploadError(
                              err instanceof Error ? err.message : 'Không thể tải ảnh QR lên.'
                            );
                          }
                        }}
                      />
                    </label>

                    {qrUploadError && (
                      <p className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/70 rounded-lg px-3 py-2">
                        {qrUploadError}
                      </p>
                    )}

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Ghi chú thanh toán hiển thị cho học viên
                      </label>
                      <textarea
                        rows={3}
                        value={paymentSettings.adminPaymentNote || ''}
                        onChange={(e) =>
                          onUpdatePaymentSettings({
                            ...paymentSettings,
                            adminPaymentNote: e.target.value,
                          })
                        }
                        placeholder="Ví dụ: Chuyển khoản đúng số tiền & nội dung CK, sau đó nhắn Zalo Admin để nhận mã học thủ công."
                        className="w-full px-3 py-2 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 leading-relaxed"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Zalo Contact & Manual Study Code Verification Settings */}
              <div className="border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/40 dark:bg-emerald-950/20 rounded-xl p-4 sm:p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <MessageCircle className="w-4 h-4 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                      <span>Cấu hình Liên hệ Zalo Admin &amp; Duyệt cấp mã thủ công</span>
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                      Đã tắt hoàn toàn tự động duyệt đơn &amp; cấp mã tức thì. Sau khi thanh toán, học viên sẽ nhắn tin qua Zalo bên dưới để Quản trị viên đối soát và cấp mã học thủ công.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Tên Zalo Admin / Nhóm nhận mã học
                    </label>
                    <input
                      type="text"
                      value={paymentSettings.zaloGroupName || ''}
                      onChange={(e) =>
                        onUpdatePaymentSettings({
                          ...paymentSettings,
                          zaloGroupName: e.target.value,
                        })
                      }
                      placeholder="Ví dụ: Zalo Admin H2T Academy"
                      className="w-full px-3 py-2 min-h-[40px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Đường dẫn Zalo liên hệ (https://zalo.me/...)
                    </label>
                    <input
                      type="url"
                      value={paymentSettings.zaloGroupUrl || ''}
                      onChange={(e) =>
                        onUpdatePaymentSettings({
                          ...paymentSettings,
                          zaloGroupUrl: e.target.value,
                        })
                      }
                      placeholder="https://zalo.me/0903118900"
                      className="w-full px-3 py-2 min-h-[40px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100"
                    />
                    {paymentSettings.zaloGroupUrl?.trim() &&
                      !isSafeHttpUrl(paymentSettings.zaloGroupUrl) && (
                        <p className="text-[11px] text-red-600 dark:text-red-400 mt-1">
                          Vui lòng nhập đường dẫn hợp lệ bắt đầu bằng https:// hoặc http://
                        </p>
                      )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4 pt-1">
                  {isSafeImageSrc(paymentSettings.zaloQrImageUrl) && (
                    <div className="flex items-center gap-3 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-2">
                      <img
                        src={paymentSettings.zaloQrImageUrl}
                        alt="QR Zalo liên hệ Quản trị viên"
                        className="w-16 h-16 object-contain rounded bg-white"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          onUpdatePaymentSettings({
                            ...paymentSettings,
                            zaloQrImageUrl: '',
                          })
                        }
                        className="text-xs font-semibold text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                      >
                        Xóa QR Zalo
                      </button>
                    </div>
                  )}

                  <label className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[38px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-semibold rounded-lg cursor-pointer">
                    <Upload className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                    <span>
                      {isSafeImageSrc(paymentSettings.zaloQrImageUrl)
                        ? 'Đổi ảnh QR Zalo Admin'
                        : 'Tải lên ảnh QR Zalo Admin (tùy chọn)'}
                    </span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="sr-only"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        setZaloQrUploadError(null);
                        try {
                          const compressed = await readAndCompressImageFile(file, 720, 0.82);
                          onUpdatePaymentSettings({
                            ...paymentSettings,
                            zaloQrImageUrl: compressed,
                          });
                        } catch (err) {
                          setZaloQrUploadError(
                            err instanceof Error ? err.message : 'Không thể tải ảnh QR Zalo.'
                          );
                        }
                      }}
                    />
                  </label>

                  {isSafeHttpUrl(paymentSettings.zaloGroupUrl) && (
                    <a
                      href={paymentSettings.zaloGroupUrl!.trim()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                    >
                      <span>Kiểm tra liên kết Zalo</span>
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  )}
                </div>
                {zaloQrUploadError && (
                  <p className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/70 rounded-lg px-3 py-2">
                    {zaloQrUploadError}
                  </p>
                )}
              </div>

              {/* Receiving Accounts & Schedule */}
              <div className="border-t border-slate-200 dark:border-slate-800 pt-4 space-y-3">
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Thông tin tài khoản nhận thanh toán H2T &amp; Lịch chi trả hoa hồng
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                      Ngân hàng nhận tiền (VietQR)
                    </label>
                    <input
                      type="text"
                      value={paymentSettings.receivingBankName}
                      onChange={(e) =>
                        onUpdatePaymentSettings({
                          ...paymentSettings,
                          receivingBankName: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 min-h-[40px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                      Số tài khoản nhận tiền
                    </label>
                    <input
                      type="text"
                      value={paymentSettings.receivingAccountNumber}
                      onChange={(e) =>
                        onUpdatePaymentSettings({
                          ...paymentSettings,
                          receivingAccountNumber: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 min-h-[40px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                      Chủ tài khoản thụ hưởng
                    </label>
                    <input
                      type="text"
                      value={paymentSettings.receivingAccountHolder}
                      onChange={(e) =>
                        onUpdatePaymentSettings({
                          ...paymentSettings,
                          receivingAccountHolder: e.target.value.toUpperCase(),
                        })
                      }
                      className="w-full px-3 py-2 min-h-[40px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                      Tiền tố mã chuyển khoản
                    </label>
                    <input
                      type="text"
                      value={paymentSettings.transferNotePrefix}
                      onChange={(e) =>
                        onUpdatePaymentSettings({
                          ...paymentSettings,
                          transferNotePrefix: e.target.value.toUpperCase(),
                        })
                      }
                      className="w-full px-3 py-2 min-h-[40px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                      SĐT nhận ví MoMo
                    </label>
                    <input
                      type="text"
                      value={paymentSettings.momoPhone}
                      onChange={(e) =>
                        onUpdatePaymentSettings({
                          ...paymentSettings,
                          momoPhone: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 min-h-[40px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                      SĐT nhận ZaloPay
                    </label>
                    <input
                      type="text"
                      value={paymentSettings.zalopayPhone}
                      onChange={(e) =>
                        onUpdatePaymentSettings({
                          ...paymentSettings,
                          zalopayPhone: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 min-h-[40px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                      SĐT nhận Viettel Money
                    </label>
                    <input
                      type="text"
                      value={paymentSettings.viettelPayPhone}
                      onChange={(e) =>
                        onUpdatePaymentSettings({
                          ...paymentSettings,
                          viettelPayPhone: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 min-h-[40px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                      Lịch chi trả hoa hồng Affiliate
                    </label>
                    <input
                      type="text"
                      value={paymentSettings.payoutScheduleLabel}
                      onChange={(e) =>
                        onUpdatePaymentSettings({
                          ...paymentSettings,
                          payoutScheduleLabel: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 min-h-[40px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    setPaymentSavedMsg(
                      `Đã lưu cài đặt thanh toán: Mặc định ${getPaymentMethodLabel(
                        paymentSettings.defaultMethod
                      )}, ngưỡng rút ${formatVND(paymentSettings.minWithdrawalVND)}.`
                    )
                  }
                  className="px-5 py-2.5 min-h-[42px] bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold rounded-lg cursor-pointer"
                >
                  Lưu cài đặt thanh toán
                </button>
                {paymentSavedMsg && (
                  <p className="text-xs text-emerald-800 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 rounded-lg px-3 py-2">
                    {paymentSavedMsg}
                  </p>
                )}
              </div>
            </div>

            {/* Right: Pending Reconciliation Queue & 4-Step Transaction Processing SOP */}
            <div className="lg:col-span-5 space-y-6">
              {/* Pending Orders Queue */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                <div className="px-5 py-4 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                    <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                      Đơn hàng chờ đối soát thủ công
                    </h3>
                  </div>
                  <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                    {pendingTransactions.length} đơn
                  </span>
                </div>

                {recentlyApprovedOrder && (
                  <div className="p-4 bg-emerald-50 dark:bg-emerald-950/40 border-b border-emerald-200 dark:border-emerald-800/70 space-y-2 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-emerald-900 dark:text-emerald-200">
                          Đã kích hoạt đơn {recentlyApprovedOrder.orderCode} cho {recentlyApprovedOrder.buyerName}
                        </p>
                        <p className="text-emerald-800 dark:text-emerald-300 mt-0.5">
                          Mã học cần gửi qua Zalo:{' '}
                          <strong className="font-mono text-sm">
                            {recentlyApprovedOrder.studyAccessCode}
                          </strong>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setRecentlyApprovedOrder(null)}
                        aria-label="Đóng thông báo mã học vừa duyệt"
                        className="p-1 text-emerald-700 dark:text-emerald-300 hover:text-emerald-950 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const msg = `Chào ${recentlyApprovedOrder.buyerName}, Admin H2T đã xác nhận thanh toán đơn ${recentlyApprovedOrder.orderCode}. Mã học của bạn là: ${recentlyApprovedOrder.studyAccessCode} (Email đăng nhập: ${recentlyApprovedOrder.buyerEmail}).`;
                        navigator.clipboard?.writeText(msg);
                        setCopiedTxZaloId(recentlyApprovedOrder.orderCode);
                        setTimeout(() => setCopiedTxZaloId(null), 2000);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg cursor-pointer"
                    >
                      {copiedTxZaloId === recentlyApprovedOrder.orderCode ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {copiedTxZaloId === recentlyApprovedOrder.orderCode
                          ? 'Đã sao chép tin nhắn gửi Zalo'
                          : 'Sao chép mã học để gửi qua Zalo'}
                      </span>
                    </button>
                  </div>
                )}

                {pendingTransactions.length === 0 ? (
                  <div className="p-6 text-center space-y-1.5">
                    <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400 mx-auto" aria-hidden="true" />
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Không có đơn hàng chờ đối soát
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Các đơn thanh toán mới sẽ xuất hiện tại đây để Quản trị viên kiểm tra sao kê và cấp mã học thủ công cho học viên qua Zalo.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200 dark:divide-slate-800">
                    {pendingTransactions.map((tx) => (
                      <div key={tx.id} className="p-4 space-y-2.5 text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-mono font-bold text-slate-900 dark:text-slate-100">
                              {tx.orderCode} · {tx.paymentReferenceCode}
                            </p>
                            <p className="text-slate-600 dark:text-slate-400 mt-0.5">
                              {tx.buyerName} ({tx.buyerPhone}) · {tx.buyerEmail}
                            </p>
                          </div>
                          <span className="font-mono font-bold text-blue-700 dark:text-blue-400 tabular-nums">
                            {formatVND(tx.totalVND)}
                          </span>
                        </div>
                        <p className="text-slate-700 dark:text-slate-300">
                          {tx.courseTitle} · {getPaymentMethodLabel(tx.paymentMethod)}
                        </p>
                        {tx.paymentProofNote && (
                          <p className="text-[11px] text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-md px-2.5 py-1.5">
                            Ghi chú học viên: {tx.paymentProofNote}
                          </p>
                        )}
                        <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2">
                          <div>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400">
                              Mã học sẽ cấp thủ công:{' '}
                            </span>
                            <span className="font-mono font-bold text-slate-900 dark:text-white">
                              {tx.studyAccessCode}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              const msg = `Chào ${tx.buyerName}, Admin H2T đã nhận thanh toán đơn ${tx.orderCode}. Mã học của bạn là: ${tx.studyAccessCode} (Email: ${tx.buyerEmail}).`;
                              navigator.clipboard?.writeText(msg);
                              setCopiedTxZaloId(tx.id);
                              setTimeout(() => setCopiedTxZaloId(null), 2000);
                            }}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                          >
                            {copiedTxZaloId === tx.id ? (
                              <Check className="w-3 h-3" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                            <span>{copiedTxZaloId === tx.id ? 'Đã chép' : 'Chép gửi Zalo'}</span>
                          </button>
                        </div>
                        {tx.paymentProofImageUrl && isSafeImageSrc(tx.paymentProofImageUrl) && (
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewProofImage({
                                src: tx.paymentProofImageUrl!,
                                orderCode: tx.orderCode,
                                buyerName: tx.buyerName,
                              })
                            }
                            className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer block"
                          >
                            Xem ảnh biên lai chuyển khoản
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setRecentlyApprovedOrder({
                              orderCode: tx.orderCode,
                              buyerName: tx.buyerName,
                              buyerEmail: tx.buyerEmail,
                              studyAccessCode: tx.studyAccessCode,
                            });
                            onApproveTransaction(tx.id);
                          }}
                          className="w-full py-2 min-h-[38px] bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg cursor-pointer"
                        >
                          Xác nhận đã nhận tiền &amp; Cấp mã học ({tx.studyAccessCode})
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Pending Affiliate Payouts Queue */}
              {pendingPayouts.length > 0 && (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                  <div className="px-5 py-4 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-blue-700 dark:text-blue-400" aria-hidden="true" />
                      <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                        Yêu cầu rút hoa hồng chờ duyệt
                      </h3>
                    </div>
                    <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                      {pendingPayouts.length} yêu cầu
                    </span>
                  </div>
                  <div className="divide-y divide-slate-200 dark:divide-slate-800">
                    {pendingPayouts.map((p) => (
                      <div key={p.id} className="p-4 space-y-2.5 text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-semibold text-slate-900 dark:text-slate-100">
                              {p.affiliateName}
                            </p>
                            <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                              {p.method} · {p.destination}
                            </p>
                          </div>
                          <span className="font-mono font-bold text-blue-700 dark:text-blue-400 tabular-nums">
                            {formatVND(p.netAmountVND)}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onApprovePayout(p.id)}
                          className="w-full py-2 min-h-[38px] bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold rounded-lg cursor-pointer"
                        >
                          Xác nhận đã chuyển khoản chi trả
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 4-Step Transaction & Payout SOP */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Quy trình chuẩn 4 bước xử lý thanh toán H2T
                </h3>
                <ol className="space-y-3 text-xs">
                  <li className="flex gap-3">
                    <span className="w-6 h-6 rounded-md bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 font-mono font-bold flex items-center justify-center shrink-0">
                      1
                    </span>
                    <div>
                      <p className="font-semibold text-slate-900 dark:text-slate-100">
                        Khởi tạo mã thanh toán &amp; QR động
                      </p>
                      <p className="text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                        Học viên chọn kênh mặc định ({getPaymentMethodLabel(paymentSettings.defaultMethod)}) kèm mã đối soát dạng{' '}
                        <span className="font-mono">{paymentSettings.transferNotePrefix}-XXXX</span>.
                      </p>
                    </div>
                  </li>
                  <li className="flex gap-3">
                    <span className="w-6 h-6 rounded-md bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 font-mono font-bold flex items-center justify-center shrink-0">
                      2
                    </span>
                    <div>
                      <p className="font-semibold text-slate-900 dark:text-slate-100">
                        Học viên nhắn Zalo Admin &amp; Đối soát thủ công
                      </p>
                      <p className="text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                        Học viên quét mã QR của Quản trị viên để chuyển khoản, sau đó nhắn tin vào Zalo Admin kèm ảnh giao dịch để đối soát thủ công.
                      </p>
                    </div>
                  </li>
                  <li className="flex gap-3">
                    <span className="w-6 h-6 rounded-md bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 font-mono font-bold flex items-center justify-center shrink-0">
                      3
                    </span>
                    <div>
                      <p className="font-semibold text-slate-900 dark:text-slate-100">
                        Quản trị viên cấp mã học thủ công &amp; Mở lớp
                      </p>
                      <p className="text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                        Sau khi nhận đủ tiền, Quản trị viên bấm duyệt đơn, gửi mã học thủ công cho học viên qua Zalo và kích hoạt khóa học.
                      </p>
                    </div>
                  </li>
                  <li className="flex gap-3">
                    <span className="w-6 h-6 rounded-md bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 font-mono font-bold flex items-center justify-center shrink-0">
                      4
                    </span>
                    <div>
                      <p className="font-semibold text-slate-900 dark:text-slate-100">
                        Chi trả hoa hồng theo ngưỡng tối thiểu
                      </p>
                      <p className="text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                        CTV rút tiền khi đạt tối thiểu {formatVND(paymentSettings.minWithdrawalVND)} về tài khoản đã lưu theo lịch {paymentSettings.payoutScheduleLabel}.
                      </p>
                    </div>
                  </li>
                </ol>
              </div>
            </div>
          </div>

          {/* Gateway Integration Guide & Webhook Configuration */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Webhook className="w-4 h-4 text-blue-700 dark:text-blue-400" aria-hidden="true" />
                  <span>Hướng dẫn Kết nối Cổng Thanh toán &amp; Cấu hình Webhook</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Chọn nhà cung cấp cổng thanh toán đang dùng để xem thông số kết nối, địa chỉ Webhook và mẫu dữ liệu trả về.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {GATEWAY_GUIDES.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() =>
                      onUpdatePaymentSettings({
                        ...paymentSettings,
                        gatewayProvider: g.id,
                      })
                    }
                    className={`px-3 py-2 min-h-[38px] text-xs font-semibold rounded-lg border cursor-pointer transition-colors ${
                      paymentSettings.gatewayProvider === g.id
                        ? 'bg-blue-700 dark:bg-blue-600 border-blue-700 dark:border-blue-600 text-white'
                        : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {g.shortLabel}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 space-y-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {activeGuide.name}
                  </h3>
                  <p className="text-xs text-blue-700 dark:text-blue-400 font-medium mt-0.5">
                    {activeGuide.feeNote}
                  </p>
                </div>

                {/* Webhook Endpoint Editor */}
                <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 space-y-2">
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                    Webhook / IPN Callback URL của H2T Academy
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="url"
                      value={paymentSettings.webhookEndpoint}
                      onChange={(e) =>
                        onUpdatePaymentSettings({
                          ...paymentSettings,
                          webhookEndpoint: e.target.value,
                        })
                      }
                      className="flex-1 px-3 py-2 min-h-[38px] bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(paymentSettings.webhookEndpoint);
                        setCopiedWebhook(true);
                        setTimeout(() => setCopiedWebhook(false), 2000);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold rounded-lg cursor-pointer shrink-0"
                    >
                      {copiedWebhook ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedWebhook ? 'Đã chép' : 'Sao chép URL'}</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Thông số bảo mật cần chuẩn bị (lưu ở biến môi trường máy chủ, không đưa lên giao diện)
                  </p>
                  <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300 list-disc pl-5">
                    {activeGuide.credentials.map((cred, idx) => (
                      <li key={idx}>{cred}</li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Các bước tích hợp chi tiết
                  </p>
                  <ol className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
                    {activeGuide.steps.map((step, idx) => (
                      <li key={idx} className="flex gap-2.5">
                        <span className="font-mono font-bold text-blue-700 dark:text-blue-400 shrink-0">
                          0{idx + 1}.
                        </span>
                        <span className="leading-relaxed">{step}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>

              <div className="lg:col-span-5 space-y-4">
                <div className="bg-slate-950 text-slate-100 border border-slate-800 rounded-xl overflow-hidden">
                  <div className="px-4 py-2.5 bg-slate-900 border-b border-slate-800 flex items-center justify-between text-xs">
                    <span className="font-mono text-slate-300">
                      Mẫu Webhook Payload ({activeGuide.shortLabel})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(activeGuide.samplePayload);
                        setCopiedPayload(true);
                        setTimeout(() => setCopiedPayload(false), 2000);
                      }}
                      className="inline-flex items-center gap-1 text-blue-400 hover:text-blue-300 font-medium cursor-pointer"
                    >
                      {copiedPayload ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedPayload ? 'Đã chép' : 'Sao chép JSON'}</span>
                    </button>
                  </div>
                  <pre className="p-4 text-[11px] font-mono leading-relaxed overflow-x-auto text-emerald-300">
                    {activeGuide.samplePayload}
                  </pre>
                </div>

                <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2 text-xs">
                  <p className="font-semibold text-slate-900 dark:text-slate-100">
                    Checklist kiểm tra trước khi vận hành thật (Go-Live)
                  </p>
                  <ul className="space-y-1.5 text-slate-600 dark:text-slate-400">
                    <li>1. Xác thực chữ ký HMAC / Bearer Token tại server trước khi cập nhật đơn.</li>
                    <li>2. Chống xử lý trùng webhook (Idempotency theo mã đơn &amp; mã giao dịch cổng).</li>
                    <li>3. Kiểm tra khớp số tiền thực nhận với tổng thanh toán có VAT trên đơn hàng.</li>
                    <li>4. Bật SSL (HTTPS) cho Webhook Endpoint và kiểm tra log lỗi 4xx/5xx định kỳ.</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4B: Admin-only Site Settings & Custom Domain Integration */}
      {activeTab === 'site' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Domain Management & Site General Settings */}
          <div className="lg:col-span-7 space-y-6">
            {/* Add & Manage Domains */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Globe className="w-4 h-4 text-blue-700 dark:text-blue-400" aria-hidden="true" />
                    <span>Tích hợp &amp; Thêm tên miền riêng (Chỉ Quản trị viên)</span>
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Thêm tên miền chính hoặc tên miền phụ (ví dụ <span className="font-mono">h2tacademy.vn</span>, <span className="font-mono">hoc.h2tacademy.vn</span>), nhận bản ghi DNS tự động và kiểm tra trạng thái trỏ tên miền.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-800 dark:text-blue-300 text-[11px] font-semibold rounded-md">
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Quyền Admin</span>
                </span>
              </div>

              {/* Hosting Infrastructure Target */}
              <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
                <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Hạ tầng máy chủ triển khai website
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {[
                    { id: 'vercel', title: 'Vercel', desc: 'A 76.76.21.21 / CNAME Vercel' },
                    { id: 'cloudflare', title: 'Cloudflare DNS', desc: 'CNAME Proxy & SSL tự động' },
                    { id: 'custom_vps', title: 'VPS / Hosting riêng', desc: 'Trỏ bản ghi A về IP máy chủ' },
                  ].map((provider) => {
                    const active = siteSettings.hostingProvider === provider.id;
                    return (
                      <button
                        key={provider.id}
                        type="button"
                        onClick={() => {
                          const nextProvider = provider.id as SiteSettings['hostingProvider'];
                          onUpdateSiteSettings({
                            ...siteSettings,
                            hostingProvider: nextProvider,
                            domains: siteSettings.domains.map((d) => {
                              if (d.id === 'DOM-DEFAULT-1') return d;
                              const rebuilt = buildDomainDnsRecord(
                                d.hostname,
                                nextProvider,
                                siteSettings.customServerIp,
                                d.isPrimary
                              );
                              return {
                                ...d,
                                recordType: rebuilt.recordType,
                                dnsHost: rebuilt.dnsHost,
                                dnsTarget: rebuilt.dnsTarget,
                              };
                            }),
                          });
                        }}
                        className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-blue-700 dark:border-blue-500 bg-blue-50/70 dark:bg-blue-950/40'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        <p className="text-xs font-bold text-slate-900 dark:text-white">
                          {provider.title}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {provider.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {siteSettings.hostingProvider === 'custom_vps' && (
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Địa chỉ IPv4 máy chủ VPS đích
                    </label>
                    <input
                      type="text"
                      value={siteSettings.customServerIp}
                      onChange={(e) => {
                        const nextIp = e.target.value;
                        onUpdateSiteSettings({
                          ...siteSettings,
                          customServerIp: nextIp,
                        });
                      }}
                      placeholder="Ví dụ: 103.120.240.15"
                      className="w-full sm:w-64 px-3 py-2 min-h-[38px] bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100"
                    />
                  </div>
                )}
              </div>

              {/* Add Domain Form */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setDomainError(null);
                  setSiteSavedMsg(null);
                  const normalized = normalizeDomainHostname(newDomainInput);
                  if (!isValidDomainHostname(normalized)) {
                    setDomainError(
                      'Tên miền chưa đúng định dạng. Vui lòng nhập dạng như h2tacademy.vn hoặc hoc.h2tacademy.vn (không chứa khoảng trắng).'
                    );
                    return;
                  }
                  if (
                    siteSettings.domains.some(
                      (d) => d.hostname.toLowerCase() === normalized
                    )
                  ) {
                    setDomainError(`Tên miền "${normalized}" đã có trong danh sách.`);
                    return;
                  }
                  const makePrimary = siteSettings.domains.length === 0;
                  const created: DomainRecord = buildDomainDnsRecord(
                    normalized,
                    siteSettings.hostingProvider,
                    siteSettings.customServerIp,
                    makePrimary
                  );
                  onUpdateSiteSettings({
                    ...siteSettings,
                    domains: [created, ...siteSettings.domains],
                  });
                  setNewDomainInput('');
                  setSiteSavedMsg(
                    `Đã thêm tên miền "${normalized}". Hãy cấu hình bản ghi ${created.recordType} bên dưới và nhấn "Kiểm tra DNS".`
                  );
                }}
                className="space-y-2.5"
              >
                <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Thêm tên miền mới vào hệ thống
                </label>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="text"
                    value={newDomainInput}
                    onChange={(e) => {
                      setNewDomainInput(e.target.value);
                      if (domainError) setDomainError(null);
                    }}
                    placeholder="Nhập tên miền (VD: h2tacademy.vn hoặc hoc.h2tacademy.vn)"
                    className="flex-1 px-3.5 py-2.5 min-h-[42px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[42px] bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>Thêm tên miền</span>
                  </button>
                </div>
                {domainError && (
                  <p className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/70 rounded-lg px-3 py-2">
                    {domainError}
                  </p>
                )}
              </form>

              {/* Domains List */}
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    Danh sách tên miền đã tích hợp ({siteSettings.domains.length})
                  </span>
                </div>

                <div className="space-y-3">
                  {siteSettings.domains.map((dom) => (
                    <div
                      key={dom.id}
                      className={`rounded-xl border p-4 space-y-3 ${
                        dom.isPrimary
                          ? 'border-blue-300 dark:border-blue-800 bg-blue-50/30 dark:bg-blue-950/20'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 min-w-0">
                          <span className="font-mono text-sm font-bold text-slate-900 dark:text-white break-all">
                            {dom.hostname}
                          </span>
                          {dom.isPrimary && (
                            <span className="px-2 py-0.5 bg-blue-700 dark:bg-blue-600 text-white text-[10px] font-semibold rounded">
                              Tên miền chính
                            </span>
                          )}
                          <span
                            className={`px-2 py-0.5 text-[10px] font-semibold rounded border ${
                              dom.dnsStatus === 'verified'
                                ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                                : 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300'
                            }`}
                          >
                            {dom.dnsStatus === 'verified' ? 'Đã xác thực DNS' : 'Chờ trỏ DNS'}
                          </span>
                          <span
                            className={`px-2 py-0.5 text-[10px] font-semibold rounded border ${
                              dom.sslStatus === 'active'
                                ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                                : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {dom.sslStatus === 'active' ? 'SSL HTTPS bật' : 'Đang chờ SSL'}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            disabled={checkingDomainId === dom.id}
                            onClick={async () => {
                              setCheckingDomainId(dom.id);
                              try {
                                const res = await verifyDomainDnsLookup(dom);
                                onUpdateSiteSettings({
                                  ...siteSettings,
                                  domains: siteSettings.domains.map((item) =>
                                    item.id === dom.id
                                      ? {
                                          ...item,
                                          dnsStatus: res.verified ? 'verified' : 'pending',
                                          sslStatus: res.verified ? 'active' : 'provisioning',
                                          lastCheckedAt: new Date().toISOString(),
                                          lastCheckMessage: res.message,
                                        }
                                      : item
                                  ),
                                });
                              } finally {
                                setCheckingDomainId(null);
                              }
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-60 text-slate-800 dark:text-slate-100 text-[11px] font-semibold rounded-lg cursor-pointer"
                          >
                            <RefreshCw
                              className={`w-3 h-3 ${checkingDomainId === dom.id ? 'animate-spin' : ''}`}
                              aria-hidden="true"
                            />
                            <span>
                              {checkingDomainId === dom.id ? 'Đang kiểm tra...' : 'Kiểm tra DNS'}
                            </span>
                          </button>

                          {!dom.isPrimary && (
                            <button
                              type="button"
                              onClick={() => {
                                onUpdateSiteSettings({
                                  ...siteSettings,
                                  domains: siteSettings.domains.map((item) => ({
                                    ...item,
                                    isPrimary: item.id === dom.id,
                                  })),
                                });
                                setSiteSavedMsg(
                                  `Đã đặt "${dom.hostname}" làm tên miền chính của trang web.`
                                );
                              }}
                              className="px-2.5 py-1.5 bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 hover:bg-blue-100 dark:hover:bg-blue-900/60 text-blue-800 dark:text-blue-300 text-[11px] font-semibold rounded-lg cursor-pointer"
                            >
                              Đặt làm chính
                            </button>
                          )}

                          {siteSettings.domains.length > 1 && (
                            <button
                              type="button"
                              onClick={() => {
                                const remaining = siteSettings.domains.filter(
                                  (item) => item.id !== dom.id
                                );
                                if (remaining.length > 0 && !remaining.some((r) => r.isPrimary)) {
                                  remaining[0] = { ...remaining[0], isPrimary: true };
                                }
                                onUpdateSiteSettings({
                                  ...siteSettings,
                                  domains: remaining,
                                });
                              }}
                              aria-label={`Xóa tên miền ${dom.hostname}`}
                              className="p-1.5 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* DNS Record Table for Domain */}
                      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden text-[11px]">
                        <div className="grid grid-cols-12 bg-slate-100/80 dark:bg-slate-800/60 px-3 py-1.5 font-semibold text-slate-600 dark:text-slate-400">
                          <span className="col-span-2">Loại</span>
                          <span className="col-span-3">Host / Name</span>
                          <span className="col-span-5">Giá trị trỏ về (Value)</span>
                          <span className="col-span-2 text-right">Sao chép</span>
                        </div>
                        <div className="grid grid-cols-12 items-center px-3 py-2 border-t border-slate-200 dark:border-slate-800 font-mono">
                          <span className="col-span-2 font-bold text-blue-700 dark:text-blue-400">
                            {dom.recordType}
                          </span>
                          <span className="col-span-3 text-slate-900 dark:text-slate-100 truncate pr-2">
                            {dom.dnsHost}
                          </span>
                          <span className="col-span-5 text-slate-800 dark:text-slate-200 truncate pr-2">
                            {dom.dnsTarget}
                          </span>
                          <div className="col-span-2 flex justify-end">
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard?.writeText(dom.dnsTarget);
                                setCopiedDnsKey(`${dom.id}-target`);
                                setTimeout(() => setCopiedDnsKey(null), 1800);
                              }}
                              className="inline-flex items-center gap-1 text-blue-700 dark:text-blue-400 hover:underline font-sans font-semibold cursor-pointer"
                            >
                              {copiedDnsKey === `${dom.id}-target` ? (
                                <Check className="w-3 h-3" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                              <span>{copiedDnsKey === `${dom.id}-target` ? 'Đã chép' : 'Chép'}</span>
                            </button>
                          </div>
                        </div>
                        <div className="grid grid-cols-12 items-center px-3 py-2 border-t border-slate-200 dark:border-slate-800 font-mono">
                          <span className="col-span-2 font-bold text-slate-600 dark:text-slate-400">
                            TXT
                          </span>
                          <span className="col-span-3 text-slate-900 dark:text-slate-100 truncate pr-2">
                            {dom.txtHost}
                          </span>
                          <span className="col-span-5 text-slate-700 dark:text-slate-300 truncate pr-2">
                            {dom.txtValue}
                          </span>
                          <div className="col-span-2 flex justify-end">
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard?.writeText(dom.txtValue);
                                setCopiedDnsKey(`${dom.id}-txt`);
                                setTimeout(() => setCopiedDnsKey(null), 1800);
                              }}
                              className="inline-flex items-center gap-1 text-blue-700 dark:text-blue-400 hover:underline font-sans font-semibold cursor-pointer"
                            >
                              {copiedDnsKey === `${dom.id}-txt` ? (
                                <Check className="w-3 h-3" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                              <span>{copiedDnsKey === `${dom.id}-txt` ? 'Đã chép' : 'Chép'}</span>
                            </button>
                          </div>
                        </div>
                      </div>

                      {dom.lastCheckMessage && (
                        <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                          {dom.lastCheckMessage}
                          {dom.lastCheckedAt && (
                            <span className="text-slate-400 dark:text-slate-500 ml-1.5">
                              ({formatDateTimeVN(dom.lastCheckedAt)})
                            </span>
                          )}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* General Site Settings & SEO */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Settings className="w-4 h-4 text-blue-700 dark:text-blue-400" aria-hidden="true" />
                  <span>Cài đặt Chung, SEO &amp; Bảo mật Tên miền</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Đồng bộ trực tiếp Tiêu đề trình duyệt, thẻ mô tả SEO, Canonical URL và dòng bản quyền chân trang.
                </p>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Tên trang web (Title SEO)
                  </label>
                  <input
                    type="text"
                    value={siteSettings.siteName}
                    onChange={(e) =>
                      onUpdateSiteSettings({
                        ...siteSettings,
                        siteName: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 min-h-[40px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Khẩu hiệu trang (Tagline)
                  </label>
                  <input
                    type="text"
                    value={siteSettings.siteTagline}
                    onChange={(e) =>
                      onUpdateSiteSettings({
                        ...siteSettings,
                        siteTagline: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 min-h-[40px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Mô tả SEO &amp; Mạng xã hội (Meta Description)
                  </label>
                  <textarea
                    rows={3}
                    value={siteSettings.seoDescription}
                    onChange={(e) =>
                      onUpdateSiteSettings({
                        ...siteSettings,
                        seoDescription: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 leading-relaxed"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Dòng bản quyền chân trang (Footer)
                  </label>
                  <input
                    type="text"
                    value={siteSettings.footerCopyright}
                    onChange={(e) =>
                      onUpdateSiteSettings({
                        ...siteSettings,
                        footerCopyright: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 min-h-[40px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <label className="flex items-center justify-between gap-3 p-3 border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 rounded-xl cursor-pointer">
                    <div>
                      <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        Bắt buộc HTTPS (SSL)
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Chuyển HTTP sang HTTPS an toàn
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={siteSettings.enforceHttpsRedirect}
                      onChange={(e) =>
                        onUpdateSiteSettings({
                          ...siteSettings,
                          enforceHttpsRedirect: e.target.checked,
                        })
                      }
                      className="w-4 h-4 accent-blue-700 dark:accent-blue-500"
                    />
                  </label>

                  <label className="flex items-center justify-between gap-3 p-3 border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 rounded-xl cursor-pointer">
                    <div>
                      <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        Chuyển hướng www
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Gộp www về tên miền chính
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={siteSettings.enableWwwRedirect}
                      onChange={(e) =>
                        onUpdateSiteSettings({
                          ...siteSettings,
                          enableWwwRedirect: e.target.checked,
                        })
                      }
                      className="w-4 h-4 accent-blue-700 dark:accent-blue-500"
                    />
                  </label>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    const primary =
                      siteSettings.domains.find((d) => d.isPrimary) ||
                      siteSettings.domains[0];
                    setSiteSavedMsg(
                      `Đã lưu cài đặt trang & tên miền chính (${primary?.hostname || 'chưa chọn'}).`
                    );
                  }}
                  className="px-5 py-2.5 min-h-[42px] bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold rounded-lg cursor-pointer"
                >
                  Lưu cài đặt trang &amp; Tên miền
                </button>
                {siteSavedMsg && (
                  <p className="text-xs text-emerald-800 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 rounded-lg px-3 py-2">
                    {siteSavedMsg}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Right: Live Canonical & SEO Preview + Vercel Domain Setup Guide */}
          <div className="lg:col-span-5 space-y-6">
            {(() => {
              const primaryDomain =
                siteSettings.domains.find((d) => d.isPrimary) ||
                siteSettings.domains[0];
              const proto = siteSettings.enforceHttpsRedirect ? 'https' : 'http';
              const canonicalUrl = primaryDomain
                ? `${proto}://${primaryDomain.hostname}/`
                : 'https://h2t-academy.vercel.app/';
              return (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
                  <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    Xem trước hiển thị Tìm kiếm &amp; Tên miền chính
                  </h3>
                  <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-1.5">
                    <p className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400 truncate">
                      {canonicalUrl}
                    </p>
                    <p className="text-sm font-bold text-blue-700 dark:text-blue-400 leading-snug">
                      {siteSettings.siteName || 'H2T Academy'}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-3">
                      {siteSettings.seoDescription}
                    </p>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Tiêu đề tab trình duyệt, mô tả SEO và thẻ canonical của trang đã được đồng bộ tự động theo cấu hình bên trái.
                  </p>
                </div>
              );
            })()}

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3 text-xs">
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Hướng dẫn trỏ tên miền thật lên {siteSettings.hostingProvider === 'vercel' ? 'Vercel' : siteSettings.hostingProvider === 'cloudflare' ? 'Cloudflare' : 'VPS riêng'}
              </h3>
              <ol className="space-y-2.5 text-slate-700 dark:text-slate-300">
                <li className="flex gap-2.5">
                  <span className="font-mono font-bold text-blue-700 dark:text-blue-400 shrink-0">01.</span>
                  <span>
                    Thêm tên miền vào danh sách bên trái để lấy đúng bản ghi <strong>A</strong> hoặc <strong>CNAME</strong> tương ứng với tên miền gốc hay tên miền phụ.
                  </span>
                </li>
                <li className="flex gap-2.5">
                  <span className="font-mono font-bold text-blue-700 dark:text-blue-400 shrink-0">02.</span>
                  <span>
                    Đăng nhập trang quản lý DNS của nhà cung cấp tên miền (Mắt Bão, PA Việt Nam, Tenten, Nhân Hòa, Cloudflare...) và tạo bản ghi theo đúng bảng DNS ở trên.
                  </span>
                </li>
                <li className="flex gap-2.5">
                  <span className="font-mono font-bold text-blue-700 dark:text-blue-400 shrink-0">03.</span>
                  <span>
                    {siteSettings.hostingProvider === 'vercel'
                      ? 'Trên Vercel Dashboard → Project → Settings → Domains, nhấn Add để gắn cùng tên miền này để Vercel cấp chứng chỉ SSL HTTPS miễn phí.'
                      : siteSettings.hostingProvider === 'cloudflare'
                      ? 'Bật chế độ Proxied (đám mây cam) và chọn SSL/TLS Full (Strict) trên Cloudflare để bảo vệ chống DDoS và tự động cấp HTTPS.'
                      : 'Cấu hình Nginx/Caddy server block với tên miền vừa thêm và chạy Certbot Let’s Encrypt để cấp chứng chỉ HTTPS.'}
                  </span>
                </li>
                <li className="flex gap-2.5">
                  <span className="font-mono font-bold text-blue-700 dark:text-blue-400 shrink-0">04.</span>
                  <span>
                    Quay lại bấm <strong>Kiểm tra DNS</strong> trên từng tên miền để xác nhận trạng thái trỏ chính xác và đặt làm <strong>Tên miền chính</strong>.
                  </span>
                </li>
              </ol>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: Automated Tax Engine */}
      {activeTab === 'tax' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Cấu hình Thu thuế Tự động theo Quy định Hiện hành
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Áp dụng tức thì cho toàn bộ đơn hàng thanh toán mới và bảng tính khấu trừ hoa hồng Affiliate.
              </p>
            </div>

            <label className="flex items-center justify-between p-4 border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/50 rounded-xl cursor-pointer">
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Kích hoạt tính thuế GTGT (VAT) tự động
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Tự động cộng vào hóa đơn và ghi nhận doanh thu thuế phải nộp
                </p>
              </div>
              <input
                type="checkbox"
                checked={taxSettings.vatEnabled}
                onChange={(e) =>
                  onUpdateTaxSettings({ ...taxSettings, vatEnabled: e.target.checked })
                }
                className="w-5 h-5 accent-blue-700 dark:accent-blue-500"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Thuế suất GTGT áp dụng (%)
                </label>
                <select
                  value={taxSettings.defaultVatRate}
                  onChange={(e) =>
                    onUpdateTaxSettings({
                      ...taxSettings,
                      defaultVatRate: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2.5 min-h-[42px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-mono text-slate-900 dark:text-slate-100"
                >
                  <option value={0}>0% (Đối tượng không chịu thuế)</option>
                  <option value={5}>5% (Ưu đãi giáo dục chuyên biệt)</option>
                  <option value={8}>8% (Nghị định giảm thuế GTGT hiện hành)</option>
                  <option value={10}>10% (Thuế suất tiêu chuẩn)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Ký hiệu mẫu Hóa đơn điện tử
                </label>
                <input
                  type="text"
                  value={taxSettings.invoiceSerialPrefix}
                  onChange={(e) =>
                    onUpdateTaxSettings({
                      ...taxSettings,
                      invoiceSerialPrefix: e.target.value.toUpperCase(),
                    })
                  }
                  className="w-full px-3 py-2.5 min-h-[42px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-mono text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Thuế TNCN Affiliate (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={20}
                  value={taxSettings.affiliateWithholdingRate}
                  onChange={(e) =>
                    onUpdateTaxSettings({
                      ...taxSettings,
                      affiliateWithholdingRate: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2.5 min-h-[42px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Ngưỡng khấu trừ TNCN (VNĐ)
                </label>
                <input
                  type="number"
                  min={0}
                  step={500000}
                  value={taxSettings.withholdingThresholdVND}
                  onChange={(e) =>
                    onUpdateTaxSettings({
                      ...taxSettings,
                      withholdingThresholdVND: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2.5 min-h-[42px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => setTaxSavedMsg('Đã lưu cấu hình thuế tự động vào hệ thống.')}
              className="px-5 py-2.5 min-h-[42px] bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              Áp dụng cấu hình thuế
            </button>
            {taxSavedMsg && (
              <p className="text-xs text-emerald-800 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 rounded-lg px-3 py-2">
                {taxSavedMsg}
              </p>
            )}
          </div>

          {/* Live Tax Simulator */}
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Mô phỏng tính thuế đơn hàng tức thì
            </h3>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Giá khóa học trước thuế (VNĐ)
              </label>
              <input
                type="number"
                step={100000}
                value={simOrderAmount}
                onChange={(e) => setSimOrderAmount(Math.max(0, Number(e.target.value)))}
                className="w-full px-3 py-2.5 min-h-[42px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-600 dark:text-slate-400">Tiền hàng chưa thuế</span>
                <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">{formatVND(simOrderAmount)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600 dark:text-slate-400">
                  Thuế GTGT ({taxSettings.vatEnabled ? taxSettings.defaultVatRate : 0}%)
                </span>
                <span className="font-mono tabular-nums text-amber-700 dark:text-amber-400 font-semibold">
                  +{formatVND(simVat)}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-slate-200 dark:border-slate-800 font-bold text-sm text-slate-900 dark:text-white">
                <span>Khách hàng thanh toán</span>
                <span className="font-mono tabular-nums text-blue-700 dark:text-blue-400">
                  {formatVND(simOrderAmount + simVat)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Member Management */}
      {activeTab === 'members' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="search"
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
                placeholder="Tìm tên, email, mã CTV..."
                className="px-3 py-2 min-h-[40px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 w-full sm:w-64"
              />
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value as 'all' | UserRole)}
                className="px-3 py-2 min-h-[40px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-900 dark:text-slate-100"
              >
                <option value="all">Tất cả vai trò</option>
                <option value="student">Học viên</option>
                <option value="instructor">Giảng viên</option>
                <option value="affiliate">Cộng tác viên</option>
                <option value="admin">Quản trị viên</option>
              </select>
            </div>
            <button
              type="button"
              onClick={() => setShowAddMember((v) => !v)}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[40px] bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Thêm thành viên</span>
            </button>
          </div>

          {showAddMember && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newName.trim() || !newEmail.trim()) return;
                onAddMember({
                  name: newName.trim(),
                  email: newEmail.trim(),
                  phone: newPhone.trim() || '0901 000 111',
                  role: newRole,
                });
                setNewName('');
                setNewEmail('');
                setNewPhone('');
                setShowAddMember(false);
              }}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Họ và tên *</label>
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Nguyễn Văn An"
                    className="w-full px-3 py-2 min-h-[40px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Email *</label>
                  <input
                    type="email"
                    required
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="thanhvien@email.vn"
                    className="w-full px-3 py-2 min-h-[40px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Số điện thoại</label>
                  <input
                    type="tel"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    placeholder="0901 000 111"
                    className="w-full px-3 py-2 min-h-[40px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Vai trò</label>
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value as UserRole)}
                    className="w-full px-3 py-2 min-h-[40px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100"
                  >
                    <option value="student">Học viên</option>
                    <option value="instructor">Giảng viên</option>
                    <option value="affiliate">Cộng tác viên</option>
                    <option value="admin">Quản trị viên</option>
                  </select>
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 min-h-[40px] bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold rounded-lg cursor-pointer"
                >
                  Tạo tài khoản
                </button>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Hệ thống sẽ tạo mật khẩu tạm thời và gửi thông tin đăng nhập tới Email thành viên để đổi mật khẩu khi đăng nhập lần đầu.
              </p>
            </form>
          )}

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                    <th className="py-3 px-4 font-semibold">Thành viên</th>
                    <th className="py-3 px-4 font-semibold">Vai trò</th>
                    <th className="py-3 px-4 font-semibold">Mã Affiliate</th>
                    <th className="py-3 px-4 font-semibold">Thiết bị (Tối đa 2)</th>
                    <th className="py-3 px-4 font-semibold text-right">Điểm thưởng</th>
                    <th className="py-3 px-4 font-semibold">Trạng thái</th>
                    <th className="py-3 px-4 font-semibold text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {filteredMembers.map((m) => {
                    const deviceCount = m.registeredDeviceIds?.length || 0;
                    const maxDev = m.maxDevices || 2;
                    return (
                      <tr key={m.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                        <td className="py-3 px-4">
                          <p className="font-semibold text-slate-900 dark:text-slate-100">{m.name}</p>
                          <p className="text-slate-500 dark:text-slate-400">{m.email} · {m.phone}</p>
                        </td>
                        <td className="py-3 px-4">
                          <select
                            aria-label={`Phân bổ vai trò cho ${m.name}`}
                            value={m.role}
                            disabled={m.id === currentAdminId}
                            onChange={(e) =>
                              onChangeMemberRole(m.id, e.target.value as UserRole)
                            }
                            className="px-2.5 py-1.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-900 dark:text-slate-100 disabled:opacity-60"
                          >
                            <option value="student">Học viên</option>
                            <option value="instructor">Giảng viên</option>
                            <option value="affiliate">Cộng tác viên</option>
                            <option value="admin">Quản trị viên</option>
                          </select>
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-700 dark:text-slate-300">{m.affiliateCode}</td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <span className="inline-flex items-center gap-1 font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                              <Smartphone className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                              {deviceCount}/{maxDev}
                            </span>
                            {deviceCount > 0 && (
                              <button
                                type="button"
                                onClick={() => onResetMemberDevices(m.id)}
                                className="text-[11px] font-semibold text-amber-700 dark:text-amber-400 hover:underline cursor-pointer"
                              >
                                Đặt lại
                              </button>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                          {formatNumberVN(m.points)}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex items-center gap-1 font-medium ${
                              m.status === 'active'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-red-700 dark:text-red-400'
                            }`}
                          >
                            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{m.status === 'active' ? 'Hoạt động' : 'Tạm khóa'}</span>
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap space-x-3">
                          <button
                            type="button"
                            onClick={() => onResetMemberPassword(m.id)}
                            className="text-blue-700 dark:text-blue-400 hover:underline font-semibold cursor-pointer inline-flex items-center gap-1"
                          >
                            <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Cấp lại MK</span>
                          </button>
                          {m.id !== currentAdminId && (
                            <button
                              type="button"
                              onClick={() => onToggleMemberStatus(m.id)}
                              className="text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 underline cursor-pointer"
                            >
                              {m.status === 'active' ? 'Tạm khóa' : 'Mở khóa'}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: Automated Email Logs & Admin Email Configuration */}
      {activeTab === 'emails' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Cấu hình Email Quản trị &amp; Hệ thống Gửi tự động
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Mọi giao dịch thanh toán thành công sẽ gửi mã khóa học &amp; mật khẩu tới Email học viên, đồng thời gửi bản báo cáo chi tiết về Email Quản trị bên dưới.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Email Quản trị nhận thông báo đơn hàng &amp; mã học
                </label>
                <input
                  type="email"
                  value={paymentSettings.adminNotificationEmail || ''}
                  onChange={(e) =>
                    onUpdatePaymentSettings({
                      ...paymentSettings,
                      adminNotificationEmail: e.target.value,
                    })
                  }
                  placeholder="quantri@h2t.edu.vn"
                  className="w-full px-3 py-2 min-h-[40px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Tên &amp; Địa chỉ người gửi (From)
                </label>
                <input
                  type="text"
                  value={paymentSettings.emailSenderName || ''}
                  onChange={(e) =>
                    onUpdatePaymentSettings({
                      ...paymentSettings,
                      emailSenderName: e.target.value,
                    })
                  }
                  placeholder="H2T Academy <no-reply@h2t.edu.vn>"
                  className="w-full px-3 py-2 min-h-[40px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() =>
                  setEmailConfigSavedMsg(
                    `Đã lưu Email Quản trị nhận thông báo: ${
                      paymentSettings.adminNotificationEmail || 'Chưa thiết lập'
                    }.`
                  )
                }
                className="px-4 py-2 min-h-[38px] bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                Lưu cấu hình Email Quản trị
              </button>
              {emailConfigSavedMsg && (
                <p className="text-xs text-emerald-800 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 rounded-lg px-3 py-1.5">
                  {emailConfigSavedMsg}
                </p>
              )}
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Nhật ký gửi Email tự động cho Học viên, Quản trị &amp; Cộng tác viên
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Tự động gửi ngay khi hoàn tất thanh toán, phát hành HĐĐT, tạo tài khoản hoặc nhắc nhở tiến độ học tập.
              </p>
            </div>
            <button
              type="button"
              onClick={onSendProgressEmailBatch}
              className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap"
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Gửi Email nhắc tiến độ học viên</span>
            </button>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-200 dark:divide-slate-800 overflow-hidden">
            {emailLogs.map((eml) => (
              <div
                key={eml.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/50"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <Mail className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 shrink-0" aria-hidden="true" />
                    <span className="font-medium text-slate-800 dark:text-slate-200">{eml.toName}</span>
                    <span>&lt;{eml.toEmail}&gt;</span>
                    <span>·</span>
                    <span className="tabular-nums">{formatDateTimeVN(eml.sentAt)}</span>
                  </div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {eml.subject}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setPreviewEmail(eml)}
                    className="px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    Xem nội dung
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadTextFile(
                        `${eml.id}.eml`,
                        `To: ${eml.toEmail}\nSubject: ${eml.subject}\n\n${eml.htmlBody}`
                      )
                    }
                    className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    Tải .EML
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Email Preview Modal */}
      {previewEmail && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 dark:bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-lg w-full p-6 space-y-4">
            <div className="border-b border-slate-200 dark:border-slate-800 pb-3 space-y-2">
              <div className="flex items-center justify-between gap-3">
                <H2TLogo size="sm" />
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Hệ thống Email Tự động H2T
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Người nhận: {previewEmail.toEmail}</p>
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white mt-1">
                {previewEmail.subject}
              </h3>
            </div>
            <pre className="whitespace-pre-wrap font-sans text-xs text-slate-700 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
              {previewEmail.htmlBody}
            </pre>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setPreviewEmail(null)}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Payment Proof Lightbox Modal */}
      {previewProofImage && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-lg w-full p-5 space-y-4">
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Ảnh thanh toán · Đơn {previewProofImage.orderCode}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Học viên: {previewProofImage.buyerName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewProofImage(null)}
                aria-label="Đóng xem ảnh thanh toán"
                className="p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center justify-center max-h-[65vh]">
              <img
                src={previewProofImage.src}
                alt={`Ảnh thanh toán đơn ${previewProofImage.orderCode}`}
                className="max-h-[62vh] w-auto object-contain"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setPreviewProofImage(null)}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Course Editor Modal */}
      {editingCourse !== undefined && (
        <CourseEditorModal
          course={editingCourse}
          onClose={() => setEditingCourse(undefined)}
          onSave={onSaveCourse}
          onDelete={onDeleteCourse}
        />
      )}

      {/* Article Editor Modal */}
      {editingArticle !== undefined && (
        <ArticleEditorModal
          article={editingArticle}
          courses={courses}
          onClose={() => setEditingArticle(undefined)}
          onSave={onSaveArticle}
          onDelete={onDeleteArticle}
        />
      )}
    </div>
  );
};
