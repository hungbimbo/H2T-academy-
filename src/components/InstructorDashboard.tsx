import React, { useMemo, useState } from 'react';
import { Lock, Plus, ShieldCheck, Upload, Video } from 'lucide-react';
import { Course, Member, Transaction } from '../types';
import { formatNumberVN, formatVND } from '../utils/format';
import { deleteLessonVideo, saveLessonVideo } from '../utils/mediaStorage';
import { H2TLogo } from './H2TLogo';

interface InstructorDashboardProps {
  currentUser: Member;
  courses: Course[];
  transactions: Transaction[];
  onCreateCourse: (course: Course) => void;
  onAddLesson: (
    courseId: string,
    title: string,
    chapter: string,
    durationSec: number,
    videoUrl?: string,
    videoFileName?: string
  ) => void;
  onOpenClassroom: (courseId: string) => void;
}

export const InstructorDashboard: React.FC<InstructorDashboardProps> = ({
  currentUser,
  courses,
  transactions,
  onCreateCourse,
  onAddLesson,
  onOpenClassroom,
}) => {
  const [showNewCourse, setShowNewCourse] = useState(false);
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [category, setCategory] = useState<Course['category']>('Gói Học Chính Thức');
  const [priceVND, setPriceVND] = useState(1990000);
  const [commissionRate, setCommissionRate] = useState(25);
  const [antiScreenCapture, setAntiScreenCapture] = useState(true);

  const [lessonCourseId, setLessonCourseId] = useState(courses[0]?.id || '');
  const [lessonTitle, setLessonTitle] = useState('');
  const [lessonChapter, setLessonChapter] = useState('Phần bổ sung: Thực hành chuyên sâu');
  const [lessonDuration, setLessonDuration] = useState(420);
  const [lessonVideoUrl, setLessonVideoUrl] = useState<string>('');
  const [lessonVideoName, setLessonVideoName] = useState<string>('');
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [videoUploadErr, setVideoUploadErr] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const totalStudents = useMemo(
    () => courses.reduce((acc, c) => acc + c.studentsCount, 0),
    [courses]
  );

  const instructorRevenue = useMemo(() => {
    const gross = transactions
      .filter((t) => t.status === 'completed')
      .reduce((sum, t) => sum + (t.subtotalVND - t.discountVND - t.affiliateCommissionVND), 0);
    return Math.round(gross * 0.7); // 70% chia sẻ giảng viên
  }, [transactions]);

  const handleCreateCourseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !subtitle.trim()) return;

    const newCourse: Course = {
      id: `CRS-0${courses.length + 1}`,
      slug: `khoa-hoc-${Date.now()}`,
      title: title.trim(),
      subtitle: subtitle.trim(),
      category,
      instructorId: currentUser.id,
      instructorName: currentUser.name,
      priceVND: Number(priceVND),
      originalPriceVND: Math.round(Number(priceVND) * 1.4),
      commissionRate: Number(commissionRate) / 100,
      level: 'Trung cấp',
      rating: 5.0,
      studentsCount: 1,
      totalHours: 8,
      coverVariant: category === 'Tối ưu & Scale Ngân sách' ? 'finance' : 'architecture',
      drmPolicy: {
        encryption: 'AES-256-GCM + Widevine L1 / FairPlay',
        watermarkEnabled: true,
        antiScreenCapture,
        blockContextMenu: true,
        maxDevices: 2,
      },
      outcomes: [
        'Nắm vững kiến thức nền tảng và quy trình triển khai thực tế.',
        'Áp dụng ngay vào dự án doanh nghiệp với bộ tài liệu kèm theo.',
      ],
      lessons: [
        {
          id: `L-${Date.now()}-1`,
          chapter: 'Phần 1: Khởi động & Tổng quan',
          title: 'Bài 1: Giới thiệu lộ trình và kiến trúc khóa học',
          durationSec: 360,
          previewFree: true,
          drmKeyId: `KEY-${Date.now().toString().slice(-4)}`,
          transcript: `Bài giảng mở đầu do giảng viên ${currentUser.name} trực tiếp biên soạn và bảo vệ bản quyền.`,
          slides: [
            {
              heading: title.trim(),
              diagramLabel: 'Kiến thức cốt lõi → Thực hành chuẩn hóa → Đánh giá đầu ra',
              bullets: [
                subtitle.trim(),
                'Video được mã hóa AES-256-GCM và đóng dấu định danh học viên.',
              ],
            },
          ],
          checkpointQuestion: {
            question: 'Mục tiêu chính của bài mở đầu là gì?',
            options: [
              'Nắm rõ cấu trúc lộ trình và phương pháp thực hành',
              'Bỏ qua phần thực hành',
              'Tải video về máy tính cá nhân',
            ],
            correctIndex: 0,
          },
        },
      ],
    };

    onCreateCourse(newCourse);
    setTitle('');
    setSubtitle('');
    setShowNewCourse(false);
    setFeedback(`Đã xuất bản khóa học "${newCourse.title}" với chính sách bảo vệ bản quyền.`);
  };

  const handleAddLessonSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!lessonCourseId || !lessonTitle.trim()) return;
    onAddLesson(
      lessonCourseId,
      lessonTitle.trim(),
      lessonChapter.trim(),
      Number(lessonDuration),
      lessonVideoUrl || undefined,
      lessonVideoName || undefined
    );
    setLessonTitle('');
    setLessonVideoUrl('');
    setLessonVideoName('');
    setFeedback('Đã mã hóa và thêm bài giảng mới vào giáo trình.');
  };

  return (
    <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-8 pb-24 md:pb-12 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <H2TLogo size="xs" />
            <span>Cổng Giảng viên H2T · {currentUser.name}</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white mt-1">
            Quản lý Khóa học & Bảo mật Nội dung Giảng dạy
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setShowNewCourse((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>{showNewCourse ? 'Đóng biểu mẫu' : 'Tạo khóa học mới'}</span>
        </button>
      </div>

      {feedback && (
        <div className="bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 text-emerald-900 dark:text-emerald-200 text-xs font-medium px-4 py-3 rounded-xl">
          {feedback}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Tổng khóa học đang giảng dạy</p>
          <p className="font-mono text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
            {courses.length} khóa
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Tổng học viên đang theo học</p>
          <p className="font-mono text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
            {formatNumberVN(totalStudents)} học viên
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Doanh thu chia sẻ giảng viên (70%)</p>
          <p className="font-mono text-2xl font-bold text-blue-700 dark:text-blue-400 mt-1 tabular-nums">
            {formatVND(instructorRevenue)}
          </p>
        </div>
      </div>

      {/* Create Course Form */}
      {showNewCourse && (
        <form
          onSubmit={handleCreateCourseSubmit}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
        >
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Xuất bản khóa học mới với bảo mật bản quyền
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Tên khóa học
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ví dụ: Chạy Ads Facebook Chuyển đổi & Tối ưu ROAS 2026"
                className="w-full px-3 py-2.5 min-h-[42px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Danh mục
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as Course['category'])}
                className="w-full px-3 py-2.5 min-h-[42px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="Gói Học Chính Thức">Gói Học Chính Thức</option>
                <option value="Creative & Content Ads">Creative & Content Ads</option>
                <option value="Kỹ thuật Pixel & CAPI">Kỹ thuật Pixel & CAPI</option>
                <option value="Tối ưu & Scale Ngân sách">Tối ưu & Scale Ngân sách</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Mô tả ngắn
              </label>
              <input
                type="text"
                required
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="Mô tả giá trị cốt lõi học viên nhận được..."
                className="w-full px-3 py-2.5 min-h-[42px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Học phí niêm yết (VNĐ)
              </label>
              <input
                type="number"
                min={100000}
                step={10000}
                value={priceVND}
                onChange={(e) => setPriceVND(Number(e.target.value))}
                className="w-full px-3 py-2.5 min-h-[42px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Hoa hồng Affiliate (%)
              </label>
              <input
                type="number"
                min={5}
                max={50}
                value={commissionRate}
                onChange={(e) => setCommissionRate(Number(e.target.value))}
                className="w-full px-3 py-2.5 min-h-[42px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={antiScreenCapture}
              onChange={(e) => setAntiScreenCapture(e.target.checked)}
              className="w-4 h-4 accent-blue-700 dark:accent-blue-500"
            />
            <span>Kích hoạt bảo vệ bản quyền (AES-256, Watermark động & Chống quay màn hình)</span>
          </label>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNewCourse(false)}
              className="px-4 py-2 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-lg cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              Xuất bản khóa học
            </button>
          </div>
        </form>
      )}

      {/* Course Portfolio + Add Encrypted Lesson */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
              Danh sách khóa học & Trạng thái bảo mật
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-4 font-medium">Khóa học</th>
                  <th className="py-2.5 px-4 font-medium text-right">Học viên</th>
                  <th className="py-2.5 px-4 font-medium text-right">Học phí</th>
                  <th className="py-2.5 px-4 font-medium">Bảo mật</th>
                  <th className="py-2.5 px-4 font-medium text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {courses.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">{c.title}</p>
                      <p className="text-slate-500 dark:text-slate-400">{c.lessons.length} bài giảng</p>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      {formatNumberVN(c.studentsCount)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                      {formatVND(c.priceVND)}
                    </td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                        <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>AES-256 · {c.drmPolicy.maxDevices} thiết bị</span>
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onOpenClassroom(c.id)}
                        className="text-blue-700 dark:text-blue-400 hover:underline font-semibold cursor-pointer"
                      >
                        Kiểm tra phát
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Upload / Add Encrypted Video Lesson */}
        <form
          onSubmit={handleAddLessonSubmit}
          className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center gap-2">
            <Video className="w-4 h-4 text-blue-700 dark:text-blue-400" aria-hidden="true" />
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
              Thêm bài giảng bảo mật
            </h3>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Chọn khóa học
            </label>
            <select
              value={lessonCourseId}
              onChange={(e) => setLessonCourseId(e.target.value)}
              className="w-full px-3 py-2 min-h-[40px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100"
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Tên chương / phần
            </label>
            <input
              type="text"
              required
              value={lessonChapter}
              onChange={(e) => setLessonChapter(e.target.value)}
              className="w-full px-3 py-2 min-h-[40px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Tiêu đề bài giảng mới
            </label>
            <input
              type="text"
              required
              value={lessonTitle}
              onChange={(e) => setLessonTitle(e.target.value)}
              placeholder="Ví dụ: Bài 4: Tối ưu ngân sách CBO & đọc chỉ số CPA"
              className="w-full px-3 py-2 min-h-[40px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Thời lượng (giây)
            </label>
            <input
              type="number"
              min={60}
              max={7200}
              value={lessonDuration}
              onChange={(e) => setLessonDuration(Number(e.target.value))}
              className="w-full px-3 py-2 min-h-[40px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Tải video bài giảng lên (tùy chọn)
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 hover:bg-blue-100 dark:hover:bg-blue-900/60 text-blue-800 dark:text-blue-300 text-xs font-semibold rounded-lg cursor-pointer">
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{uploadingVideo ? 'Đang tải...' : lessonVideoName ? 'Đổi file video' : 'Chọn file video (MP4/WebM)'}</span>
                <input
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime,video/x-m4v,video/ogg,.mp4,.webm,.mov"
                  className="sr-only"
                  disabled={uploadingVideo}
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    setUploadingVideo(true);
                    setVideoUploadErr(null);
                    try {
                      if (lessonVideoUrl.startsWith('idb://')) {
                        void deleteLessonVideo(lessonVideoUrl);
                      }
                      const saved = await saveLessonVideo(file);
                      setLessonVideoUrl(saved.videoUrl);
                      setLessonVideoName(saved.fileName);
                      if (saved.durationSec) {
                        setLessonDuration(saved.durationSec);
                      }
                    } catch (err) {
                      setVideoUploadErr(
                        err instanceof Error ? err.message : 'Không thể tải video lên.'
                      );
                    } finally {
                      setUploadingVideo(false);
                    }
                  }}
                />
              </label>
              {lessonVideoUrl && (
                <button
                  type="button"
                  onClick={() => {
                    if (lessonVideoUrl.startsWith('idb://')) {
                      void deleteLessonVideo(lessonVideoUrl);
                    }
                    setLessonVideoUrl('');
                    setLessonVideoName('');
                  }}
                  className="text-xs font-semibold text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                >
                  Xóa
                </button>
              )}
            </div>
            {lessonVideoName && (
              <p className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-1 font-mono truncate">
                {lessonVideoName}
              </p>
            )}
            {videoUploadErr && (
              <p className="text-[11px] text-red-600 dark:text-red-400 mt-1">
                {videoUploadErr}
              </p>
            )}
          </div>

          <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg p-3 text-[11px] text-slate-600 dark:text-slate-400 flex items-start gap-2">
            <Lock className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Bài giảng sẽ tự động tạo khóa phiên AES-256-GCM và nhúng watermark người xem.
            </span>
          </div>

          <button
            type="submit"
            className="w-full py-2.5 min-h-[42px] bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold rounded-lg cursor-pointer"
          >
            Mã hóa & Thêm vào giáo trình
          </button>
        </form>
      </div>
    </div>
  );
};
