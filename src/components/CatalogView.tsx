import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Lock,
  Pencil,
  Play,
  Plus,
  Search,
  Settings2,
  ShieldCheck,
  X,
} from 'lucide-react';
import { Article, Course, Member, TaxSettings, ViewTab } from '../types';
import { formatDateOnlyVN, formatDuration, formatNumberVN, formatVND } from '../utils/format';
import { ArticleEditorModal } from './ArticleEditorModal';
import { CourseArtwork } from './CourseArtwork';
import { CourseEditorModal } from './CourseEditorModal';
import { H2TLogo } from './H2TLogo';

const HERO_SLIDES = [
  {
    src: './src/assets/images/h2t_ads_overview_1796010911598.jpg',
    alt: 'Tổng quan Quảng cáo Facebook · H2T',
    caption: 'Tổng quan Facebook Ads · H2T',
  },
  {
    src: './src/assets/images/h2t_ads_benefits_1796010928561.jpg',
    alt: 'Các lợi ích chính khi chạy quảng cáo Facebook · H2T Academy',
    caption: 'Các lợi ích chính khi chạy Facebook Ads',
  },
  {
    src: './src/assets/images/h2t_ads_auction_1796010934312.jpg',
    alt: 'Cơ chế hoạt động đấu giá quảng cáo Meta · H2T',
    caption: 'Cơ chế đấu giá quảng cáo Meta',
  },
  {
    src: './src/assets/images/h2t_ads_experience_1796010934480.jpg',
    alt: 'Kinh nghiệm chạy quảng cáo Facebook hiệu quả · H2T Academy',
    caption: 'Kinh nghiệm chạy Facebook Ads hiệu quả',
  },
] as const;

interface CatalogViewProps {
  courses: Course[];
  articles: Article[];
  currentUser: Member;
  taxSettings: TaxSettings;
  activeRefCode: string | null;
  onBuyCourse: (course: Course) => void;
  onOpenClassroom: (courseId: string, lessonId?: string) => void;
  onNavigateView: (view: ViewTab) => void;
  onSaveCourse: (course: Course, isNew: boolean) => void;
  onDeleteCourse: (courseId: string) => void;
  onSaveArticle: (article: Article, isNew: boolean) => void;
  onDeleteArticle: (articleId: string) => void;
}

const CATEGORIES = [
  'Tất cả',
  'Gói Học Chính Thức',
  'Creative & Content Ads',
  'Kỹ thuật Pixel & CAPI',
  'Tối ưu & Scale Ngân sách',
] as const;

export const CatalogView: React.FC<CatalogViewProps> = ({
  courses,
  articles,
  currentUser,
  taxSettings,
  activeRefCode,
  onBuyCourse,
  onOpenClassroom,
  onNavigateView,
  onSaveCourse,
  onDeleteCourse,
  onSaveArticle,
  onDeleteArticle,
}) => {
  const isAdmin = currentUser.role === 'admin';
  const [selectedCategory, setSelectedCategory] = useState<string>('Tất cả');
  const [searchQuery, setSearchQuery] = useState('');
  const [detailCourse, setDetailCourse] = useState<Course | null>(null);
  const [activeArticle, setActiveArticle] = useState<Article | null>(null);
  const [editingCourse, setEditingCourse] = useState<Course | null | undefined>(undefined);
  const [editingArticle, setEditingArticle] = useState<Article | null | undefined>(undefined);
  const [heroSlideIndex, setHeroSlideIndex] = useState(0);
  const [failedSlides, setFailedSlides] = useState<Record<number, boolean>>({});

  useEffect(() => {
    const timer = window.setInterval(() => {
      setHeroSlideIndex((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 3600);
    return () => window.clearInterval(timer);
  }, []);

  const filteredCourses = useMemo(() => {
    return courses.filter((c) => {
      const matchesCat =
        selectedCategory === 'Tất cả' || c.category === selectedCategory;
      const q = searchQuery.trim().toLowerCase();
      const matchesQuery =
        !q ||
        c.title.toLowerCase().includes(q) ||
        c.subtitle.toLowerCase().includes(q) ||
        c.instructorName.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [courses, selectedCategory, searchQuery]);

  const scrollToCatalog = () => {
    document.getElementById('course-catalog-section')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="space-y-12 pb-20 md:pb-12">
      {/* Editorial Hero Section */}
      <section className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 transition-colors duration-150">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-10 lg:py-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <div className="flex items-center gap-2.5 text-xs font-medium text-blue-700 dark:text-blue-400 tracking-wide">
                <H2TLogo size="xs" />
                <span>HỌC VIỆN ĐÀO TẠO FACEBOOK ADS THỰC CHIẾN</span>
              </div>
              <h1 className="font-display text-center text-3xl sm:text-4xl lg:text-[40px] font-bold tracking-tight text-[#9A5B25] dark:text-[#D99B5E] leading-[1.2]">
                <span className="block">BỨT PHÁ DOANH SỐ,</span>
                <span className="block mt-1">LÀM CHỦ FACEBOOK ADS CÙNG H2T</span>
                <span className="block mt-3 text-lg sm:text-xl lg:text-[22px] font-semibold text-[#B4692D] dark:text-[#E6B885]">
                  Từ Online Cơ Bản Đến Hỗ Trợ Thực Chiến Tại Nhà
                </span>
              </h1>
              <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                <span className="block font-semibold text-slate-900 dark:text-white mb-2">
                  Học thật - Làm thật cùng H2T Academy.
                </span>
                Lộ trình đào tạo tối ưu cho mọi cấp độ với 3 giải pháp linh hoạt: Học Online tiện lợi, Cầm tay chỉ việc offline trọn đời, và Đồng hành trực tiếp tại nhà từ chuyên gia. Chúng tôi không chỉ dạy chạy Ads, chúng tôi cùng bạn tối ưu doanh thu thực tế.
              </p>
              <div className="flex flex-wrap items-center gap-4 pt-1">
                <button
                  type="button"
                  onClick={scrollToCatalog}
                  className="inline-flex items-center gap-2 px-6 py-3 min-h-[44px] bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-sm font-semibold rounded-lg transition-colors duration-150 cursor-pointer whitespace-nowrap"
                >
                  <span>Khám phá khóa học</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateView('affiliate')}
                  className="inline-flex items-center gap-1.5 px-5 py-3 min-h-[44px] bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-600 text-slate-800 dark:text-slate-100 text-sm font-semibold rounded-lg transition-colors duration-150 cursor-pointer whitespace-nowrap"
                >
                  <span>Cộng tác viên Affiliate</span>
                  <ChevronRight className="w-4 h-4 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="lg:col-span-6 flex items-center">
              <div className="w-full rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100 dark:bg-slate-950">
                  {HERO_SLIDES.map((slide, idx) => {
                    const isActive = idx === heroSlideIndex;
                    const hasFailed = Boolean(failedSlides[idx]);
                    if (hasFailed) {
                      return isActive ? (
                        <div
                          key={slide.src}
                          className="absolute inset-0 flex items-center justify-center bg-slate-900 text-slate-200 p-8 text-center"
                        >
                          <div className="flex flex-col items-center">
                            <H2TLogo size="lg" className="mb-3" />
                            <p className="font-display font-semibold text-lg">{slide.caption}</p>
                            <p className="text-sm text-slate-400 mt-1">H2T Academy · Đào tạo Thực chiến</p>
                          </div>
                        </div>
                      ) : null;
                    }
                    return (
                      <img
                        key={slide.src}
                        src={slide.src}
                        alt={slide.alt}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedSlides((prev) => ({ ...prev, [idx]: true }))
                        }
                        className={`absolute inset-0 w-full h-full object-contain object-center transition-opacity duration-500 ${
                          isActive ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
                        }`}
                      />
                    );
                  })}
                </div>

                {/* Clean Loop Controls & Caption Bar below image */}
                <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-950/70 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono text-[11px] font-semibold text-blue-700 dark:text-blue-400 tabular-nums shrink-0">
                      {heroSlideIndex + 1}/{HERO_SLIDES.length}
                    </span>
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-300 truncate">
                      {HERO_SLIDES[heroSlideIndex].caption}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="flex items-center gap-1.5" role="tablist" aria-label="Chọn hình minh họa H2T">
                      {HERO_SLIDES.map((slide, idx) => (
                        <button
                          key={slide.src}
                          type="button"
                          role="tab"
                          aria-selected={idx === heroSlideIndex}
                          aria-label={`Xem hình ${idx + 1}: ${slide.caption}`}
                          onClick={() => setHeroSlideIndex(idx)}
                          className={`h-2 rounded-full transition-all cursor-pointer ${
                            idx === heroSlideIndex
                              ? 'w-5 bg-blue-700 dark:bg-blue-500'
                              : 'w-2 bg-slate-300 dark:bg-slate-700 hover:bg-slate-400 dark:hover:bg-slate-600'
                          }`}
                        />
                      ))}
                    </div>
                    <div className="flex items-center gap-1 pl-1">
                      <button
                        type="button"
                        onClick={() =>
                          setHeroSlideIndex((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length)
                        }
                        aria-label="Hình trước"
                        className="p-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setHeroSlideIndex((prev) => (prev + 1) % HERO_SLIDES.length)
                        }
                        aria-label="Hình tiếp theo"
                        className="p-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 4-column Architectural Strip below Hero split */}
          <div className="mt-10 pt-8 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="flex flex-col">
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium tabular-nums">
                Gói Online · 499.000 ₫
              </p>
              <p className="mt-1.5 text-sm font-semibold tracking-tight leading-snug text-slate-900 dark:text-slate-100 lg:min-h-[2.5rem]">
                HỌC TRỰC TUYẾN DÀNH CHO NGƯỜI BẬN
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Học lại không giới hạn. Làm chủ nền tảng quảng cáo qua việc rèn luyện lặp lại các bước cốt lõi một cách bài bản.
              </p>
            </div>
            <div className="flex flex-col">
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium tabular-nums">
                Khóa Cơ Bản · 4.999.000 ₫
              </p>
              <p className="mt-1.5 text-sm font-semibold tracking-tight leading-snug text-slate-900 dark:text-slate-100 lg:min-h-[2.5rem]">
                CẦM TAY CHỈ VIỆC TRỰC TIẾP
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Thực hành trực tiếp trên tài khoản thật, bảo hành học lại offline trọn đời không giới hạn số lần.
              </p>
            </div>
            <div className="flex flex-col">
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium tabular-nums">
                Khóa Nâng Cao · 9.999.000 ₫
              </p>
              <p className="mt-1.5 text-sm font-semibold tracking-tight leading-snug text-slate-900 dark:text-slate-100 lg:min-h-[2.5rem]">
                HỖ TRỢ TẠI NHÀ &amp; ĐỒNG HÀNH TRỌN ĐỜI
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Hỗ trợ trực tiếp tại nhà và giải đáp các tình huống thực tiễn cùng chuyên gia xuyên suốt quá trình vận hành.
              </p>
            </div>
            <div className="flex flex-col">
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                Cộng tác viên &amp; Mã giới thiệu
              </p>
              <p className="mt-1.5 text-sm font-semibold tracking-tight leading-snug text-slate-900 dark:text-slate-100 lg:min-h-[2.5rem]">
                MINH BẠCH · CHI TRẢ THEO ĐƠN
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Cơ chế rõ ràng, thanh toán nhanh gọn theo từng đơn hàng và cộng thêm quyền lợi khi nhập mã giới thiệu.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Course Catalog Grid */}
      <section id="course-catalog-section" className="max-w-[1240px] mx-auto px-4 sm:px-6 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <h2 className="w-full text-center font-display text-3xl sm:text-4xl font-extrabold tracking-wide text-[#0F2D52] dark:text-white leading-tight">
              CÁC KHÓA HỌC
            </h2>
            <p className="mt-1 text-sm font-medium text-slate-700 dark:text-slate-300">
              <strong className="font-semibold text-[#9A5B25] dark:text-[#D99B5E]">H2T</strong> — Học thật, Làm thật, Bứt phá Doanh thu Thực chiến.
            </p>
          </div>

          <div className="relative w-full lg:w-80">
            <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm khóa học, giảng viên..."
              aria-label="Tìm kiếm khóa học"
              className="w-full pl-10 pr-4 py-2.5 min-h-[42px] bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-700 dark:focus:border-blue-500 focus:ring-1 focus:ring-blue-700 dark:focus:ring-blue-500"
            />
          </div>
        </div>

        {/* Category Tabs & Admin Quick Actions */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {CATEGORIES.map((category) => {
              const active = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => setSelectedCategory(category)}
                  className={`px-3.5 py-2 min-h-[40px] text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 ${
                    active
                      ? 'bg-slate-900 text-white dark:bg-blue-600 dark:text-white'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>

          {isAdmin && (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setEditingCourse(null)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Thêm khóa học</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigateView('admin')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap"
              >
                <Settings2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Trang Quản trị</span>
              </button>
            </div>
          )}
        </div>

        {/* 3-Column Grid */}
        {filteredCourses.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center">
            <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Không tìm thấy khóa học phù hợp
            </p>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Hãy thử xóa từ khóa tìm kiếm hoặc chọn danh mục khác.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('Tất cả');
                setSearchQuery('');
              }}
              className="mt-4 px-4 py-2 bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              Hiển thị tất cả khóa học
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredCourses.map((course) => {
              const isEnrolled = currentUser.enrolledCourseIds.includes(course.id);
              return (
                <article
                  key={course.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col transition-transform duration-150 hover:-translate-y-0.5"
                >
                  <div className="aspect-[4/3] bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-800 overflow-hidden">
                    <CourseArtwork course={course} />
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                    <div className="space-y-2.5">
                      {/* Clean unboxed metadata */}
                      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span>{course.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{course.level}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{course.totalHours} giờ</span>
                      </div>

                      <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white leading-snug line-clamp-2">
                        {course.title}
                      </h3>

                      <p className="text-sm text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                        {course.subtitle}
                      </p>

                      <div className="pt-1 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span>H2T · Giảng viên: {course.instructorName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{formatNumberVN(course.studentsCount)} học viên</span>
                      </div>
                    </div>

                    <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
                      <div className="flex items-baseline justify-between gap-2">
                        <div className="flex items-baseline gap-2">
                          <span className="font-mono text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                            {formatVND(course.priceVND)}
                          </span>
                          <span className="font-mono text-xs text-slate-400 dark:text-slate-500 line-through tabular-nums">
                            {formatVND(course.originalPriceVND)}
                          </span>
                        </div>
                        <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          Hoa hồng {Math.round(course.commissionRate * 100)}%
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={() => setDetailCourse(course)}
                          className="px-3 py-2.5 min-h-[40px] border border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Xem giáo trình
                        </button>
                        {isEnrolled ? (
                          <button
                            type="button"
                            onClick={() => onOpenClassroom(course.id)}
                            className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-[40px] bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <Play className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Vào học ngay</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onBuyCourse(course)}
                            className="px-3 py-2.5 min-h-[40px] bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                          >
                            Đăng ký ngay
                          </button>
                        )}
                      </div>

                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => setEditingCourse(course)}
                          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[38px] bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 hover:bg-amber-100 dark:hover:bg-amber-950/70 text-amber-900 dark:text-amber-300 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Sửa nhanh khóa học</span>
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* H2T Editorial Articles Section — Synchronized Logo Across Every Article */}
      <section className="max-w-[1240px] mx-auto px-4 sm:px-6 pt-4 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-t border-slate-200 dark:border-slate-800 pt-10">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-medium text-blue-700 dark:text-blue-400">
              <H2TLogo size="xs" />
              <span>Ấn phẩm Chuyên môn & Case Study Thực chiến</span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
              Bài viết &amp; Cẩm nang Chạy Quảng cáo Facebook H2T
            </h2>
          </div>
          <div className="flex flex-col sm:items-end gap-2.5">
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm sm:text-right">
              Mọi bài viết chuyên môn đều được biên soạn và đồng bộ nhận diện bản quyền đào tạo từ thương hiệu H2T.
            </p>
            {isAdmin && (
              <button
                type="button"
                onClick={() => setEditingArticle(null)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap self-start sm:self-end"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Viết bài đăng mới</span>
              </button>
            )}
          </div>
        </div>

        {articles.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-3">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Chưa có bài đăng nào được xuất bản
            </p>
            {isAdmin && (
              <button
                type="button"
                onClick={() => setEditingArticle(null)}
                className="px-4 py-2 bg-blue-700 dark:bg-blue-600 text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                Tạo bài đăng đầu tiên
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {articles.map((article) => (
              <article
                key={article.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between space-y-5 transition-colors hover:border-slate-300 dark:hover:border-slate-700"
              >
                <div className="space-y-3">
                  {/* Synchronized H2T Brand Header inside every article */}
                  <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <H2TLogo size="xs" />
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 truncate">
                        {article.category}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                      <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{article.readMinutes} phút đọc</span>
                    </span>
                  </div>

                  <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white leading-snug">
                    {article.title}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {article.excerpt}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">{article.authorName}</span>
                    <span className="mx-1.5">·</span>
                    <span>{formatDateOnlyVN(article.publishedAt)}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => setEditingArticle(article)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 hover:bg-amber-100 dark:hover:bg-amber-950/70 text-amber-900 dark:text-amber-300 text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap"
                      >
                        <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Sửa nhanh</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setActiveArticle(article)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap"
                    >
                      <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Đọc bài viết</span>
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Course Detail Modal */}
      {detailCourse && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 dark:bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="course-detail-title"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 py-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5 text-xs text-slate-500 dark:text-slate-400">
                <H2TLogo size="xs" />
                <span>{detailCourse.category} · {detailCourse.level} · {detailCourse.lessons.length} bài giảng</span>
              </div>
              <div className="flex items-center gap-2">
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = detailCourse;
                      setDetailCourse(null);
                      setEditingCourse(target);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 text-amber-900 dark:text-amber-300 text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Chỉnh sửa</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setDetailCourse(null)}
                  aria-label="Đóng chi tiết khóa học"
                  className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-6 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                <div className="md:col-span-7 space-y-4">
                  <h2
                    id="course-detail-title"
                    className="font-display text-2xl font-bold text-slate-900 dark:text-white leading-snug"
                  >
                    {detailCourse.title}
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {detailCourse.subtitle}
                  </p>

                  <div className="space-y-2 pt-2">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Kết quả đạt được sau khóa học
                    </h3>
                    <ul className="space-y-2">
                      {detailCourse.outcomes.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300">
                          <Check className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Contiguous Purchase Module */}
                <div className="md:col-span-5 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Học phí niêm yết</p>
                    <div className="mt-1 flex items-baseline gap-2.5">
                      <span className="font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                        {formatVND(detailCourse.priceVND)}
                      </span>
                      <span className="font-mono text-xs text-slate-400 dark:text-slate-500 line-through tabular-nums">
                        {formatVND(detailCourse.originalPriceVND)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                      {taxSettings.vatEnabled
                        ? `Chưa bao gồm ${taxSettings.defaultVatRate}% VAT (tính tự động khi thanh toán)`
                        : 'Miễn thuế GTGT theo quy định hiện hành'}
                    </p>
                  </div>

                  {activeRefCode && (
                    <div className="text-xs text-blue-800 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 rounded-lg px-3 py-2">
                      Đang áp dụng mã cộng tác viên <strong className="font-mono">{activeRefCode}</strong>
                    </div>
                  )}

                  <div className="space-y-2 text-xs text-slate-600 dark:text-slate-400 border-t border-slate-200 dark:border-slate-800 pt-3">
                    <div className="flex items-center justify-between">
                      <span>Bảo mật video</span>
                      <span className="font-medium text-slate-900 dark:text-slate-100">Mã hóa AES-256</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Thiết bị tối đa</span>
                      <span className="font-mono font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                        {detailCourse.drmPolicy.maxDevices} thiết bị
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Hóa đơn điện tử</span>
                      <span className="font-medium text-slate-900 dark:text-slate-100">Hỗ trợ xuất VAT</span>
                    </div>
                  </div>

                  {currentUser.enrolledCourseIds.includes(detailCourse.id) ? (
                    <button
                      type="button"
                      onClick={() => {
                        const id = detailCourse.id;
                        setDetailCourse(null);
                        onOpenClassroom(id);
                      }}
                      className="w-full py-3 min-h-[44px] bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
                    >
                      Mở phòng học
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        const target = detailCourse;
                        setDetailCourse(null);
                        onBuyCourse(target);
                      }}
                      className="w-full py-3 min-h-[44px] bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
                    >
                      Thanh toán & Kích hoạt ngay
                    </button>
                  )}
                </div>
              </div>

              {/* Syllabus List */}
              <div className="border-t border-slate-200 dark:border-slate-800 pt-5 space-y-3">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Nội dung bài giảng ({detailCourse.lessons.length} bài học)
                </h3>
                <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                  {detailCourse.lessons.map((lesson) => {
                    const isFirstIntroVideo =
                      detailCourse.id === courses[0]?.id &&
                      lesson.id === courses[0]?.lessons[0]?.id;
                    const canPreview =
                      currentUser.role === 'guest'
                        ? isFirstIntroVideo
                        : lesson.previewFree ||
                          currentUser.enrolledCourseIds.includes(detailCourse.id);
                    return (
                      <div
                        key={lesson.id}
                        className="px-4 py-3 bg-white dark:bg-slate-900 flex items-center justify-between gap-4"
                      >
                        <div className="min-w-0">
                          <p className="text-xs text-slate-500 dark:text-slate-400">{lesson.chapter}</p>
                          <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                            {lesson.title}
                          </p>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                            {formatDuration(lesson.durationSec)}
                          </span>
                          {canPreview ? (
                            <button
                              type="button"
                              onClick={() => {
                                const cId = detailCourse.id;
                                setDetailCourse(null);
                                onOpenClassroom(cId, lesson.id);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-blue-700 dark:text-blue-300 hover:text-blue-900 dark:hover:text-blue-200 bg-blue-50 dark:bg-blue-950/60 rounded-md cursor-pointer"
                            >
                              <Play className="w-3 h-3" aria-hidden="true" />
                              <span>{lesson.previewFree ? 'Học thử' : 'Phát'}</span>
                            </button>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs text-slate-400 dark:text-slate-500">
                              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Đã khóa</span>
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Article Reader Modal — Synchronized H2T Brand Letterhead & Signature */}
      {activeArticle && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 dark:bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="article-reader-title"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 z-10 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 py-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <H2TLogo size="sm" />
                <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {activeArticle.category} · {activeArticle.readMinutes} phút đọc
                </div>
              </div>
              <div className="flex items-center gap-2">
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = activeArticle;
                      setActiveArticle(null);
                      setEditingArticle(target);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 text-amber-900 dark:text-amber-300 text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Chỉnh sửa</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setActiveArticle(null)}
                  aria-label="Đóng bài viết"
                  className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <article className="p-6 sm:p-8 space-y-6">
              <div className="space-y-3 border-b border-slate-200 dark:border-slate-800 pb-6">
                <p className="text-xs font-semibold text-blue-700 dark:text-blue-400">
                  H2T · Bài viết Chuyên môn Thực chiến
                </p>
                <h2
                  id="article-reader-title"
                  className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white leading-tight"
                >
                  {activeArticle.title}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {activeArticle.excerpt}
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-slate-500 dark:text-slate-400">
                  <span>
                    Tác giả: <strong className="text-slate-900 dark:text-slate-100">{activeArticle.authorName}</strong> ({activeArticle.authorRole})
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Xuất bản {formatDateOnlyVN(activeArticle.publishedAt)}</span>
                </div>
              </div>

              <div className="space-y-6">
                {activeArticle.sections.map((sec, idx) => (
                  <section key={idx} className="space-y-2.5">
                    <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                      {sec.heading}
                    </h3>
                    <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                      {sec.body}
                    </p>
                    {sec.keyPoints && sec.keyPoints.length > 0 && (
                      <ul className="space-y-2 pt-1">
                        {sec.keyPoints.map((kp, kIdx) => (
                          <li
                            key={kIdx}
                            className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300"
                          >
                            <ShieldCheck
                              className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                            <span>{kp}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                ))}
              </div>

              {/* Synchronized H2T Brand Footer Inside Article */}
              {(() => {
                const related = courses.find((c) => c.id === activeArticle.relatedCourseId);
                return (
                  <div className="bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5">
                      <H2TLogo size="md" />
                      <div className="text-xs space-y-0.5">
                        <p className="font-semibold text-slate-900 dark:text-white">
                          Thương hiệu Đào tạo Chạy Quảng cáo Facebook H2T
                        </p>
                        <p className="text-slate-600 dark:text-slate-400">
                          {related
                            ? `Khóa học liên quan: ${related.title}`
                            : 'Tài liệu độc quyền thuộc hệ thống đào tạo H2T.'}
                        </p>
                      </div>
                    </div>
                    {related && (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveArticle(null);
                          if (currentUser.enrolledCourseIds.includes(related.id)) {
                            onOpenClassroom(related.id);
                          } else {
                            onBuyCourse(related);
                          }
                        }}
                        className="px-4 py-2.5 min-h-[40px] bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {currentUser.enrolledCourseIds.includes(related.id)
                          ? 'Mở khóa học'
                          : 'Đăng ký khóa học'}
                      </button>
                    )}
                  </div>
                );
              })()}
            </article>
          </div>
        </div>
      )}
      {/* Admin Quick Course Editor Modal */}
      {isAdmin && editingCourse !== undefined && (
        <CourseEditorModal
          course={editingCourse}
          onClose={() => setEditingCourse(undefined)}
          onSave={onSaveCourse}
          onDelete={onDeleteCourse}
        />
      )}

      {/* Admin Quick Article Editor Modal */}
      {isAdmin && editingArticle !== undefined && (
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
