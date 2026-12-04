export type UserRole = 'guest' | 'student' | 'instructor' | 'affiliate' | 'admin';

export type ViewTab = 'catalog' | 'classroom' | 'affiliate' | 'instructor' | 'transactions' | 'admin';

export type PaymentMethod =
  | 'momo'
  | 'vietqr'
  | 'internet_banking'
  | 'viettel_pay'
  | 'zalopay';

export interface AffiliatePayoutAccount {
  id: string;
  channel: 'bank' | 'momo' | 'zalopay' | 'viettel_pay';
  providerName: string;
  accountNumber: string;
  accountHolder: string;
  branch?: string;
  isDefault: boolean;
  createdAt: string;
}

export interface Member {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  status: 'active' | 'suspended';
  joinedAt: string;
  affiliateCode: string;
  points: number;
  pendingCommissionVND: number;
  totalWithdrawnVND: number;
  totalSpentVND: number;
  enrolledCourseIds: string[];
  studyAccessCodes?: string[];
  bankAccount?: string;
  bankName?: string;
  bankAccountHolder?: string;
  payoutAccounts?: AffiliatePayoutAccount[];
  registeredDeviceIds?: string[];
  maxDevices?: number;
  passwordHash?: string;
  passwordSalt?: string;
  mustChangePassword?: boolean;
}

export interface LessonSlide {
  heading: string;
  bullets: string[];
  codeSnippet?: string;
  diagramLabel: string;
}

export interface Lesson {
  id: string;
  chapter: string;
  title: string;
  durationSec: number;
  previewFree: boolean;
  drmKeyId: string;
  transcript: string;
  videoUrl?: string;
  videoFileName?: string;
  slides: LessonSlide[];
  checkpointQuestion: {
    question: string;
    options: string[];
    correctIndex: number;
  };
}

export interface DRMPolicy {
  encryption: 'AES-256-GCM + Widevine L1 / FairPlay';
  watermarkEnabled: boolean;
  antiScreenCapture: boolean;
  blockContextMenu: boolean;
  maxDevices: number;
}

export interface Course {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  category:
    | 'Gói Học Chính Thức'
    | 'Creative & Content Ads'
    | 'Kỹ thuật Pixel & CAPI'
    | 'Tối ưu & Scale Ngân sách';
  instructorId: string;
  instructorName: string;
  priceVND: number;
  originalPriceVND: number;
  commissionRate: number; // e.g., 0.25 for 25%
  level: 'Online' | 'Cơ bản' | 'Trung cấp' | 'Chuyên sâu';
  rating: number;
  studentsCount: number;
  totalHours: number;
  imageUrl?: string;
  coverVariant?: 'architecture' | 'finance';
  drmPolicy: DRMPolicy;
  outcomes: string[];
  lessons: Lesson[];
}

export interface EInvoiceInfo {
  requested: boolean;
  taxCode: string;
  companyName: string;
  address: string;
  email: string;
  invoiceSerial: string;
  invoiceNumber: string;
  taxAuthorityCode: string;
  issuedAt: string;
}

export interface Transaction {
  id: string;
  orderCode: string;
  paymentReferenceCode: string;
  studyAccessCode: string;
  courseId: string;
  courseTitle: string;
  bonusCourseId?: string;
  bonusCourseTitle?: string;
  buyerId: string;
  buyerName: string;
  buyerPhone: string;
  buyerEmail: string;
  subtotalVND: number;
  discountVND: number;
  vatRate: number;
  vatAmountVND: number;
  totalVND: number;
  paymentMethod: PaymentMethod;
  bankSelected?: string;
  status: 'completed' | 'pending' | 'refunded';
  paymentProofImageUrl?: string;
  paymentProofUploadedAt?: string;
  paymentProofNote?: string;
  affiliateCode?: string;
  affiliateCommissionVND: number;
  affiliatePointsAwarded: number;
  careStatus?: 'pending' | 'supported';
  eInvoice?: EInvoiceInfo;
  createdAt: string;
}

export interface TaxSettings {
  vatEnabled: boolean;
  defaultVatRate: number; // percentage, e.g., 8 or 10
  invoiceSerialPrefix: string; // e.g., '1C26H2T'
  autoIssueInvoice: boolean;
  affiliateWithholdingRate: number; // percentage, e.g., 10
  withholdingThresholdVND: number; // e.g., 2_000_000
  pointPerThousandVND: number; // e.g., 1
}

export interface PaymentSettings {
  defaultMethod: PaymentMethod;
  enabledMethods: PaymentMethod[];
  minWithdrawalVND: number;
  payoutScheduleLabel: string;
  autoApproveOrders: boolean;
  receivingBankName: string;
  receivingAccountNumber: string;
  receivingAccountHolder: string;
  uploadedQrImageUrl?: string;
  adminPaymentNote?: string;
  zaloGroupName?: string;
  zaloGroupUrl?: string;
  zaloQrImageUrl?: string;
  momoPhone: string;
  zalopayPhone: string;
  viettelPayPhone: string;
  gatewayProvider: 'vietqr_sepay' | 'payos' | 'vnpay' | 'momo_business';
  webhookEndpoint: string;
  transferNotePrefix: string;
  adminNotificationEmail?: string;
  emailSenderName?: string;
}

export interface DomainRecord {
  id: string;
  hostname: string;
  isPrimary: boolean;
  dnsStatus: 'verified' | 'pending';
  sslStatus: 'active' | 'provisioning';
  recordType: 'A' | 'CNAME';
  dnsHost: string;
  dnsTarget: string;
  txtHost: string;
  txtValue: string;
  lastCheckedAt?: string;
  lastCheckMessage?: string;
  addedAt: string;
}

export interface SiteSettings {
  siteName: string;
  siteTagline: string;
  seoDescription: string;
  footerCopyright: string;
  hostingProvider: 'vercel' | 'cloudflare' | 'custom_vps';
  customServerIp: string;
  enforceHttpsRedirect: boolean;
  enableWwwRedirect: boolean;
  domains: DomainRecord[];
}

export interface AffiliatePayout {
  id: string;
  affiliateId: string;
  affiliateName: string;
  pointsRedeemed: number;
  grossAmountVND: number;
  taxWithheldVND: number;
  netAmountVND: number;
  redeemType: 'cash' | 'voucher';
  method: string;
  destination: string;
  status: 'completed' | 'processing';
  createdAt: string;
  paidAt?: string;
}

export interface StudentProgress {
  courseId: string;
  completedLessonIds: string[];
  studyMinutesByDay: number[]; // last 7 days
  notes: Record<string, string>; // lessonId -> note text
  quizScores: Record<string, boolean>; // lessonId -> passed
  lastWatchedLessonId?: string;
}

export interface PushNotification {
  id: string;
  userId: string;
  title: string;
  body: string;
  category: 'learning' | 'payment' | 'affiliate' | 'security';
  read: boolean;
  createdAt: string;
  targetView?: ViewTab;
}

export interface NotificationPrefs {
  browserPushEnabled: boolean;
  learningReminders: boolean;
  invoiceAlerts: boolean;
  affiliateAlerts: boolean;
}

export interface EmailDispatchLog {
  id: string;
  toEmail: string;
  toName: string;
  subject: string;
  templateType:
    | 'enrollment_confirmation'
    | 'vat_einvoice'
    | 'affiliate_commission'
    | 'progress_nudge'
    | 'account_credentials';
  orderCode?: string;
  htmlBody: string;
  sentAt: string;
}

export interface SecurityEventLog {
  id: string;
  userId: string;
  lessonTitle: string;
  eventType: 'focus_loss' | 'context_menu_blocked' | 'shortcut_blocked' | 'screen_capture_blocked';
  timestamp: string;
}

export interface ArticleSection {
  heading: string;
  body: string;
  keyPoints?: string[];
}

export interface Article {
  id: string;
  slug: string;
  category: string;
  title: string;
  excerpt: string;
  readMinutes: number;
  publishedAt: string;
  authorName: string;
  authorRole: string;
  relatedCourseId: string;
  sections: ArticleSection[];
}

