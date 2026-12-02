import React, { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { Lock, LogIn } from 'lucide-react';
import { AccountAndNotificationDrawer } from './components/AccountAndNotificationDrawer';
import { ChangePasswordModal, LoginModal } from './components/AuthModals';
import { CatalogView } from './components/CatalogView';
import { H2TLogo } from './components/H2TLogo';
import { Header, WorkspaceRoleBar } from './components/Header';

const AdminDashboard = lazy(() =>
  import('./components/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);
const AffiliateDashboard = lazy(() =>
  import('./components/AffiliateDashboard').then((m) => ({
    default: m.AffiliateDashboard,
  }))
);
const CheckoutModal = lazy(() =>
  import('./components/CheckoutModal').then((m) => ({ default: m.CheckoutModal }))
);
const DRMVideoPlayer = lazy(() =>
  import('./components/DRMVideoPlayer').then((m) => ({ default: m.DRMVideoPlayer }))
);
const EInvoiceModal = lazy(() =>
  import('./components/EInvoiceModal').then((m) => ({ default: m.EInvoiceModal }))
);
const InstructorDashboard = lazy(() =>
  import('./components/InstructorDashboard').then((m) => ({
    default: m.InstructorDashboard,
  }))
);
const TransactionsView = lazy(() =>
  import('./components/TransactionsView').then((m) => ({ default: m.TransactionsView }))
);
import {
  INITIAL_ARTICLES,
  INITIAL_COURSES,
  INITIAL_EMAIL_LOGS,
  INITIAL_MEMBERS,
  INITIAL_NOTIFICATIONS,
  INITIAL_PAYMENT_SETTINGS,
  INITIAL_PAYOUTS,
  INITIAL_PROGRESS,
  INITIAL_TAX_SETTINGS,
  INITIAL_TRANSACTIONS,
} from './data/initialData';
import {
  AffiliatePayout,
  AffiliatePayoutAccount,
  Article,
  Course,
  EInvoiceInfo,
  EmailDispatchLog,
  Member,
  NotificationPrefs,
  PaymentMethod,
  PaymentSettings,
  PushNotification,
  SecurityEventLog,
  StudentProgress,
  TaxSettings,
  Transaction,
  UserRole,
  ViewTab,
} from './types';
import {
  GUEST_MEMBER,
  generateSalt,
  generateTemporaryPassword,
  hashPassword,
  verifyPassword,
} from './utils/auth';
import { formatNumberVN, formatVND, getPaymentMethodLabel } from './utils/format';

const STORAGE_KEY = 'h2t_fbads_state_v4';

interface PersistedState {
  members: Member[];
  courses: Course[];
  articles: Article[];
  transactions: Transaction[];
  payouts: AffiliatePayout[];
  taxSettings: TaxSettings;
  paymentSettings: PaymentSettings;
  progressMap: Record<string, StudentProgress>;
  notifications: PushNotification[];
  emailLogs: EmailDispatchLog[];
  currentUserId: string;
}

function loadInitialState(): PersistedState {
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistedState>;
        if (parsed.members?.length && parsed.courses?.length) {
          const defaultAdminSeed = INITIAL_MEMBERS.find((m) => m.id === 'MEM-104');
          const migratedMembers = parsed.members.map((m) => {
            if (
              m.id === 'MEM-104' &&
              defaultAdminSeed &&
              m.email === 'hoangnam.admin@h2t.edu.vn' &&
              !m.passwordHash
            ) {
              return {
                ...m,
                name: defaultAdminSeed.name,
                email: defaultAdminSeed.email,
                passwordSalt: defaultAdminSeed.passwordSalt,
                passwordHash: defaultAdminSeed.passwordHash,
                mustChangePassword: false,
              };
            }
            return m;
          });
          const mergedPaymentSettings = {
            ...INITIAL_PAYMENT_SETTINGS,
            ...(parsed.paymentSettings ?? {}),
          };
          if (mergedPaymentSettings.adminNotificationEmail === 'hoangnam.admin@h2t.edu.vn') {
            mergedPaymentSettings.adminNotificationEmail =
              INITIAL_PAYMENT_SETTINGS.adminNotificationEmail;
          }
          const rawUserId = parsed.currentUserId ?? GUEST_MEMBER.id;
          const legacyDefaultStudent =
            rawUserId === 'MEM-101' &&
            !migratedMembers.find((m) => m.id === 'MEM-101')?.passwordHash;
          const validUserId =
            legacyDefaultStudent ||
            (rawUserId !== GUEST_MEMBER.id &&
              !migratedMembers.some((m) => m.id === rawUserId))
              ? GUEST_MEMBER.id
              : rawUserId;
          return {
            members: migratedMembers,
            courses: parsed.courses,
            articles: Array.isArray(parsed.articles) ? parsed.articles : INITIAL_ARTICLES,
            transactions: parsed.transactions ?? INITIAL_TRANSACTIONS,
            payouts: parsed.payouts ?? INITIAL_PAYOUTS,
            taxSettings: parsed.taxSettings ?? INITIAL_TAX_SETTINGS,
            paymentSettings: mergedPaymentSettings,
            progressMap: parsed.progressMap ?? INITIAL_PROGRESS,
            notifications: parsed.notifications ?? INITIAL_NOTIFICATIONS,
            emailLogs: parsed.emailLogs ?? INITIAL_EMAIL_LOGS,
            currentUserId: validUserId,
          };
        }
      }
    } catch {
      // Fallback to seed data
    }
  }
  return {
    members: INITIAL_MEMBERS,
    courses: INITIAL_COURSES,
    articles: INITIAL_ARTICLES,
    transactions: INITIAL_TRANSACTIONS,
    payouts: INITIAL_PAYOUTS,
    taxSettings: INITIAL_TAX_SETTINGS,
    paymentSettings: INITIAL_PAYMENT_SETTINGS,
    progressMap: INITIAL_PROGRESS,
    notifications: INITIAL_NOTIFICATIONS,
    emailLogs: INITIAL_EMAIL_LOGS,
    currentUserId: GUEST_MEMBER.id,
  };
}

export default function App() {
  const [state, setState] = useState<PersistedState>(loadInitialState);
  const [activeView, setActiveView] = useState<ViewTab>('catalog');
  const [selectedCourseId, setSelectedCourseId] = useState<string>(
    state.courses[0]?.id || 'CRS-01'
  );
  const [selectedLessonId, setSelectedLessonId] = useState<string | undefined>(
    undefined
  );

  const [checkoutCourse, setCheckoutCourse] = useState<Course | null>(null);
  const [eInvoiceTx, setEInvoiceTx] = useState<Transaction | null>(null);
  const [accountDrawerOpen, setAccountDrawerOpen] = useState(false);
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [loginInitialEmail, setLoginInitialEmail] = useState('');
  const [changePasswordModalOpen, setChangePasswordModalOpen] = useState(false);
  const [securityLogs, setSecurityLogs] = useState<SecurityEventLog[]>([]);
  const [activeRefCode, setActiveRefCode] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    const ref = params.get('ref');
    return ref ? ref.trim().toUpperCase() : null;
  });

  const [notifPrefs, setNotifPrefs] = useState<NotificationPrefs>({
    browserPushEnabled:
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'granted',
    learningReminders: true,
    invoiceAlerts: true,
    affiliateAlerts: true,
  });

  const [toast, setToast] = useState<{ title: string; body: string } | null>(null);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window === 'undefined') return 'light';
    try {
      const saved =
        window.localStorage.getItem('h2t_theme') ||
        window.localStorage.getItem('minhtriet_theme');
      if (saved === 'dark' || saved === 'light') return saved;
      if (
        window.matchMedia &&
        window.matchMedia('(prefers-color-scheme: dark)').matches
      ) {
        return 'dark';
      }
    } catch {
      // Ignore storage restrictions
    }
    return 'light';
  });

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      window.localStorage.setItem('h2t_theme', theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  // Persist to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  const currentUser = useMemo(() => {
    if (state.currentUserId === GUEST_MEMBER.id) return GUEST_MEMBER;
    return (
      state.members.find((m) => m.id === state.currentUserId) ||
      state.members[0]
    );
  }, [state.members, state.currentUserId]);

  const unreadNotifications = useMemo(
    () =>
      state.notifications.filter(
        (n) =>
          !n.read && (n.userId === currentUser.id || currentUser.role === 'admin')
      ).length,
    [state.notifications, currentUser]
  );

  const dispatchNotification = useCallback(
    (payload: {
      userId: string;
      title: string;
      body: string;
      category: PushNotification['category'];
      targetView?: ViewTab;
    }) => {
      const notif: PushNotification = {
        id: `NTF-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        userId: payload.userId,
        title: payload.title,
        body: payload.body,
        category: payload.category,
        read: false,
        createdAt: new Date().toISOString(),
        targetView: payload.targetView,
      };

      setState((prev) => ({
        ...prev,
        notifications: [notif, ...prev.notifications].slice(0, 40),
      }));

      setToast({ title: payload.title, body: payload.body });
      setTimeout(() => setToast(null), 5000);

      if (
        notifPrefs.browserPushEnabled &&
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted'
      ) {
        try {
          new Notification(payload.title, { body: payload.body });
        } catch {
          // Ignore environments blocking constructor
        }
      }
    },
    [notifPrefs.browserPushEnabled]
  );

  const handleOpenLoginModal = (prefillEmail?: string) => {
    setLoginInitialEmail(prefillEmail || '');
    setLoginModalOpen(true);
  };

  const handleLogoutToGuest = () => {
    setState((prev) => ({ ...prev, currentUserId: GUEST_MEMBER.id }));
    if (
      activeView === 'affiliate' ||
      activeView === 'transactions' ||
      activeView === 'admin' ||
      activeView === 'instructor'
    ) {
      setActiveView('catalog');
    }
    setToast({
      title: 'Đã đăng xuất',
      body: 'Bạn đang xem website với tư cách Khách vãng lai.',
    });
    setTimeout(() => setToast(null), 3500);
  };

  const handleLoginWithCredentials = async (email: string, password: string) => {
    const normalizedEmail = email.trim().toLowerCase();
    const matched = state.members.find(
      (m) => m.email.trim().toLowerCase() === normalizedEmail
    );
    if (!matched) {
      return {
        ok: false,
        message:
          'Không tìm thấy tài khoản với Email này. Bạn có thể đăng ký khóa học và chuyển khoản để hệ thống tự động tạo tài khoản qua Email.',
      };
    }
    if (matched.status === 'suspended') {
      return {
        ok: false,
        message: 'Tài khoản này đang bị tạm khóa. Vui lòng liên hệ Quản trị viên H2T.',
      };
    }
    if (!matched.passwordHash || !matched.passwordSalt) {
      return {
        ok: false,
        message:
          'Tài khoản này chưa được thiết lập mật khẩu đăng nhập. Vui lòng liên hệ Quản trị viên H2T để cấp mật khẩu tạm.',
      };
    }
    const valid = await verifyPassword(
      password,
      matched.passwordSalt,
      matched.passwordHash
    );
    if (!valid) {
      return {
        ok: false,
        message: 'Email hoặc mật khẩu chưa chính xác. Vui lòng kiểm tra lại.',
      };
    }

    setState((prev) => ({ ...prev, currentUserId: matched.id }));
    if (matched.role === 'admin') {
      setActiveView('admin');
    } else if (matched.role === 'instructor') {
      setActiveView('instructor');
    } else if (matched.role === 'affiliate') {
      setActiveView('affiliate');
    } else if (activeView === 'admin' || activeView === 'instructor' || activeView === 'affiliate') {
      setActiveView('classroom');
    }
    setToast({
      title: `Xin chào ${matched.name}`,
      body: matched.mustChangePassword
        ? 'Đăng nhập thành công. Vui lòng đổi mật khẩu mới để bảo mật tài khoản.'
        : 'Đăng nhập thành công vào hệ thống H2T Academy.',
    });
    setTimeout(() => setToast(null), 4000);
    return {
      ok: true,
      message: 'Đăng nhập thành công.',
      mustChangePassword: matched.mustChangePassword,
    };
  };

  const handleChangeMemberRole = (memberId: string, nextRole: UserRole) => {
    if (currentUser.role !== 'admin') return;
    if (memberId === currentUser.id) return;
    setState((prev) => ({
      ...prev,
      members: prev.members.map((m) =>
        m.id === memberId ? { ...m, role: nextRole } : m
      ),
    }));
    const target = state.members.find((m) => m.id === memberId);
    setToast({
      title: 'Đã cập nhật phân quyền',
      body: `${target?.name || 'Thành viên'} đã được phân bổ vai trò mới.`,
    });
    setTimeout(() => setToast(null), 3500);
  };

  const handleResetMemberPassword = async (memberId: string) => {
    if (currentUser.role !== 'admin') return;
    const target = state.members.find((m) => m.id === memberId);
    if (!target) return;
    const tempPassword = generateTemporaryPassword();
    const salt = generateSalt();
    const hash = await hashPassword(tempPassword, salt);
    const nowIso = new Date().toISOString();
    const resetEmailLog: EmailDispatchLog = {
      id: `EML-${Date.now()}`,
      toEmail: target.email,
      toName: target.name,
      subject: `[H2T Academy] Mật khẩu đăng nhập tạm thời mới (${target.email})`,
      templateType: 'account_credentials',
      htmlBody: `Xin chào ${target.name},\n\nQuản trị viên H2T vừa cấp lại mật khẩu đăng nhập tạm thời cho tài khoản của bạn:\n\n- Email đăng nhập: ${target.email}\n- Mật khẩu tạm thời: ${tempPassword}\n\nVui lòng đăng nhập và đổi sang mật khẩu mới ngay sau khi vào hệ thống.\n\nTrân trọng,\nThương hiệu Đào tạo H2T`,
      sentAt: nowIso,
    };
    setState((prev) => ({
      ...prev,
      members: prev.members.map((m) =>
        m.id === memberId
          ? {
              ...m,
              passwordHash: hash,
              passwordSalt: salt,
              mustChangePassword: true,
            }
          : m
      ),
      emailLogs: [resetEmailLog, ...prev.emailLogs],
    }));
    setToast({
      title: `Đã cấp lại mật khẩu cho ${target.name}`,
      body: `Kiểm tra chi tiết email cấp mật khẩu tạm trong mục Email tự động.`,
    });
    setTimeout(() => setToast(null), 4000);
  };

  const handleSubmitPasswordChange = async (payload: {
    currentPassword?: string;
    newPassword: string;
  }) => {
    if (currentUser.role === 'guest') {
      return { ok: false, message: 'Vui lòng đăng nhập trước khi đổi mật khẩu.' };
    }
    if (!currentUser.mustChangePassword && currentUser.passwordHash) {
      const okCurrent = await verifyPassword(
        payload.currentPassword || '',
        currentUser.passwordSalt,
        currentUser.passwordHash
      );
      if (!okCurrent) {
        return { ok: false, message: 'Mật khẩu hiện tại không chính xác.' };
      }
    }
    const newSalt = generateSalt();
    const newHash = await hashPassword(payload.newPassword, newSalt);
    setState((prev) => ({
      ...prev,
      members: prev.members.map((m) =>
        m.id === currentUser.id
          ? {
              ...m,
              passwordHash: newHash,
              passwordSalt: newSalt,
              mustChangePassword: false,
            }
          : m
      ),
    }));
    setToast({
      title: 'Đã đổi mật khẩu thành công',
      body: 'Mật khẩu mới đã được áp dụng cho tài khoản của bạn.',
    });
    setTimeout(() => setToast(null), 4000);
    return { ok: true, message: 'Đã cập nhật mật khẩu mới thành công.' };
  };

  const handleOpenClassroom = (courseId: string, lessonId?: string) => {
    setSelectedCourseId(courseId);
    setSelectedLessonId(lessonId);
    setActiveView('classroom');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCompletePayment = async (payload: {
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
  }): Promise<{
    transaction: Transaction;
    provisionedAccountEmail?: string;
    dispatchedEmail?: EmailDispatchLog;
  }> => {
    const nowIso = new Date().toISOString();
    const randomDigits = Math.floor(1000 + Math.random() * 9000);
    const orderCode = `H2T-${nowIso.slice(0, 10).replace(/-/g, '')}-${randomDigits}`;
    const studyAccessCode = `HOC-${payload.course.id.replace('-', '')}-${randomDigits}`;

    const subtotalVND = payload.course.priceVND;
    const validRef =
      payload.affiliateCode &&
      payload.affiliateCode.toUpperCase() !== currentUser.affiliateCode.toUpperCase()
        ? payload.affiliateCode.toUpperCase()
        : undefined;

    const discountVND = validRef ? Math.round(subtotalVND * 0.05) : 0;
    const taxableBase = subtotalVND - discountVND;
    const vatRate = state.taxSettings.vatEnabled
      ? state.taxSettings.defaultVatRate
      : 0;
    const vatAmountVND = Math.round((taxableBase * vatRate) / 100);
    const totalVND = taxableBase + vatAmountVND;

    const affiliatePartner = validRef
      ? state.members.find((m) => m.affiliateCode.toUpperCase() === validRef)
      : undefined;

    const adminUser = state.members.find((m) => m.role === 'admin');

    const affiliateCommissionVND = validRef
      ? Math.round(taxableBase * payload.course.commissionRate)
      : 0;
    const affiliatePointsAwarded = validRef
      ? Math.round(affiliateCommissionVND / 1000) *
        state.taxSettings.pointPerThousandVND
      : 0;

    const invoiceSeq = String(125 + state.transactions.length).padStart(7, '0');
    const eInvoice: EInvoiceInfo | undefined = payload.eInvoiceRequest
      ? {
          ...payload.eInvoiceRequest,
          invoiceSerial: state.taxSettings.invoiceSerialPrefix,
          invoiceNumber: invoiceSeq,
          taxAuthorityCode: `M1-26-88412-${invoiceSeq}VN`,
          issuedAt: nowIso,
        }
      : undefined;

    const isAutoApproved = state.paymentSettings.autoApproveOrders;
    const normalizedBuyerEmail = payload.buyerEmail.trim().toLowerCase();
    const matchedByEmail = state.members.find(
      (m) => m.email.trim().toLowerCase() === normalizedBuyerEmail
    );
    const existingTargetMember =
      matchedByEmail ||
      (currentUser.role !== 'guest'
        ? state.members.find((m) => m.id === currentUser.id)
        : undefined);

    let provisionedMember: Member | undefined;
    let tempPasswordForEmail: string | undefined;

    if (isAutoApproved && !existingTargetMember) {
      tempPasswordForEmail = generateTemporaryPassword();
      const salt = generateSalt();
      const hash = await hashPassword(tempPasswordForEmail, salt);
      const refBase =
        payload.buyerName
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-zA-Z0-9]/g, '')
          .toUpperCase()
          .slice(0, 6) || 'HOCVIEN';
      const unlockedIds = Array.from(
        new Set(
          [payload.course.id, payload.bonusCourse?.id].filter(Boolean) as string[]
        )
      );

      provisionedMember = {
        id: `MEM-${Date.now().toString().slice(-5)}`,
        name: payload.buyerName,
        email: payload.buyerEmail,
        phone: payload.buyerPhone,
        role: 'student',
        status: 'active',
        joinedAt: nowIso,
        affiliateCode: `${refBase}${String(randomDigits).slice(-2)}`,
        points: 0,
        pendingCommissionVND: 0,
        totalWithdrawnVND: 0,
        totalSpentVND: totalVND,
        enrolledCourseIds: unlockedIds,
        studyAccessCodes: [studyAccessCode],
        passwordHash: hash,
        passwordSalt: salt,
        mustChangePassword: true,
      };
    }

    const resolvedBuyerId = provisionedMember
      ? provisionedMember.id
      : existingTargetMember
      ? existingTargetMember.id
      : GUEST_MEMBER.id;

    const newTx: Transaction = {
      id: `TX-${Date.now()}`,
      orderCode,
      paymentReferenceCode: payload.paymentReferenceCode,
      studyAccessCode,
      courseId: payload.course.id,
      courseTitle: payload.course.title,
      bonusCourseId: payload.bonusCourse?.id,
      bonusCourseTitle: payload.bonusCourse?.title,
      buyerId: resolvedBuyerId,
      buyerName: payload.buyerName,
      buyerPhone: payload.buyerPhone,
      buyerEmail: payload.buyerEmail,
      subtotalVND,
      discountVND,
      vatRate,
      vatAmountVND,
      totalVND,
      paymentMethod: payload.paymentMethod,
      bankSelected: payload.bankSelected,
      status: isAutoApproved ? 'completed' : 'pending',
      affiliateCode: validRef,
      affiliateCommissionVND,
      affiliatePointsAwarded,
      careStatus: validRef ? 'pending' : undefined,
      eInvoice,
      createdAt: nowIso,
    };

    const extraEmails: EmailDispatchLog[] = [];

    if (isAutoApproved) {
      const credentialsSection = tempPasswordForEmail
        ? `\n\nThông tin đăng nhập tài khoản học viên mới:\n- Email đăng nhập: ${payload.buyerEmail}\n- Mật khẩu tạm thời: ${tempPasswordForEmail}\n(Lưu ý: Hãy đăng nhập và đổi sang mật khẩu riêng của bạn ngay sau lần đăng nhập đầu tiên.)`
        : '';

      extraEmails.push({
        id: `EML-${Date.now()}`,
        toEmail: payload.buyerEmail,
        toName: payload.buyerName,
        subject: tempPasswordForEmail
          ? `[H2T Academy] Tài khoản, Mật khẩu & Mã học (${studyAccessCode}) · ${orderCode}`
          : `[H2T Academy] Mã học vào lớp (${studyAccessCode}) & Xác nhận thanh toán ${orderCode}`,
        templateType: tempPasswordForEmail
          ? 'account_credentials'
          : eInvoice
          ? 'vat_einvoice'
          : 'enrollment_confirmation',
        orderCode,
        htmlBody: `Xin chào ${payload.buyerName},\n\nThanh toán qua ${getPaymentMethodLabel(
          payload.paymentMethod
        )} cho khóa học "${payload.course.title}" tại H2T đã được xác nhận thành công.\n\n- Mã học vào lớp: ${studyAccessCode}\n- Mã thanh toán: ${payload.paymentReferenceCode}\n- SĐT đăng ký: ${payload.buyerPhone}\n- Khóa học chính: ${payload.course.title}${
          payload.bonusCourse
            ? `\n- Khóa học tặng kèm miễn phí (mã giới thiệu ${validRef}): ${payload.bonusCourse.title}`
            : ''
        }\n- Tổng thanh toán (gồm VAT ${vatRate}%): ${formatVND(totalVND)}${
          eInvoice
            ? `\n- Hóa đơn điện tử: Ký hiệu ${eInvoice.invoiceSerial} · Số ${eInvoice.invoiceNumber} · Mã CQT ${eInvoice.taxAuthorityCode}`
            : ''
        }${credentialsSection}\n\nHãy đăng nhập bằng Email và nhập mã học "${studyAccessCode}" tại Phòng học.\nLưu ý lộ trình: Bạn cần hoàn thành hết Phần 1 để mở khóa Phần 2 của khóa học.\n\nTrân trọng,\nThương hiệu Đào tạo H2T`,
        sentAt: nowIso,
      });

      if (affiliatePartner) {
        extraEmails.push({
          id: `EML-${Date.now() + 1}`,
          toEmail: affiliatePartner.email,
          toName: affiliatePartner.name,
          subject: `[H2T Affiliate] Học viên mới ${payload.buyerName} cần chăm sóc & hỗ trợ (${validRef})`,
          templateType: 'affiliate_commission',
          orderCode,
          htmlBody: `Xin chào ${affiliatePartner.name},\n\nCó học viên mới vừa đăng ký thành công qua mã giới thiệu ${validRef} của bạn. Vui lòng chủ động liên hệ chăm sóc và hỗ trợ học viên vào học:\n\n- Họ tên học viên: ${payload.buyerName}\n- Số điện thoại: ${payload.buyerPhone}\n- Email: ${payload.buyerEmail}\n- Khóa học đăng ký: ${payload.course.title}${
            payload.bonusCourse ? `\n- Khóa học tặng kèm: ${payload.bonusCourse.title}` : ''
          }\n- Mã học đã cấp: ${studyAccessCode}\n- Hoa hồng ghi nhận: ${formatVND(
            affiliateCommissionVND
          )} (+${affiliatePointsAwarded} điểm)\n\nBạn có thể cập nhật trạng thái chăm sóc trong Bảng điều khiển Cộng tác viên.`,
          sentAt: nowIso,
        });
      }
    }

    const adminNotifyEmail = (
      state.paymentSettings.adminNotificationEmail ||
      adminUser?.email ||
      ''
    ).trim();

    if (adminNotifyEmail) {
      extraEmails.push({
        id: `EML-${Date.now() + 2}`,
        toEmail: adminNotifyEmail,
        toName: adminUser?.name || 'Quản trị viên H2T',
        subject: isAutoApproved
          ? `[Admin Alert] Đăng ký mới ${orderCode} · Mã học ${studyAccessCode}`
          : `[Admin Alert] Đơn chờ đối soát ${orderCode} · ${payload.paymentReferenceCode}`,
        templateType: 'enrollment_confirmation',
        orderCode,
        htmlBody: `Báo cáo Quản trị viên (${adminNotifyEmail}),\n\n${
          isAutoApproved
            ? 'Hệ thống vừa ghi nhận 01 đăng ký thanh toán thành công:'
            : 'Có 01 đơn hàng mới đang chờ Quản trị viên đối soát tiền vào tài khoản:'
        }\n- Học viên: ${payload.buyerName} (${payload.buyerPhone} · ${payload.buyerEmail})\n- Mã thanh toán: ${payload.paymentReferenceCode}\n- Mã học đã cấp: ${studyAccessCode}\n- Khóa học chính: ${payload.course.title}${
          payload.bonusCourse ? `\n- Khóa tặng kèm: ${payload.bonusCourse.title}` : ''
        }${validRef ? `\n- Mã giới thiệu: ${validRef}` : ''}\n- Tổng thu: ${formatVND(totalVND)} (VAT ${formatVND(vatAmountVND)})`,
        sentAt: nowIso,
      });
    }

    setState((prev) => {
      const updatedMembers = prev.members.map((m) => {
        if (existingTargetMember && m.id === existingTargetMember.id) {
          if (!isAutoApproved) {
            return { ...m, phone: payload.buyerPhone };
          }
          const toAdd = [payload.course.id];
          if (payload.bonusCourse) toAdd.push(payload.bonusCourse.id);
          const enrolled = Array.from(
            new Set([...m.enrolledCourseIds, ...toAdd])
          );
          const codes = Array.from(
            new Set([...(m.studyAccessCodes || []), studyAccessCode])
          );
          return {
            ...m,
            phone: payload.buyerPhone,
            totalSpentVND: m.totalSpentVND + totalVND,
            enrolledCourseIds: enrolled,
            studyAccessCodes: codes,
          };
        }
        if (isAutoApproved && affiliatePartner && m.id === affiliatePartner.id) {
          return {
            ...m,
            points: m.points + affiliatePointsAwarded,
            pendingCommissionVND:
              m.pendingCommissionVND + affiliateCommissionVND,
          };
        }
        return m;
      });

      return {
        ...prev,
        transactions: [newTx, ...prev.transactions],
        courses: isAutoApproved
          ? prev.courses.map((c) =>
              c.id === payload.course.id || c.id === payload.bonusCourse?.id
                ? { ...c, studentsCount: c.studentsCount + 1 }
                : c
            )
          : prev.courses,
        members: provisionedMember ? [provisionedMember, ...updatedMembers] : updatedMembers,
        emailLogs: [...extraEmails, ...prev.emailLogs],
      };
    });

    if (isAutoApproved) {
      if (provisionedMember) {
        setToast({
          title: `Đã tạo tài khoản & gửi mật khẩu tới ${payload.buyerEmail}`,
          body: 'Kiểm tra Email vừa gửi để lấy mật khẩu đăng nhập và đổi mật khẩu mới.',
        });
        setTimeout(() => setToast(null), 5000);
      } else {
        dispatchNotification({
          userId: resolvedBuyerId,
          title: `Đã cấp mã học ${studyAccessCode} qua Email`,
          body: payload.bonusCourse
            ? `Mở khóa ${payload.course.title} và tặng kèm ${payload.bonusCourse.title}.`
            : `Kiểm tra email ${payload.buyerEmail} để nhận mã học và vào lớp.`,
          category: 'payment',
          targetView: 'classroom',
        });
      }

      if (affiliatePartner) {
        dispatchNotification({
          userId: affiliatePartner.id,
          title: `Học viên mới cần chăm sóc: ${payload.buyerName}`,
          body: `SĐT ${payload.buyerPhone} (${payload.buyerEmail}) vừa đăng ký qua mã ${validRef}. Hoa hồng +${formatVND(
            affiliateCommissionVND
          )}.`,
          category: 'affiliate',
          targetView: 'affiliate',
        });
      }

      if (adminUser) {
        dispatchNotification({
          userId: adminUser.id,
          title: `Đăng ký mới ${orderCode} (${formatVND(totalVND)})`,
          body: `Học viên ${payload.buyerName} · SĐT ${payload.buyerPhone} · Mã học ${studyAccessCode}${
            validRef ? ` · Qua mã ${validRef}` : ''
          }.`,
          category: 'payment',
          targetView: 'admin',
        });
      }
    } else {
      setToast({
        title: `Đã ghi nhận đơn hàng ${orderCode} chờ đối soát`,
        body: `Sau khi Quản trị viên xác nhận chuyển khoản ${payload.paymentReferenceCode}, hệ thống sẽ gửi mã học & mật khẩu qua ${payload.buyerEmail}.`,
      });
      setTimeout(() => setToast(null), 5000);

      if (adminUser) {
        dispatchNotification({
          userId: adminUser.id,
          title: `Cần đối soát đơn ${orderCode} (${formatVND(totalVND)})`,
          body: `Học viên ${payload.buyerName} · Mã CK ${payload.paymentReferenceCode}. Vào mục Cài đặt thanh toán để duyệt.`,
          category: 'payment',
          targetView: 'admin',
        });
      }
    }

    return {
      transaction: newTx,
      provisionedAccountEmail: provisionedMember ? payload.buyerEmail : undefined,
      dispatchedEmail: isAutoApproved ? extraEmails[0] : undefined,
    };
  };

  const handleApproveTransaction = async (txId: string) => {
    const tx = state.transactions.find((t) => t.id === txId);
    if (!tx || tx.status !== 'pending') return;

    const nowIso = new Date().toISOString();
    const affiliatePartner = tx.affiliateCode
      ? state.members.find(
          (m) => m.affiliateCode.toUpperCase() === tx.affiliateCode?.toUpperCase()
        )
      : undefined;

    const existingBuyer = state.members.find(
      (m) =>
        m.id === tx.buyerId ||
        m.email.trim().toLowerCase() === tx.buyerEmail.trim().toLowerCase()
    );

    let provisionedMember: Member | undefined;
    let tempPasswordForEmail: string | undefined;

    if (!existingBuyer) {
      tempPasswordForEmail = generateTemporaryPassword();
      const salt = generateSalt();
      const hash = await hashPassword(tempPasswordForEmail, salt);
      const refBase =
        tx.buyerName
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-zA-Z0-9]/g, '')
          .toUpperCase()
          .slice(0, 6) || 'HOCVIEN';
      const unlockedIds = Array.from(
        new Set([tx.courseId, tx.bonusCourseId].filter(Boolean) as string[])
      );
      provisionedMember = {
        id: `MEM-${Date.now().toString().slice(-5)}`,
        name: tx.buyerName,
        email: tx.buyerEmail,
        phone: tx.buyerPhone,
        role: 'student',
        status: 'active',
        joinedAt: nowIso,
        affiliateCode: `${refBase}${String(Date.now()).slice(-2)}`,
        points: 0,
        pendingCommissionVND: 0,
        totalWithdrawnVND: 0,
        totalSpentVND: tx.totalVND,
        enrolledCourseIds: unlockedIds,
        studyAccessCodes: [tx.studyAccessCode],
        passwordHash: hash,
        passwordSalt: salt,
        mustChangePassword: true,
      };
    }

    const resolvedBuyerId = provisionedMember
      ? provisionedMember.id
      : existingBuyer
      ? existingBuyer.id
      : tx.buyerId;

    const credentialsSection = tempPasswordForEmail
      ? `\n\nThông tin đăng nhập tài khoản học viên mới:\n- Email đăng nhập: ${tx.buyerEmail}\n- Mật khẩu tạm thời: ${tempPasswordForEmail}\n(Lưu ý: Vui lòng đăng nhập bằng mật khẩu tạm và đổi sang mật khẩu mới ngay sau khi vào tài khoản.)`
      : '';

    const extraEmails: EmailDispatchLog[] = [
      {
        id: `EML-${Date.now()}`,
        toEmail: tx.buyerEmail,
        toName: tx.buyerName,
        subject: tempPasswordForEmail
          ? `[H2T Academy] Đã duyệt chuyển khoản · Tài khoản, Mật khẩu & Mã học (${tx.studyAccessCode})`
          : `[H2T Academy] Đã đối soát & Cấp mã học (${tx.studyAccessCode}) cho đơn ${tx.orderCode}`,
        templateType: tempPasswordForEmail
          ? 'account_credentials'
          : tx.eInvoice
          ? 'vat_einvoice'
          : 'enrollment_confirmation',
        orderCode: tx.orderCode,
        htmlBody: `Xin chào ${tx.buyerName},\n\nQuản trị viên H2T đã xác nhận thanh toán thành công cho đơn hàng ${tx.orderCode}.\n\n- Mã học vào lớp: ${tx.studyAccessCode}\n- Khóa học chính: ${tx.courseTitle}${
          tx.bonusCourseTitle ? `\n- Khóa học tặng kèm: ${tx.bonusCourseTitle}` : ''
        }\n- Tổng thanh toán: ${formatVND(tx.totalVND)}${credentialsSection}\n\nBạn có thể đăng nhập và vào Phòng học ngay bây giờ.\n\nTrân trọng,\nThương hiệu Đào tạo H2T`,
        sentAt: nowIso,
      },
    ];

    if (affiliatePartner) {
      extraEmails.push({
        id: `EML-${Date.now() + 1}`,
        toEmail: affiliatePartner.email,
        toName: affiliatePartner.name,
        subject: `[H2T Affiliate] Đơn ${tx.orderCode} đã duyệt · Cộng hoa hồng ${formatVND(
          tx.affiliateCommissionVND
        )}`,
        templateType: 'affiliate_commission',
        orderCode: tx.orderCode,
        htmlBody: `Xin chào ${affiliatePartner.name},\n\nĐơn hàng ${tx.orderCode} của học viên ${tx.buyerName} (qua mã ${tx.affiliateCode}) đã được Quản trị viên đối soát thành công.\nHoa hồng ghi nhận: ${formatVND(
          tx.affiliateCommissionVND
        )} (+${tx.affiliatePointsAwarded} điểm).`,
        sentAt: nowIso,
      });
    }

    setState((prev) => {
      const updatedMembers = prev.members.map((m) => {
        if (existingBuyer && m.id === existingBuyer.id) {
          const toAdd = [tx.courseId];
          if (tx.bonusCourseId) toAdd.push(tx.bonusCourseId);
          return {
            ...m,
            totalSpentVND: m.totalSpentVND + tx.totalVND,
            enrolledCourseIds: Array.from(new Set([...m.enrolledCourseIds, ...toAdd])),
            studyAccessCodes: Array.from(
              new Set([...(m.studyAccessCodes || []), tx.studyAccessCode])
            ),
          };
        }
        if (affiliatePartner && m.id === affiliatePartner.id) {
          return {
            ...m,
            points: m.points + tx.affiliatePointsAwarded,
            pendingCommissionVND: m.pendingCommissionVND + tx.affiliateCommissionVND,
          };
        }
        return m;
      });

      return {
        ...prev,
        transactions: prev.transactions.map((t) =>
          t.id === txId ? { ...t, status: 'completed', buyerId: resolvedBuyerId } : t
        ),
        courses: prev.courses.map((c) =>
          c.id === tx.courseId || c.id === tx.bonusCourseId
            ? { ...c, studentsCount: c.studentsCount + 1 }
            : c
        ),
        members: provisionedMember ? [provisionedMember, ...updatedMembers] : updatedMembers,
        emailLogs: [...extraEmails, ...prev.emailLogs],
      };
    });

    dispatchNotification({
      userId: resolvedBuyerId,
      title: `Đã duyệt thanh toán & Cấp mã học ${tx.studyAccessCode}`,
      body: tempPasswordForEmail
        ? `Tài khoản & mật khẩu tạm đã được gửi tới ${tx.buyerEmail}.`
        : `Khóa học "${tx.courseTitle}" đã sẵn sàng trong Phòng học.`,
      category: 'payment',
      targetView: 'classroom',
    });

    if (affiliatePartner) {
      dispatchNotification({
        userId: affiliatePartner.id,
        title: `Đơn giới thiệu ${tx.orderCode} đã duyệt`,
        body: `Ghi nhận +${formatVND(tx.affiliateCommissionVND)} cho học viên ${tx.buyerName}.`,
        category: 'affiliate',
        targetView: 'affiliate',
      });
    }
  };

  const handleActivateStudyCode = (code: string) => {
    if (currentUser.role === 'guest') {
      return {
        ok: false,
        message:
          'Bạn đang xem ở vai trò Khách chưa có tài khoản. Vui lòng đăng nhập bằng Email & mật khẩu đã nhận trong hộp thư để kích hoạt mã học.',
      };
    }
    const matchedTx = state.transactions.find(
      (t) => t.studyAccessCode.toUpperCase() === code.trim().toUpperCase()
    );
    if (!matchedTx) {
      return {
        ok: false,
        message: `Không tìm thấy mã học "${code}". Hãy kiểm tra lại email xác nhận thanh toán của bạn.`,
      };
    }
    if (matchedTx.status === 'pending') {
      return {
        ok: false,
        message: `Đơn hàng ${matchedTx.orderCode} cho mã "${matchedTx.studyAccessCode}" đang chờ Quản trị viên đối soát thanh toán.`,
      };
    }

    const toUnlock = [matchedTx.courseId];
    if (matchedTx.bonusCourseId) toUnlock.push(matchedTx.bonusCourseId);

    setState((prev) => ({
      ...prev,
      members: prev.members.map((m) =>
        m.id === currentUser.id
          ? {
              ...m,
              enrolledCourseIds: Array.from(
                new Set([...m.enrolledCourseIds, ...toUnlock])
              ),
              studyAccessCodes: Array.from(
                new Set([...(m.studyAccessCodes || []), matchedTx.studyAccessCode])
              ),
            }
          : m
      ),
    }));

    return {
      ok: true,
      courseId: matchedTx.courseId,
      message: matchedTx.bonusCourseTitle
        ? `Kích hoạt thành công mã học ${matchedTx.studyAccessCode}: Đã mở "${matchedTx.courseTitle}" và khóa tặng kèm "${matchedTx.bonusCourseTitle}".`
        : `Kích hoạt thành công mã học ${matchedTx.studyAccessCode}: Đã mở khóa học "${matchedTx.courseTitle}".`,
    };
  };

  const handleToggleCareStatus = (txId: string) => {
    setState((prev) => ({
      ...prev,
      transactions: prev.transactions.map((t) =>
        t.id === txId
          ? {
              ...t,
              careStatus: t.careStatus === 'supported' ? 'pending' : 'supported',
            }
          : t
      ),
    }));
  };

  const handleIssueLateInvoice = (
    txId: string,
    taxCode: string,
    companyName: string,
    address: string
  ) => {
    const nowIso = new Date().toISOString();
    const invoiceNumber = String(130 + state.transactions.length).padStart(7, '0');
    setState((prev) => ({
      ...prev,
      transactions: prev.transactions.map((t) =>
        t.id === txId
          ? {
              ...t,
              eInvoice: {
                requested: true,
                taxCode,
                companyName,
                address,
                email: t.buyerEmail,
                invoiceSerial: prev.taxSettings.invoiceSerialPrefix,
                invoiceNumber,
                taxAuthorityCode: `M1-26-88412-${invoiceNumber}VN`,
                issuedAt: nowIso,
              },
            }
          : t
      ),
    }));
    dispatchNotification({
      userId: currentUser.id,
      title: `Đã phát hành Hóa đơn điện tử số ${invoiceNumber}`,
      body: `Hóa đơn GTGT đã được cấp mã Cơ quan Thuế cho ${companyName}.`,
      category: 'payment',
      targetView: 'transactions',
    });
  };

  const handleToggleLessonComplete = (courseId: string, lessonId: string) => {
    setState((prev) => {
      const existing = prev.progressMap[courseId] || {
        courseId,
        completedLessonIds: [],
        studyMinutesByDay: [15, 25, 20, 35, 30, 45, 50],
        notes: {},
        quizScores: {},
      };
      const exists = existing.completedLessonIds.includes(lessonId);
      const nextCompleted = exists
        ? existing.completedLessonIds.filter((id) => id !== lessonId)
        : [...existing.completedLessonIds, lessonId];
      return {
        ...prev,
        progressMap: {
          ...prev.progressMap,
          [courseId]: {
            ...existing,
            completedLessonIds: nextCompleted,
          },
        },
      };
    });
  };

  const handleSaveNote = (courseId: string, lessonId: string, note: string) => {
    setState((prev) => {
      const existing = prev.progressMap[courseId] || {
        courseId,
        completedLessonIds: [],
        studyMinutesByDay: [15, 25, 20, 35, 30, 45, 50],
        notes: {},
        quizScores: {},
      };
      return {
        ...prev,
        progressMap: {
          ...prev.progressMap,
          [courseId]: {
            ...existing,
            notes: { ...existing.notes, [lessonId]: note },
          },
        },
      };
    });
    setToast({
      title: 'Đã lưu ghi chú bài giảng',
      body: 'Ghi chú được đồng bộ an toàn vào hồ sơ học tập của bạn.',
    });
    setTimeout(() => setToast(null), 3500);
  };

  const handleRecordQuizPass = (courseId: string, lessonId: string) => {
    setState((prev) => {
      const existing = prev.progressMap[courseId] || {
        courseId,
        completedLessonIds: [],
        studyMinutesByDay: [15, 25, 20, 35, 30, 45, 50],
        notes: {},
        quizScores: {},
      };
      const completed = existing.completedLessonIds.includes(lessonId)
        ? existing.completedLessonIds
        : [...existing.completedLessonIds, lessonId];
      return {
        ...prev,
        progressMap: {
          ...prev.progressMap,
          [courseId]: {
            ...existing,
            completedLessonIds: completed,
            quizScores: { ...existing.quizScores, [lessonId]: true },
          },
        },
      };
    });
  };

  const handleLogSecurityEvent = useCallback(
    (lessonTitle: string, eventType: SecurityEventLog['eventType']) => {
      setSecurityLogs((prev) => [
        {
          id: `SEC-${Date.now()}`,
          userId: currentUser.id,
          lessonTitle,
          eventType,
          timestamp: new Date().toISOString(),
        },
        ...prev.slice(0, 24),
      ]);
    },
    [currentUser.id]
  );

  const handleRedeemPoints = (payload: {
    points: number;
    redeemType: 'cash' | 'voucher';
    method: string;
    destination: string;
  }) => {
    const grossAmountVND =
      payload.redeemType === 'voucher'
        ? Math.round(payload.points * 1000 * 1.15)
        : payload.points * 1000;
    const taxWithheldVND =
      payload.redeemType === 'cash' &&
      grossAmountVND >= state.taxSettings.withholdingThresholdVND
        ? Math.round(
            (grossAmountVND * state.taxSettings.affiliateWithholdingRate) / 100
          )
        : 0;
    const netAmountVND = grossAmountVND - taxWithheldVND;

    const newPayout: AffiliatePayout = {
      id: `PAY-${Date.now()}`,
      affiliateId: currentUser.id,
      affiliateName: currentUser.name,
      pointsRedeemed: payload.points,
      grossAmountVND,
      taxWithheldVND,
      netAmountVND,
      redeemType: payload.redeemType,
      method: payload.method,
      destination: payload.destination,
      status: 'completed',
      createdAt: new Date().toISOString(),
    };

    setState((prev) => ({
      ...prev,
      payouts: [newPayout, ...prev.payouts],
      members: prev.members.map((m) =>
        m.id === currentUser.id
          ? {
              ...m,
              points: Math.max(0, m.points - payload.points),
              totalWithdrawnVND: m.totalWithdrawnVND + netAmountVND,
            }
          : m
      ),
    }));

    dispatchNotification({
      userId: currentUser.id,
      title: 'Quy đổi điểm thưởng thành công',
      body: `Đã chuyển ${formatVND(netAmountVND)} qua ${payload.method}.`,
      category: 'affiliate',
      targetView: 'affiliate',
    });
  };

  const getExistingMemberAccounts = (m: Member): AffiliatePayoutAccount[] => {
    if (m.payoutAccounts && m.payoutAccounts.length > 0) return m.payoutAccounts;
    if (m.bankAccount) {
      return [
        {
          id: `ACC-${m.id}-LEGACY`,
          channel: 'bank',
          providerName: m.bankName || 'Ngân hàng nội địa',
          accountNumber: m.bankAccount,
          accountHolder: m.name.toUpperCase(),
          isDefault: true,
          createdAt: m.joinedAt,
        },
      ];
    }
    return [];
  };

  const syncLegacyBankFields = (accounts: AffiliatePayoutAccount[]) => {
    const primary =
      accounts.find((a) => a.isDefault && a.channel === 'bank') ||
      accounts.find((a) => a.channel === 'bank') ||
      accounts.find((a) => a.isDefault) ||
      accounts[0];
    return primary
      ? { bankAccount: primary.accountNumber, bankName: primary.providerName }
      : { bankAccount: undefined, bankName: undefined };
  };

  const handleAddPayoutAccount = (
    account: Omit<AffiliatePayoutAccount, 'id' | 'createdAt'>
  ) => {
    const newAccount: AffiliatePayoutAccount = {
      ...account,
      id: `ACC-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      members: prev.members.map((m) => {
        if (m.id !== currentUser.id) return m;
        const currentAccounts = getExistingMemberAccounts(m);
        const makeDefault = newAccount.isDefault || currentAccounts.length === 0;
        const nextAccounts = [
          { ...newAccount, isDefault: makeDefault },
          ...currentAccounts.map((a) => (makeDefault ? { ...a, isDefault: false } : a)),
        ];
        return {
          ...m,
          payoutAccounts: nextAccounts,
          ...syncLegacyBankFields(nextAccounts),
        };
      }),
    }));
    setToast({
      title: 'Đã thêm tài khoản nhận hoa hồng',
      body: `${account.providerName} · ${account.accountNumber}`,
    });
    setTimeout(() => setToast(null), 3500);
  };

  const handleUpdatePayoutAccount = (updated: AffiliatePayoutAccount) => {
    setState((prev) => ({
      ...prev,
      members: prev.members.map((m) => {
        if (m.id !== currentUser.id) return m;
        const currentAccounts = getExistingMemberAccounts(m);
        const nextAccounts = currentAccounts.map((a) => {
          if (a.id === updated.id) return updated;
          return updated.isDefault ? { ...a, isDefault: false } : a;
        });
        return {
          ...m,
          payoutAccounts: nextAccounts,
          ...syncLegacyBankFields(nextAccounts),
        };
      }),
    }));
    setToast({
      title: 'Đã cập nhật tài khoản nhận hoa hồng',
      body: `${updated.providerName} · ${updated.accountNumber}`,
    });
    setTimeout(() => setToast(null), 3500);
  };

  const handleSetDefaultPayoutAccount = (accountId: string) => {
    setState((prev) => ({
      ...prev,
      members: prev.members.map((m) => {
        if (m.id !== currentUser.id) return m;
        const currentAccounts = getExistingMemberAccounts(m);
        const nextAccounts = currentAccounts.map((a) => ({
          ...a,
          isDefault: a.id === accountId,
        }));
        return {
          ...m,
          payoutAccounts: nextAccounts,
          ...syncLegacyBankFields(nextAccounts),
        };
      }),
    }));
    setToast({
      title: 'Đã đổi tài khoản nhận hoa hồng mặc định',
      body: 'Các lệnh rút tiền tiếp theo sẽ ưu tiên chọn tài khoản này.',
    });
    setTimeout(() => setToast(null), 3500);
  };

  const handleDeletePayoutAccount = (accountId: string) => {
    setState((prev) => ({
      ...prev,
      members: prev.members.map((m) => {
        if (m.id !== currentUser.id) return m;
        const currentAccounts = getExistingMemberAccounts(m);
        const filtered = currentAccounts.filter((a) => a.id !== accountId);
        const hasDefault = filtered.some((a) => a.isDefault);
        const nextAccounts =
          !hasDefault && filtered.length > 0
            ? filtered.map((a, idx) => ({ ...a, isDefault: idx === 0 }))
            : filtered;
        return {
          ...m,
          payoutAccounts: nextAccounts,
          ...syncLegacyBankFields(nextAccounts),
        };
      }),
    }));
    setToast({
      title: 'Đã xóa tài khoản nhận hoa hồng',
      body: 'Danh sách tài khoản nhận tiền của bạn đã được cập nhật.',
    });
    setTimeout(() => setToast(null), 3500);
  };

  const handleCreateCourse = (course: Course) => {
    setState((prev) => ({
      ...prev,
      courses: [course, ...prev.courses],
    }));
  };

  const handleSaveCourse = (course: Course, isNew: boolean) => {
    setState((prev) => ({
      ...prev,
      courses: isNew
        ? [course, ...prev.courses]
        : prev.courses.map((c) => (c.id === course.id ? course : c)),
    }));
    setToast({
      title: isNew ? 'Đã thêm khóa học mới' : 'Đã cập nhật khóa học',
      body: `"${course.title}" đã được lưu tức thì vào hệ thống.`,
    });
    setTimeout(() => setToast(null), 4000);
  };

  const handleDeleteCourse = (courseId: string) => {
    const target = state.courses.find((c) => c.id === courseId);
    const remaining = state.courses.filter((c) => c.id !== courseId);
    setState((prev) => ({
      ...prev,
      courses: prev.courses.filter((c) => c.id !== courseId),
    }));
    if (selectedCourseId === courseId) {
      setSelectedCourseId(remaining[0]?.id || '');
      setSelectedLessonId(undefined);
    }
    setToast({
      title: 'Đã xóa khóa học',
      body: target
        ? `Khóa học "${target.title}" đã được gỡ khỏi danh mục.`
        : 'Đã xóa khóa học khỏi danh mục.',
    });
    setTimeout(() => setToast(null), 4000);
  };

  const handleSaveArticle = (article: Article, isNew: boolean) => {
    setState((prev) => ({
      ...prev,
      articles: isNew
        ? [article, ...prev.articles]
        : prev.articles.map((a) => (a.id === article.id ? article : a)),
    }));
    setToast({
      title: isNew ? 'Đã xuất bản bài đăng mới' : 'Đã cập nhật bài đăng',
      body: `"${article.title}" đã được lưu tức thì và hiển thị trên trang chủ.`,
    });
    setTimeout(() => setToast(null), 4000);
  };

  const handleDeleteArticle = (articleId: string) => {
    const target = state.articles.find((a) => a.id === articleId);
    setState((prev) => ({
      ...prev,
      articles: prev.articles.filter((a) => a.id !== articleId),
    }));
    setToast({
      title: 'Đã xóa bài đăng',
      body: target
        ? `Bài đăng "${target.title}" đã được xóa.`
        : 'Đã xóa bài đăng khỏi hệ thống.',
    });
    setTimeout(() => setToast(null), 4000);
  };

  const handleResetContentToDefault = () => {
    setState((prev) => ({
      ...prev,
      courses: INITIAL_COURSES,
      articles: INITIAL_ARTICLES,
    }));
    setSelectedCourseId(INITIAL_COURSES[0]?.id || 'CRS-01');
    setSelectedLessonId(undefined);
    setToast({
      title: 'Đã khôi phục nội dung mặc định H2T',
      body: 'Toàn bộ danh sách khóa học và bài đăng mẫu đã được phục hồi.',
    });
    setTimeout(() => setToast(null), 4000);
  };

  const handleAddLesson = (
    courseId: string,
    title: string,
    chapter: string,
    durationSec: number
  ) => {
    setState((prev) => ({
      ...prev,
      courses: prev.courses.map((c) => {
        if (c.id !== courseId) return c;
        return {
          ...c,
          lessons: [
            ...c.lessons,
            {
              id: `L-${Date.now()}`,
              chapter,
              title,
              durationSec,
              previewFree: false,
              drmKeyId: `KEY-${Date.now().toString().slice(-5)}`,
              transcript:
                'Bài giảng mới được mã hóa luồng phát AES-256-GCM và bảo vệ chống tải về.',
              slides: [
                {
                  heading: title,
                  diagramLabel: `${chapter} · Bảo mật bản quyền`,
                  bullets: [
                    'Nội dung chuyên sâu được giảng viên bổ sung trực tiếp.',
                    'Mọi khung hình đều mang dấu vết định danh học viên.',
                  ],
                },
              ],
              checkpointQuestion: {
                question: `Bạn đã nắm rõ nội dung trọng tâm của "${title}" chưa?`,
                options: [
                  'Đã nắm vững và sẵn sàng áp dụng thực tế',
                  'Cần xem lại bài giảng',
                  'Chưa hoàn thành',
                ],
                correctIndex: 0,
              },
            },
          ],
        };
      }),
    }));
  };

  const handleSendProgressEmailBatch = () => {
    const nowIso = new Date().toISOString();
    const students = state.members.filter((m) => m.role === 'student');
    const newEmails: EmailDispatchLog[] = students.map((st, idx) => ({
      id: `EML-${Date.now() + idx}`,
      toEmail: st.email,
      toName: st.name,
      subject: '[H2T Academy] Nhắc nhở tiến độ học tập tuần này',
      templateType: 'progress_nudge',
      htmlBody: `Xin chào ${st.name},\n\nBạn đang sở hữu ${st.enrolledCourseIds.length} khóa học trên hệ thống đào tạo H2T. Hãy dành 20 phút hôm nay để hoàn thành bài giảng tiếp theo và nhận chứng chỉ nhé!\n\nTrân trọng,\nThương hiệu Đào tạo H2T`,
      sentAt: nowIso,
    }));

    setState((prev) => ({
      ...prev,
      emailLogs: [...newEmails, ...prev.emailLogs],
    }));

    dispatchNotification({
      userId: currentUser.id,
      title: `Đã gửi ${newEmails.length} email nhắc tiến độ học tập`,
      body: 'Học viên đã nhận được thông báo cá nhân hóa qua email.',
      category: 'learning',
    });
  };

  const handleRequestBrowserPush = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setToast({
        title: 'Trình duyệt không hỗ trợ Web Push',
        body: 'Thông báo vẫn hoạt động đầy đủ ngay trong ứng dụng.',
      });
      setTimeout(() => setToast(null), 4000);
      return;
    }
    const perm = await Notification.requestPermission();
    setNotifPrefs((p) => ({ ...p, browserPushEnabled: perm === 'granted' }));
    if (perm === 'granted') {
      new Notification('H2T Academy', {
        body: 'Thông báo đẩy cá nhân hóa đã được kích hoạt.',
      });
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors duration-150">
      <Header
        activeView={activeView}
        onSelectView={setActiveView}
        currentUser={currentUser}
        unreadNotifications={unreadNotifications}
        onOpenAccountDrawer={() => setAccountDrawerOpen(true)}
        onOpenLoginModal={() => handleOpenLoginModal()}
      />

      <WorkspaceRoleBar
        currentUser={currentUser}
        activeView={activeView}
        onSelectView={setActiveView}
        onOpenLoginModal={() => handleOpenLoginModal()}
        onLogoutToGuest={handleLogoutToGuest}
        activeRefCode={activeRefCode}
        onClearRefCode={() => setActiveRefCode(null)}
        theme={theme}
        onToggleTheme={handleToggleTheme}
      />

      <main className="flex-1">
        <Suspense
          fallback={
            <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-16 text-center text-xs text-slate-500 dark:text-slate-400">
              Đang tải nội dung...
            </div>
          }
        >
        {activeView === 'catalog' && (
          <CatalogView
            courses={state.courses}
            articles={state.articles}
            currentUser={currentUser}
            taxSettings={state.taxSettings}
            activeRefCode={activeRefCode}
            onBuyCourse={(course) => setCheckoutCourse(course)}
            onOpenClassroom={handleOpenClassroom}
            onNavigateView={setActiveView}
            onSaveCourse={handleSaveCourse}
            onDeleteCourse={handleDeleteCourse}
            onSaveArticle={handleSaveArticle}
            onDeleteArticle={handleDeleteArticle}
          />
        )}

        {activeView === 'classroom' && (
          <DRMVideoPlayer
            courses={state.courses}
            currentUser={currentUser}
            selectedCourseId={selectedCourseId}
            selectedLessonId={selectedLessonId}
            progressMap={state.progressMap}
            securityLogs={securityLogs}
            onSelectCourse={(id) => {
              setSelectedCourseId(id);
              setSelectedLessonId(undefined);
            }}
            onToggleLessonComplete={handleToggleLessonComplete}
            onSaveNote={handleSaveNote}
            onRecordQuizPass={handleRecordQuizPass}
            onLogSecurityEvent={handleLogSecurityEvent}
            onBuyCourse={(course) => setCheckoutCourse(course)}
            onActivateStudyCode={handleActivateStudyCode}
            onOpenLogin={() => handleOpenLoginModal()}
          />
        )}

        {currentUser.role === 'guest' &&
          ['affiliate', 'instructor', 'transactions', 'admin'].includes(activeView) && (
            <div className="max-w-xl mx-auto px-4 py-16 text-center">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 space-y-4">
                <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-400 flex items-center justify-center mx-auto">
                  <Lock className="w-6 h-6" aria-hidden="true" />
                </div>
                <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  Khu vực dành cho thành viên đã đăng nhập
                </h1>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Bạn đang xem hệ thống với vai trò <strong>Khách chưa có tài khoản</strong>. Hãy đăng nhập bằng Email và mật khẩu, hoặc đăng ký khóa học để nhận tài khoản qua Email sau khi chuyển khoản.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => handleOpenLoginModal()}
                    className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[42px] bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-sm font-semibold rounded-lg cursor-pointer"
                  >
                    <LogIn className="w-4 h-4" aria-hidden="true" />
                    <span>Đăng nhập ngay</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveView('catalog')}
                    className="px-5 py-2.5 min-h-[42px] bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-sm font-semibold rounded-lg cursor-pointer"
                  >
                    Xem khóa học
                  </button>
                </div>
              </div>
            </div>
          )}

        {currentUser.role !== 'guest' &&
          ((activeView === 'affiliate' &&
            currentUser.role !== 'affiliate' &&
            currentUser.role !== 'admin') ||
            (activeView === 'instructor' &&
              currentUser.role !== 'instructor' &&
              currentUser.role !== 'admin') ||
            (activeView === 'admin' && currentUser.role !== 'admin')) && (
            <div className="max-w-xl mx-auto px-4 py-16 text-center">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 space-y-4">
                <div className="w-12 h-12 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 flex items-center justify-center mx-auto">
                  <Lock className="w-6 h-6" aria-hidden="true" />
                </div>
                <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  Không đủ quyền truy cập khu vực này
                </h1>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Tài khoản của bạn không được phân bổ quyền truy cập trang này. Vui lòng liên hệ Quản trị viên nếu bạn cần được cấp quyền phù hợp.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveView('catalog')}
                    className="px-5 py-2.5 min-h-[42px] bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-sm font-semibold rounded-lg cursor-pointer"
                  >
                    Quay lại Trang Khóa học
                  </button>
                </div>
              </div>
            </div>
          )}

        {(currentUser.role === 'affiliate' || currentUser.role === 'admin') &&
          activeView === 'affiliate' && (
          <AffiliateDashboard
            currentUser={currentUser}
            courses={state.courses}
            transactions={state.transactions}
            payouts={state.payouts}
            taxSettings={state.taxSettings}
            paymentSettings={state.paymentSettings}
            onSimulateRefVisit={(code) => {
              setActiveRefCode(code);
              setActiveView('catalog');
              setToast({
                title: `Đã kích hoạt liên kết giới thiệu ${code}`,
                body: 'Chọn bất kỳ khóa học nào để kiểm tra tính hoa hồng & giảm giá 5%.',
              });
              setTimeout(() => setToast(null), 4500);
            }}
            onToggleCareStatus={handleToggleCareStatus}
            onRedeemPoints={handleRedeemPoints}
            onAddPayoutAccount={handleAddPayoutAccount}
            onUpdatePayoutAccount={handleUpdatePayoutAccount}
            onSetDefaultPayoutAccount={handleSetDefaultPayoutAccount}
            onDeletePayoutAccount={handleDeletePayoutAccount}
          />
        )}

        {(currentUser.role === 'instructor' || currentUser.role === 'admin') &&
          activeView === 'instructor' && (
          <InstructorDashboard
            currentUser={currentUser}
            courses={state.courses}
            transactions={state.transactions}
            onCreateCourse={handleCreateCourse}
            onAddLesson={handleAddLesson}
            onOpenClassroom={(id) => handleOpenClassroom(id)}
          />
        )}

        {currentUser.role !== 'guest' && activeView === 'transactions' && (
          <TransactionsView
            currentUser={currentUser}
            transactions={state.transactions}
            onViewEInvoice={(tx) => setEInvoiceTx(tx)}
            onIssueLateInvoice={handleIssueLateInvoice}
          />
        )}

        {currentUser.role === 'admin' && activeView === 'admin' && (
          <AdminDashboard
            members={state.members}
            courses={state.courses}
            articles={state.articles}
            transactions={state.transactions}
            taxSettings={state.taxSettings}
            paymentSettings={state.paymentSettings}
            emailLogs={state.emailLogs}
            currentAdminId={currentUser.id}
            onUpdateTaxSettings={(next) =>
              setState((prev) => ({ ...prev, taxSettings: next }))
            }
            onUpdatePaymentSettings={(next) =>
              setState((prev) => ({ ...prev, paymentSettings: next }))
            }
            onApproveTransaction={handleApproveTransaction}
            onToggleMemberStatus={(memberId) => {
              if (memberId === currentUser.id) return;
              setState((prev) => ({
                ...prev,
                members: prev.members.map((m) =>
                  m.id === memberId
                    ? {
                        ...m,
                        status: m.status === 'active' ? 'suspended' : 'active',
                      }
                    : m
                ),
              }));
            }}
            onChangeMemberRole={handleChangeMemberRole}
            onResetMemberPassword={handleResetMemberPassword}
            onAddMember={async (payload) => {
              const code =
                payload.name
                  .normalize('NFD')
                  .replace(/[\u0300-\u036f]/g, '')
                  .replace(/[^a-zA-Z0-9]/g, '')
                  .toUpperCase()
                  .slice(0, 6) + '26';
              const tempPassword = generateTemporaryPassword();
              const salt = generateSalt();
              const hash = await hashPassword(tempPassword, salt);
              const nowIso = new Date().toISOString();
              const newMember: Member = {
                id: `MEM-${Date.now().toString().slice(-4)}`,
                name: payload.name,
                email: payload.email,
                phone: payload.phone,
                role: payload.role,
                status: 'active',
                joinedAt: nowIso,
                affiliateCode: code,
                points: 0,
                pendingCommissionVND: 0,
                totalWithdrawnVND: 0,
                totalSpentVND: 0,
                enrolledCourseIds: [],
                passwordHash: hash,
                passwordSalt: salt,
                mustChangePassword: true,
              };
              const welcomeEmail: EmailDispatchLog = {
                id: `EML-${Date.now()}`,
                toEmail: payload.email,
                toName: payload.name,
                subject: `[H2T Academy] Tài khoản & Mật khẩu đăng nhập mới (${payload.email})`,
                templateType: 'account_credentials',
                htmlBody: `Xin chào ${payload.name},\n\nQuản trị viên H2T đã tạo tài khoản thành viên cho bạn:\n\n- Email đăng nhập: ${payload.email}\n- Mật khẩu tạm thời: ${tempPassword}\n\nVui lòng đăng nhập và đổi sang mật khẩu riêng của bạn ngay sau lần đăng nhập đầu tiên.\n\nTrân trọng,\nThương hiệu Đào tạo H2T`,
                sentAt: nowIso,
              };
              setState((prev) => ({
                ...prev,
                members: [newMember, ...prev.members],
                emailLogs: [welcomeEmail, ...prev.emailLogs],
              }));
              setToast({
                title: `Đã tạo tài khoản ${payload.name}`,
                body: `Mật khẩu tạm đã được gửi tới Email ${payload.email}.`,
              });
              setTimeout(() => setToast(null), 4000);
            }}
            onSendProgressEmailBatch={handleSendProgressEmailBatch}
            onSaveCourse={handleSaveCourse}
            onDeleteCourse={handleDeleteCourse}
            onSaveArticle={handleSaveArticle}
            onDeleteArticle={handleDeleteArticle}
            onResetContentToDefault={handleResetContentToDefault}
            onOpenClassroom={(id) => handleOpenClassroom(id)}
          />
        )}
        </Suspense>
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 py-8 mb-14 md:mb-0 no-print transition-colors duration-150">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-2.5">
            <H2TLogo size="xs" />
            <span className="font-display font-bold text-slate-900 dark:text-white">H2T</span>
            <span aria-hidden="true">·</span>
            <span>Bản quyền bởi H2T academy .</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => setActiveView('catalog')}
              className="hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
            >
              Khóa học
            </button>
            <button
              type="button"
              onClick={() => setActiveView('classroom')}
              className="hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
            >
              Phòng học
            </button>
            <button
              type="button"
              onClick={() => setActiveView('affiliate')}
              className="hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
            >
              Chính sách Affiliate
            </button>
            <button
              type="button"
              onClick={() => setActiveView('transactions')}
              className="hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
            >
              Tra cứu Hóa đơn điện tử
            </button>
          </div>
        </div>
      </footer>

      {/* Checkout Modal */}
      {checkoutCourse && (
        <Suspense fallback={null}>
          <CheckoutModal
            course={checkoutCourse}
            allCourses={state.courses}
            members={state.members}
            currentUser={currentUser}
            taxSettings={state.taxSettings}
            paymentSettings={state.paymentSettings}
            initialAffiliateCode={activeRefCode}
            onClose={() => setCheckoutCourse(null)}
            onCompletePayment={handleCompletePayment}
            onOpenClassroom={(courseId) => handleOpenClassroom(courseId)}
            onViewEInvoice={(tx) => setEInvoiceTx(tx)}
            onOpenLoginWithEmail={(email) => handleOpenLoginModal(email)}
          />
        </Suspense>
      )}

      {/* E-Invoice Modal */}
      {eInvoiceTx && (
        <Suspense fallback={null}>
          <EInvoiceModal
            transaction={eInvoiceTx}
            onClose={() => setEInvoiceTx(null)}
          />
        </Suspense>
      )}

      {/* Account & Push Notification Slide-Over Drawer */}
      <AccountAndNotificationDrawer
        open={accountDrawerOpen}
        onClose={() => setAccountDrawerOpen(false)}
        currentUser={currentUser}
        notifications={state.notifications}
        prefs={notifPrefs}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onOpenChangePassword={() => setChangePasswordModalOpen(true)}
        onLogoutToGuest={handleLogoutToGuest}
        onMarkAllRead={() =>
          setState((prev) => ({
            ...prev,
            notifications: prev.notifications.map((n) => ({ ...n, read: true })),
          }))
        }
        onClickNotification={(n) => {
          setState((prev) => ({
            ...prev,
            notifications: prev.notifications.map((item) =>
              item.id === n.id ? { ...item, read: true } : item
            ),
          }));
          if (n.targetView) setActiveView(n.targetView);
        }}
        onUpdatePrefs={setNotifPrefs}
        onRequestBrowserPush={handleRequestBrowserPush}
        onSendTestPush={() =>
          dispatchNotification({
            userId: currentUser.id,
            title: 'Gợi ý học tập cá nhân hóa',
            body: `Chào ${currentUser.name}, bạn có 1 bài giảng mới sẵn sàng trong Phòng học (${formatNumberVN(
              currentUser.points
            )} điểm thưởng hiện có).`,
            category: 'learning',
            targetView: 'classroom',
          })
        }
      />

      {/* Login Modal */}
      <LoginModal
        open={loginModalOpen}
        initialEmail={loginInitialEmail}
        onClose={() => setLoginModalOpen(false)}
        onLoginWithCredentials={handleLoginWithCredentials}
        onGoToCatalog={() => setActiveView('catalog')}
      />

      {/* Change Password Modal (Mandatory on first temp-password login, or user-initiated) */}
      <ChangePasswordModal
        open={
          changePasswordModalOpen ||
          (currentUser.role !== 'guest' && Boolean(currentUser.mustChangePassword))
        }
        currentUser={currentUser}
        forced={currentUser.role !== 'guest' && Boolean(currentUser.mustChangePassword)}
        onClose={() => setChangePasswordModalOpen(false)}
        onSubmitPasswordChange={handleSubmitPasswordChange}
        onLogoutToGuest={handleLogoutToGuest}
      />

      {/* Live Push Notification Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-6 right-4 z-50 max-w-sm bg-slate-900 dark:bg-slate-800 text-white border border-slate-700 dark:border-slate-600 rounded-xl px-4 py-3 shadow-lg no-print"
        >
          <p className="text-xs font-semibold text-blue-300">{toast.title}</p>
          <p className="text-xs text-slate-200 mt-0.5 leading-relaxed">{toast.body}</p>
        </div>
      )}
    </div>
  );
}
