import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Image as ImageIcon,
  Layers,
  Plus,
  ShieldCheck,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import { Course, Lesson } from '../types';
import { formatVND } from '../utils/format';
import {
  deleteLessonVideo,
  isSafeVideoUrl,
  saveLessonVideo,
} from '../utils/mediaStorage';
import { H2TLogo } from './H2TLogo';

const PRESET_COURSE_IMAGES = [
  {
    label: 'Ảnh H2T Online (Mặc định)',
    url: './src/assets/images/course_uiux_system_1796003170971.jpg',
  },
  {
    label: 'Ảnh H2T Cầm tay chỉ việc',
    url: './src/assets/images/course_fullstack_arch_1796003169855.jpg',
  },
  {
    label: 'Ảnh H2T Nâng cao & Kèm cặp',
    url: './src/assets/images/course_ai_automation_1796003170375.jpg',
  },
  {
    label: 'Ảnh H2T Tăng trưởng Digital',
    url: './src/assets/images/course_digital_growth_1796003170791.jpg',
  },
  {
    label: 'Infographic Tổng quan Facebook Ads',
    url: './src/assets/images/h2t_ads_overview_1796010911598.jpg',
  },
  {
    label: 'Infographic Lợi ích Facebook Ads',
    url: './src/assets/images/h2t_ads_benefits_1796010928561.jpg',
  },
  {
    label: 'Infographic Đấu giá Quảng cáo',
    url: './src/assets/images/h2t_ads_auction_1796010934312.jpg',
  },
  {
    label: 'Infographic Kinh nghiệm Thực chiến',
    url: './src/assets/images/h2t_ads_experience_1796010934480.jpg',
  },
  {
    label: 'Sơ đồ Vector H2T (Không dùng ảnh)',
    url: '',
  },
];

interface CourseEditorModalProps {
  course: Course | null; // null = create new course
  defaultInstructorId?: string;
  defaultInstructorName?: string;
  onClose: () => void;
  onSave: (course: Course, isNew: boolean) => void;
  onDelete?: (courseId: string) => void;
}

function createEmptyLesson(index: number): Lesson {
  const stamp = Date.now();
  return {
    id: `L-${stamp}-${index}`,
    chapter: 'Phần 1: Nội dung trọng tâm',
    title: `Bài ${index}: Nội dung bài giảng mới`,
    durationSec: 420,
    previewFree: index === 1,
    drmKeyId: `KEY-H2T-${String(stamp).slice(-4)}`,
    transcript:
      'Nội dung bài giảng thực chiến H2T được bảo vệ mã hóa AES-256-GCM và đóng dấu định danh học viên.',
    slides: [
      {
        heading: 'Trọng tâm bài giảng',
        diagramLabel: 'Phân tích → Triển khai → Tối ưu chỉ số',
        bullets: [
          'Nắm vững thao tác kỹ thuật chuẩn trên Trình quản lý Quảng cáo Meta.',
          'Áp dụng ngay vào tài khoản thực tế để theo dõi hiệu quả.',
        ],
      },
    ],
    checkpointQuestion: {
      question: 'Mục tiêu cốt lõi cần hoàn thành sau bài học này là gì?',
      options: [
        'Thực hành đúng quy trình và kiểm tra chỉ số thực tế',
        'Bỏ qua bước kiểm tra tài khoản',
        'Tăng ngân sách đột ngột khi chưa kiểm thử',
      ],
      correctIndex: 0,
    },
  };
}

function slugifyVN(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || `khoa-hoc-${Date.now()}`;
}

export const CourseEditorModal: React.FC<CourseEditorModalProps> = ({
  course,
  defaultInstructorId = 'MEM-102',
  defaultInstructorName = 'Trần Quốc Bảo',
  onClose,
  onSave,
  onDelete,
}) => {
  const isNew = course === null;

  const [activeTab, setActiveTab] = useState<'info' | 'curriculum'>('info');
  const [title, setTitle] = useState(course?.title ?? '');
  const [subtitle, setSubtitle] = useState(course?.subtitle ?? '');
  const [category, setCategory] = useState<Course['category']>(
    course?.category ?? 'Gói Học Chính Thức'
  );
  const [level, setLevel] = useState<Course['level']>(course?.level ?? 'Online');
  const [instructorName, setInstructorName] = useState(
    course?.instructorName ?? defaultInstructorName
  );
  const [totalHours, setTotalHours] = useState(course?.totalHours ?? 12);
  const [priceVND, setPriceVND] = useState(course?.priceVND ?? 1490000);
  const [originalPriceVND, setOriginalPriceVND] = useState(
    course?.originalPriceVND ?? 2490000
  );
  const [commissionPct, setCommissionPct] = useState(
    Math.round((course?.commissionRate ?? 0.25) * 100)
  );
  const [imageUrl, setImageUrl] = useState(course?.imageUrl ?? '');
  const [coverVariant, setCoverVariant] = useState<'architecture' | 'finance'>(
    course?.coverVariant ?? 'architecture'
  );
  const [maxDevices, setMaxDevices] = useState(course?.drmPolicy.maxDevices ?? 2);
  const [antiScreenCapture, setAntiScreenCapture] = useState(
    course?.drmPolicy.antiScreenCapture ?? true
  );
  const [watermarkEnabled, setWatermarkEnabled] = useState(
    course?.drmPolicy.watermarkEnabled ?? true
  );

  const [outcomes, setOutcomes] = useState<string[]>(
    course?.outcomes.length
      ? course.outcomes
      : [
          'Làm chủ quy trình thiết lập và tối ưu chiến dịch Facebook Ads thực chiến.',
          'Được cập nhật kiến thức mới và ôn tập trọn đời trên hệ thống.',
        ]
  );

  const [lessons, setLessons] = useState<Lesson[]>(
    course?.lessons.length ? course.lessons : [createEmptyLesson(1)]
  );
  const [expandedLessonId, setExpandedLessonId] = useState<string | null>(
    course?.lessons[0]?.id ?? null
  );

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [uploadingVideoLessonId, setUploadingVideoLessonId] = useState<string | null>(null);
  const [videoUploadErrors, setVideoUploadErrors] = useState<Record<string, string>>({});

  const matchedPresetValue = useMemo(() => {
    const found = PRESET_COURSE_IMAGES.find((p) => p.url === imageUrl);
    return found ? found.url : '__custom__';
  }, [imageUrl]);

  const handleUpdateLesson = (lessonId: string, updater: (prev: Lesson) => Lesson) => {
    setLessons((prev) => prev.map((l) => (l.id === lessonId ? updater(l) : l)));
  };

  const handleMoveLesson = (idx: number, direction: -1 | 1) => {
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= lessons.length) return;
    setLessons((prev) => {
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(targetIdx, 0, item);
      return next;
    });
  };

  const handleAddLesson = () => {
    const nextLesson = createEmptyLesson(lessons.length + 1);
    setLessons((prev) => [...prev, nextLesson]);
    setExpandedLessonId(nextLesson.id);
    setActiveTab('curriculum');
  };

  const handleRemoveLesson = (lessonId: string) => {
    if (lessons.length <= 1) {
      setErrorMsg('Khóa học cần có tối thiểu 1 bài giảng trong giáo trình.');
      return;
    }
    setLessons((prev) => prev.filter((l) => l.id !== lessonId));
    if (expandedLessonId === lessonId) {
      setExpandedLessonId(null);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!title.trim()) {
      setActiveTab('info');
      setErrorMsg('Vui lòng nhập tên khóa học.');
      return;
    }
    if (!subtitle.trim()) {
      setActiveTab('info');
      setErrorMsg('Vui lòng nhập mô tả ngắn của khóa học.');
      return;
    }
    if (priceVND < 0 || originalPriceVND < 0) {
      setActiveTab('info');
      setErrorMsg('Học phí và giá niêm yết không được nhỏ hơn 0.');
      return;
    }
    if (commissionPct < 0 || commissionPct > 70) {
      setActiveTab('info');
      setErrorMsg('Tỷ lệ hoa hồng Affiliate hợp lệ từ 0% đến 70%.');
      return;
    }

    const cleanedOutcomes = outcomes.map((o) => o.trim()).filter(Boolean);
    if (cleanedOutcomes.length === 0) {
      setActiveTab('curriculum');
      setErrorMsg('Vui lòng nhập ít nhất 1 kết quả đạt được cho khóa học.');
      return;
    }

    const invalidLesson = lessons.find(
      (l) => !l.title.trim() || !l.chapter.trim() || l.durationSec < 10
    );
    if (invalidLesson) {
      setActiveTab('curriculum');
      setExpandedLessonId(invalidLesson.id);
      setErrorMsg(
        'Mỗi bài giảng cần có tên chương, tiêu đề và thời lượng tối thiểu 10 giây.'
      );
      return;
    }

    const invalidVideoLesson = lessons.find(
      (l) => l.videoUrl?.trim() && !isSafeVideoUrl(l.videoUrl)
    );
    if (invalidVideoLesson) {
      setActiveTab('curriculum');
      setExpandedLessonId(invalidVideoLesson.id);
      setErrorMsg(
        'Đường dẫn video bài giảng phải là tệp đã tải lên hoặc liên kết https:// hợp lệ.'
      );
      return;
    }

    const builtCourse: Course = {
      id: course?.id ?? `CRS-${Date.now().toString().slice(-4)}`,
      slug: course?.slug ?? slugifyVN(title.trim()),
      title: title.trim(),
      subtitle: subtitle.trim(),
      category,
      instructorId: course?.instructorId ?? defaultInstructorId,
      instructorName: instructorName.trim() || defaultInstructorName,
      priceVND: Math.round(Number(priceVND)),
      originalPriceVND: Math.round(Number(originalPriceVND)),
      commissionRate: Number(commissionPct) / 100,
      level,
      rating: course?.rating ?? 5.0,
      studentsCount: course?.studentsCount ?? 0,
      totalHours: Math.max(1, Math.round(Number(totalHours))),
      imageUrl: imageUrl.trim() ? imageUrl.trim() : undefined,
      coverVariant,
      drmPolicy: {
        encryption: 'AES-256-GCM + Widevine L1 / FairPlay',
        watermarkEnabled,
        antiScreenCapture,
        blockContextMenu: true,
        maxDevices: Math.min(5, Math.max(1, Math.round(Number(maxDevices)))),
      },
      outcomes: cleanedOutcomes,
      lessons: lessons.map((l) => ({
        ...l,
        chapter: l.chapter.trim(),
        title: l.title.trim(),
        transcript: l.transcript.trim(),
        videoUrl: l.videoUrl?.trim() ? l.videoUrl.trim() : undefined,
        videoFileName: l.videoFileName?.trim() ? l.videoFileName.trim() : undefined,
        durationSec: Math.max(10, Math.round(Number(l.durationSec))),
      })),
    };

    onSave(builtCourse, isNew);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 dark:bg-black/80 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="course-editor-title"
    >
      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden"
      >
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <H2TLogo size="xs" />
              <span>
                {isNew ? 'Quản trị viên · Thêm khóa học mới' : `Quản trị viên · Chỉnh sửa ${course.id}`}
              </span>
            </div>
            <h2
              id="course-editor-title"
              className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white truncate mt-0.5"
            >
              {isNew ? 'Tạo khóa học mới trên hệ thống H2T' : title || course.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng trình chỉnh sửa khóa học"
            className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sub-tabs */}
        <div className="px-6 py-2.5 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0 overflow-x-auto">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('info')}
              className={`px-3.5 py-2 min-h-[38px] text-xs font-semibold rounded-lg whitespace-nowrap cursor-pointer transition-colors ${
                activeTab === 'info'
                  ? 'bg-blue-700 dark:bg-blue-600 text-white'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              1. Thông tin, Giá &amp; Hình ảnh
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('curriculum')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] text-xs font-semibold rounded-lg whitespace-nowrap cursor-pointer transition-colors ${
                activeTab === 'curriculum'
                  ? 'bg-blue-700 dark:bg-blue-600 text-white'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Layers className="w-3.5 h-3.5" aria-hidden="true" />
              <span>2. Kết quả &amp; Giáo trình ({lessons.length} bài)</span>
            </button>
          </div>
          <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums shrink-0 hidden sm:inline">
            {formatVND(priceVND)} · Hoa hồng {commissionPct}%
          </span>
        </div>

        {/* Scrollable Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-6">
          {errorMsg && (
            <div
              role="alert"
              className="px-4 py-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-xs font-medium text-red-800 dark:text-red-200"
            >
              {errorMsg}
            </div>
          )}

          {activeTab === 'info' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Tên khóa học *
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Ví dụ: Khóa CƠ BẢN: Cầm tay Chỉ việc & Bảo hành Học lại Offline"
                    className="w-full px-3.5 py-2.5 min-h-[42px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Mô tả ngắn hiển thị ngoài thẻ &amp; trang chi tiết *
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={subtitle}
                    onChange={(e) => setSubtitle(e.target.value)}
                    placeholder="Mô tả trọng tâm giá trị khóa học mang lại cho học viên..."
                    className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Danh mục
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as Course['category'])}
                    className="w-full px-3 py-2.5 min-h-[42px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100"
                  >
                    <option value="Gói Học Chính Thức">Gói Học Chính Thức</option>
                    <option value="Creative & Content Ads">Creative &amp; Content Ads</option>
                    <option value="Kỹ thuật Pixel & CAPI">Kỹ thuật Pixel &amp; CAPI</option>
                    <option value="Tối ưu & Scale Ngân sách">Tối ưu &amp; Scale Ngân sách</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Cấp độ / Hình thức học
                  </label>
                  <select
                    value={level}
                    onChange={(e) => setLevel(e.target.value as Course['level'])}
                    className="w-full px-3 py-2.5 min-h-[42px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100"
                  >
                    <option value="Online">Online</option>
                    <option value="Cơ bản">Cơ bản</option>
                    <option value="Trung cấp">Trung cấp</option>
                    <option value="Chuyên sâu">Chuyên sâu</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Giảng viên phụ trách
                  </label>
                  <input
                    type="text"
                    value={instructorName}
                    onChange={(e) => setInstructorName(e.target.value)}
                    className="w-full px-3 py-2.5 min-h-[42px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Tổng thời lượng (giờ)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={totalHours}
                    onChange={(e) => setTotalHours(Number(e.target.value))}
                    className="w-full px-3 py-2.5 min-h-[42px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              {/* Pricing & Affiliate */}
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Học phí bán thực tế (VNĐ)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={10000}
                    value={priceVND}
                    onChange={(e) => setPriceVND(Number(e.target.value))}
                    className="w-full px-3 py-2.5 min-h-[42px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Giá gốc gạch ngang (VNĐ)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={10000}
                    value={originalPriceVND}
                    onChange={(e) => setOriginalPriceVND(Number(e.target.value))}
                    className="w-full px-3 py-2.5 min-h-[42px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Hoa hồng Affiliate (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={70}
                    value={commissionPct}
                    onChange={(e) => setCommissionPct(Number(e.target.value))}
                    className="w-full px-3 py-2.5 min-h-[42px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              {/* Cover image & DRM */}
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
                <div className="md:col-span-7 space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Chọn ảnh bìa từ thư viện H2T
                    </label>
                    <select
                      value={matchedPresetValue}
                      onChange={(e) => {
                        if (e.target.value !== '__custom__') {
                          setImageUrl(e.target.value);
                        }
                      }}
                      className="w-full px-3 py-2.5 min-h-[42px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100"
                    >
                      {PRESET_COURSE_IMAGES.map((img) => (
                        <option key={img.label} value={img.url}>
                          {img.label}
                        </option>
                      ))}
                      {matchedPresetValue === '__custom__' && (
                        <option value="__custom__">Đường dẫn ảnh tùy chỉnh bên dưới</option>
                      )}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Đường dẫn ảnh tùy chỉnh (để trống nếu dùng đồ họa Vector)
                    </label>
                    <input
                      type="text"
                      value={imageUrl}
                      onChange={(e) => setImageUrl(e.target.value)}
                      placeholder="/src/assets/images/..."
                      className="w-full px-3 py-2 min-h-[40px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100"
                    />
                  </div>

                  {!imageUrl.trim() && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Kiểu bìa Vector khi không dùng ảnh
                      </label>
                      <select
                        value={coverVariant}
                        onChange={(e) =>
                          setCoverVariant(e.target.value as 'architecture' | 'finance')
                        }
                        className="w-full px-3 py-2 min-h-[40px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100"
                      >
                        <option value="architecture">Sơ đồ Kiến trúc Hệ thống Ads</option>
                        <option value="finance">Biểu đồ Tăng trưởng ROAS &amp; Ngân sách</option>
                      </select>
                    </div>
                  )}
                </div>

                <div className="md:col-span-5 space-y-3">
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Xem trước ảnh bìa &amp; Bảo mật
                  </p>
                  <div className="aspect-[4/3] rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 flex items-center justify-center">
                    {imageUrl.trim() ? (
                      <img
                        src={imageUrl}
                        alt={title || 'Xem trước bìa khóa học'}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="text-center p-4 text-xs text-slate-500 dark:text-slate-400 space-y-1.5">
                        <ImageIcon className="w-6 h-6 mx-auto opacity-70" aria-hidden="true" />
                        <p>Hiển thị bìa Vector H2T tự động</p>
                      </div>
                    )}
                  </div>
                  <div className="grid grid-cols-1 gap-2 pt-1 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-600 dark:text-slate-400">Thiết bị tối đa</span>
                      <input
                        type="number"
                        min={1}
                        max={5}
                        value={maxDevices}
                        onChange={(e) => setMaxDevices(Number(e.target.value))}
                        className="w-20 px-2.5 py-1.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md font-mono text-right tabular-nums text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <label className="flex items-center justify-between gap-2 cursor-pointer">
                      <span className="text-slate-700 dark:text-slate-300">Chống quay màn hình</span>
                      <input
                        type="checkbox"
                        checked={antiScreenCapture}
                        onChange={(e) => setAntiScreenCapture(e.target.checked)}
                        className="w-4 h-4 accent-blue-700 dark:accent-blue-500"
                      />
                    </label>
                    <label className="flex items-center justify-between gap-2 cursor-pointer">
                      <span className="text-slate-700 dark:text-slate-300">Watermark định danh</span>
                      <input
                        type="checkbox"
                        checked={watermarkEnabled}
                        onChange={(e) => setWatermarkEnabled(e.target.checked)}
                        className="w-4 h-4 accent-blue-700 dark:accent-blue-500"
                      />
                    </label>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'curriculum' && (
            <div className="space-y-6">
              {/* Outcomes Editor */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Kết quả đạt được sau khóa học
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Hiển thị trong cửa sổ chi tiết giáo trình khi học viên xem khóa học.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOutcomes((prev) => [...prev, ''])}
                    className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[36px] border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 rounded-lg cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Thêm dòng</span>
                  </button>
                </div>

                <div className="space-y-2">
                  {outcomes.map((item, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={item}
                        onChange={(e) =>
                          setOutcomes((prev) =>
                            prev.map((val, i) => (i === idx ? e.target.value : val))
                          )
                        }
                        placeholder={`Kết quả ${idx + 1}...`}
                        className="flex-1 px-3 py-2 min-h-[40px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setOutcomes((prev) =>
                            prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev
                          )
                        }
                        disabled={outcomes.length <= 1}
                        aria-label="Xóa dòng kết quả"
                        className="p-2 min-h-[40px] text-slate-400 hover:text-red-600 dark:hover:text-red-400 disabled:opacity-40 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Lessons Editor */}
              <div className="pt-5 border-t border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Danh sách bài giảng ({lessons.length} bài)
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Bấm vào từng bài giảng để chỉnh sửa chương, tiêu đề, thời lượng, slide và câu hỏi kiểm tra.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddLesson}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold rounded-lg cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Thêm bài giảng</span>
                  </button>
                </div>

                <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                  {lessons.map((lesson, idx) => {
                    const isOpen = expandedLessonId === lesson.id;
                    const firstSlide = lesson.slides[0] || {
                      heading: lesson.title,
                      diagramLabel: 'Lý thuyết → Thực hành → Tối ưu',
                      bullets: [],
                    };

                    return (
                      <div key={lesson.id} className="bg-white dark:bg-slate-900">
                        <div className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <button
                            type="button"
                            onClick={() => setExpandedLessonId(isOpen ? null : lesson.id)}
                            className="flex-1 text-left min-w-0 cursor-pointer"
                          >
                            <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                              <span className="font-mono font-semibold text-blue-700 dark:text-blue-400 tabular-nums">
                                #{idx + 1}
                              </span>
                              <span className="truncate">{lesson.chapter}</span>
                              <span>·</span>
                              <span className="font-mono tabular-nums">{lesson.durationSec}s</span>
                              {lesson.videoUrl && (
                                <>
                                  <span>·</span>
                                  <span className="text-blue-700 dark:text-blue-400 font-semibold">
                                    Có video
                                  </span>
                                </>
                              )}
                              {lesson.previewFree && (
                                <>
                                  <span>·</span>
                                  <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                                    Học thử
                                  </span>
                                </>
                              )}
                            </div>
                            <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 truncate mt-0.5">
                              {lesson.title}
                            </p>
                          </button>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleMoveLesson(idx, -1)}
                              disabled={idx === 0}
                              aria-label="Chuyển bài lên"
                              className="p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white disabled:opacity-30 cursor-pointer"
                            >
                              <ChevronUp className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMoveLesson(idx, 1)}
                              disabled={idx === lessons.length - 1}
                              aria-label="Chuyển bài xuống"
                              className="p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white disabled:opacity-30 cursor-pointer"
                            >
                              <ChevronDown className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveLesson(lesson.id)}
                              aria-label="Xóa bài giảng"
                              className="p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        {isOpen && (
                          <div className="px-4 py-4 bg-slate-50 dark:bg-slate-950/60 border-t border-slate-200 dark:border-slate-800 space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div>
                                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                                  Tên chương / phần *
                                </label>
                                <input
                                  type="text"
                                  value={lesson.chapter}
                                  onChange={(e) =>
                                    handleUpdateLesson(lesson.id, (prev) => ({
                                      ...prev,
                                      chapter: e.target.value,
                                    }))
                                  }
                                  className="w-full px-3 py-2 min-h-[38px] bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100"
                                />
                              </div>

                              <div className="grid grid-cols-2 gap-2.5 items-end">
                                <div>
                                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                                    Thời lượng (giây)
                                  </label>
                                  <input
                                    type="number"
                                    min={10}
                                    max={14400}
                                    value={lesson.durationSec}
                                    onChange={(e) =>
                                      handleUpdateLesson(lesson.id, (prev) => ({
                                        ...prev,
                                        durationSec: Number(e.target.value),
                                      }))
                                    }
                                    className="w-full px-3 py-2 min-h-[38px] bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100"
                                  />
                                </div>
                                <label className="flex items-center gap-2 min-h-[38px] px-2.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-800 dark:text-slate-200 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={lesson.previewFree}
                                    onChange={(e) =>
                                      handleUpdateLesson(lesson.id, (prev) => ({
                                        ...prev,
                                        previewFree: e.target.checked,
                                      }))
                                    }
                                    className="w-4 h-4 accent-blue-700 dark:accent-blue-500"
                                  />
                                  <span className="truncate">Học thử miễn phí</span>
                                </label>
                              </div>

                              <div className="sm:col-span-2">
                                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                                  Tiêu đề bài giảng *
                                </label>
                                <input
                                  type="text"
                                  value={lesson.title}
                                  onChange={(e) =>
                                    handleUpdateLesson(lesson.id, (prev) => ({
                                      ...prev,
                                      title: e.target.value,
                                    }))
                                  }
                                  className="w-full px-3 py-2 min-h-[38px] bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100"
                                />
                              </div>

                              {/* Video Upload & URL Editor */}
                              <div className="sm:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3.5 space-y-2.5">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
                                    <Video className="w-4 h-4 text-blue-700 dark:text-blue-400" aria-hidden="true" />
                                    <span>Video bài giảng (MP4, WebM, MOV tối đa 250 MB)</span>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-[11px] font-semibold rounded-lg cursor-pointer">
                                      <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                                      <span>
                                        {uploadingVideoLessonId === lesson.id
                                          ? 'Đang tải video...'
                                          : lesson.videoUrl
                                          ? 'Đổi file video'
                                          : 'Tải video lên'}
                                      </span>
                                      <input
                                        type="file"
                                        accept="video/mp4,video/webm,video/quicktime,video/x-m4v,video/ogg,.mp4,.webm,.mov"
                                        className="sr-only"
                                        disabled={uploadingVideoLessonId === lesson.id}
                                        onChange={async (e) => {
                                          const file = e.target.files?.[0];
                                          e.target.value = '';
                                          if (!file) return;
                                          setUploadingVideoLessonId(lesson.id);
                                          setVideoUploadErrors((prev) => ({
                                            ...prev,
                                            [lesson.id]: '',
                                          }));
                                          try {
                                            const oldUrl = lesson.videoUrl;
                                            const saved = await saveLessonVideo(file);
                                            if (oldUrl && oldUrl.startsWith('idb://')) {
                                              void deleteLessonVideo(oldUrl);
                                            }
                                            handleUpdateLesson(lesson.id, (prev) => ({
                                              ...prev,
                                              videoUrl: saved.videoUrl,
                                              videoFileName: saved.fileName,
                                              durationSec: saved.durationSec ?? prev.durationSec,
                                            }));
                                          } catch (err) {
                                            setVideoUploadErrors((prev) => ({
                                              ...prev,
                                              [lesson.id]:
                                                err instanceof Error
                                                  ? err.message
                                                  : 'Không thể tải video lên.',
                                            }));
                                          } finally {
                                            setUploadingVideoLessonId(null);
                                          }
                                        }}
                                      />
                                    </label>
                                    {lesson.videoUrl && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          if (lesson.videoUrl?.startsWith('idb://')) {
                                            void deleteLessonVideo(lesson.videoUrl);
                                          }
                                          handleUpdateLesson(lesson.id, (prev) => ({
                                            ...prev,
                                            videoUrl: undefined,
                                            videoFileName: undefined,
                                          }));
                                        }}
                                        className="px-2.5 py-1.5 text-[11px] font-semibold text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800/70 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                                      >
                                        Xóa video
                                      </button>
                                    )}
                                  </div>
                                </div>

                                {lesson.videoUrl && (
                                  <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
                                    Đã gắn video:{' '}
                                    <span className="font-mono">
                                      {lesson.videoFileName || lesson.videoUrl}
                                    </span>
                                  </p>
                                )}

                                {videoUploadErrors[lesson.id] && (
                                  <p className="text-[11px] text-red-600 dark:text-red-400">
                                    {videoUploadErrors[lesson.id]}
                                  </p>
                                )}

                                <div>
                                  <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                                    Hoặc dán liên kết video trực tiếp (https://...mp4)
                                  </label>
                                  <input
                                    type="url"
                                    value={lesson.videoUrl?.startsWith('idb://') ? '' : lesson.videoUrl || ''}
                                    onChange={(e) =>
                                      handleUpdateLesson(lesson.id, (prev) => ({
                                        ...prev,
                                        videoUrl: e.target.value,
                                        videoFileName: undefined,
                                      }))
                                    }
                                    placeholder="https://cdn.example.com/bai-giang.mp4"
                                    className="w-full px-3 py-1.5 min-h-[34px] bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100"
                                  />
                                </div>
                              </div>

                              <div className="sm:col-span-2">
                                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                                  Nội dung tóm tắt / Transcript bài giảng
                                </label>
                                <textarea
                                  rows={2}
                                  value={lesson.transcript}
                                  onChange={(e) =>
                                    handleUpdateLesson(lesson.id, (prev) => ({
                                      ...prev,
                                      transcript: e.target.value,
                                    }))
                                  }
                                  className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100"
                                />
                              </div>

                              <div>
                                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                                  Tiêu đề Slide chính
                                </label>
                                <input
                                  type="text"
                                  value={firstSlide.heading}
                                  onChange={(e) =>
                                    handleUpdateLesson(lesson.id, (prev) => ({
                                      ...prev,
                                      slides: [
                                        { ...firstSlide, heading: e.target.value },
                                        ...prev.slides.slice(1),
                                      ],
                                    }))
                                  }
                                  className="w-full px-3 py-2 min-h-[38px] bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100"
                                />
                              </div>

                              <div>
                                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                                  Sơ đồ tóm tắt Slide
                                </label>
                                <input
                                  type="text"
                                  value={firstSlide.diagramLabel}
                                  onChange={(e) =>
                                    handleUpdateLesson(lesson.id, (prev) => ({
                                      ...prev,
                                      slides: [
                                        { ...firstSlide, diagramLabel: e.target.value },
                                        ...prev.slides.slice(1),
                                      ],
                                    }))
                                  }
                                  className="w-full px-3 py-2 min-h-[38px] bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100"
                                />
                              </div>

                              <div className="sm:col-span-2">
                                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                                  Các ý chính trên Slide (mỗi dòng 1 ý)
                                </label>
                                <textarea
                                  rows={2}
                                  value={firstSlide.bullets.join('\n')}
                                  onChange={(e) =>
                                    handleUpdateLesson(lesson.id, (prev) => ({
                                      ...prev,
                                      slides: [
                                        {
                                          ...firstSlide,
                                          bullets: e.target.value.split('\n'),
                                        },
                                        ...prev.slides.slice(1),
                                      ],
                                    }))
                                  }
                                  className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100"
                                />
                              </div>
                            </div>

                            {/* Checkpoint Quiz Editor */}
                            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                              <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                                Câu hỏi kiểm tra mở khóa bài tiếp theo
                              </p>
                              <input
                                type="text"
                                value={lesson.checkpointQuestion.question}
                                onChange={(e) =>
                                  handleUpdateLesson(lesson.id, (prev) => ({
                                    ...prev,
                                    checkpointQuestion: {
                                      ...prev.checkpointQuestion,
                                      question: e.target.value,
                                    },
                                  }))
                                }
                                placeholder="Câu hỏi kiểm tra..."
                                className="w-full px-3 py-2 min-h-[38px] bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100"
                              />
                              <div className="space-y-1.5">
                                {lesson.checkpointQuestion.options.map((opt, optIdx) => (
                                  <div key={optIdx} className="flex items-center gap-2">
                                    <input
                                      type="radio"
                                      name={`correct-${lesson.id}`}
                                      checked={lesson.checkpointQuestion.correctIndex === optIdx}
                                      onChange={() =>
                                        handleUpdateLesson(lesson.id, (prev) => ({
                                          ...prev,
                                          checkpointQuestion: {
                                            ...prev.checkpointQuestion,
                                            correctIndex: optIdx,
                                          },
                                        }))
                                      }
                                      aria-label={`Đặt đáp án ${optIdx + 1} là đúng`}
                                      className="accent-emerald-600 cursor-pointer"
                                    />
                                    <input
                                      type="text"
                                      value={opt}
                                      onChange={(e) =>
                                        handleUpdateLesson(lesson.id, (prev) => ({
                                          ...prev,
                                          checkpointQuestion: {
                                            ...prev.checkpointQuestion,
                                            options: prev.checkpointQuestion.options.map(
                                              (o, i) => (i === optIdx ? e.target.value : o)
                                            ),
                                          },
                                        }))
                                      }
                                      className="flex-1 px-3 py-1.5 min-h-[34px] bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100"
                                    />
                                  </div>
                                ))}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-950/70 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            {!isNew && onDelete && (
              <>
                {confirmDelete ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onDelete(course.id);
                        onClose();
                      }}
                      className="px-3.5 py-2 min-h-[40px] bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-lg cursor-pointer"
                    >
                      Xác nhận xóa khóa học
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="px-3 py-2 min-h-[40px] border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-lg cursor-pointer"
                    >
                      Giữ lại
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] border border-red-200 dark:border-red-900/70 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Xóa khóa học</span>
                  </button>
                )}
              </>
            )}
          </div>

          <div className="flex items-center gap-2.5 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 min-h-[42px] border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-lg cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 min-h-[42px] bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              <span>{isNew ? 'Đăng khóa học ngay' : 'Lưu thay đổi khóa học'}</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
