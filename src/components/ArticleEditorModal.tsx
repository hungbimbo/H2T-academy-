import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Plus, ShieldCheck, Trash2, X } from 'lucide-react';
import { Article, ArticleSection, Course } from '../types';
import { H2TLogo } from './H2TLogo';

interface ArticleEditorModalProps {
  article: Article | null; // null = create new article
  courses: Course[];
  onClose: () => void;
  onSave: (article: Article, isNew: boolean) => void;
  onDelete?: (articleId: string) => void;
}

const ARTICLE_CATEGORIES = [
  'Hạ tầng & Tài khoản Ads',
  'Creative & Content Ads',
  'Kỹ thuật Pixel & CAPI',
  'Tối ưu & Scale Ngân sách',
  'Case Study Thực chiến H2T',
];

function slugifyVN(input: string): string {
  return (
    input
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || `bai-viet-${Date.now()}`
  );
}

function toDateInputValue(iso?: string): string {
  if (!iso) return new Date().toISOString().slice(0, 10);
  return iso.slice(0, 10);
}

export const ArticleEditorModal: React.FC<ArticleEditorModalProps> = ({
  article,
  courses,
  onClose,
  onSave,
  onDelete,
}) => {
  const isNew = article === null;

  const [title, setTitle] = useState(article?.title ?? '');
  const [category, setCategory] = useState(
    article?.category ?? ARTICLE_CATEGORIES[0]
  );
  const [excerpt, setExcerpt] = useState(article?.excerpt ?? '');
  const [readMinutes, setReadMinutes] = useState(article?.readMinutes ?? 5);
  const [publishedDate, setPublishedDate] = useState(
    toDateInputValue(article?.publishedAt)
  );
  const [authorName, setAuthorName] = useState(
    article?.authorName ?? 'Trần Quốc Bảo'
  );
  const [authorRole, setAuthorRole] = useState(
    article?.authorRole ?? 'Giảng viên Trưởng · H2T'
  );
  const [relatedCourseId, setRelatedCourseId] = useState(
    article?.relatedCourseId ?? (courses[0]?.id || '')
  );

  const [sections, setSections] = useState<ArticleSection[]>(
    article?.sections.length
      ? article.sections
      : [
          {
            heading: '1. Nội dung trọng tâm',
            body: '',
            keyPoints: [''],
          },
        ]
  );

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleUpdateSection = (
    idx: number,
    updater: (prev: ArticleSection) => ArticleSection
  ) => {
    setSections((prev) => prev.map((sec, i) => (i === idx ? updater(sec) : sec)));
  };

  const handleMoveSection = (idx: number, direction: -1 | 1) => {
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= sections.length) return;
    setSections((prev) => {
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(targetIdx, 0, item);
      return next;
    });
  };

  const handleAddSection = () => {
    setSections((prev) => [
      ...prev,
      {
        heading: `${prev.length + 1}. Phần nội dung mới`,
        body: '',
        keyPoints: [],
      },
    ]);
  };

  const handleRemoveSection = (idx: number) => {
    if (sections.length <= 1) {
      setErrorMsg('Bài đăng cần có tối thiểu 1 mục nội dung.');
      return;
    }
    setSections((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!title.trim()) {
      setErrorMsg('Vui lòng nhập tiêu đề bài đăng.');
      return;
    }
    if (!excerpt.trim()) {
      setErrorMsg('Vui lòng nhập đoạn tóm tắt ngắn cho bài đăng.');
      return;
    }

    const cleanedSections: ArticleSection[] = sections
      .map((sec) => ({
        heading: sec.heading.trim(),
        body: sec.body.trim(),
        keyPoints: (sec.keyPoints || []).map((k) => k.trim()).filter(Boolean),
      }))
      .filter((sec) => sec.heading || sec.body);

    if (
      cleanedSections.length === 0 ||
      cleanedSections.some((sec) => !sec.heading || !sec.body)
    ) {
      setErrorMsg('Mỗi mục trong bài đăng cần có đầy đủ tiêu đề mục và nội dung.');
      return;
    }

    const publishedIso = publishedDate
      ? new Date(`${publishedDate}T08:00:00.000Z`).toISOString()
      : new Date().toISOString();

    const builtArticle: Article = {
      id: article?.id ?? `ART-${Date.now().toString().slice(-4)}`,
      slug: article?.slug ?? slugifyVN(title.trim()),
      category: category.trim() || ARTICLE_CATEGORIES[0],
      title: title.trim(),
      excerpt: excerpt.trim(),
      readMinutes: Math.max(1, Math.round(Number(readMinutes))),
      publishedAt: publishedIso,
      authorName: authorName.trim() || 'Ban Biên tập H2T',
      authorRole: authorRole.trim() || 'Học viện H2T',
      relatedCourseId: relatedCourseId.trim(),
      sections: cleanedSections,
    };

    onSave(builtArticle, isNew);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 dark:bg-black/80 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="article-editor-title"
    >
      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <H2TLogo size="xs" />
              <span>
                {isNew
                  ? 'Quản trị viên · Tạo bài đăng mới'
                  : `Quản trị viên · Chỉnh sửa bài ${article.id}`}
              </span>
            </div>
            <h2
              id="article-editor-title"
              className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white truncate mt-0.5"
            >
              {isNew ? 'Soạn thảo Bài viết & Cẩm nang H2T' : title || article.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng trình chỉnh sửa bài đăng"
            className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-6 overflow-y-auto flex-1 space-y-6">
          {errorMsg && (
            <div
              role="alert"
              className="px-4 py-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-xs font-medium text-red-800 dark:text-red-200"
            >
              {errorMsg}
            </div>
          )}

          {/* Metadata Fields */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Tiêu đề bài đăng *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ví dụ: Cấu trúc Tài khoản Meta Ads 2026: Tách BM Holdings..."
                className="w-full px-3.5 py-2.5 min-h-[42px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Tóm tắt ngắn hiển thị trên thẻ bài viết *
              </label>
              <textarea
                rows={2}
                required
                value={excerpt}
                onChange={(e) => setExcerpt(e.target.value)}
                placeholder="Mô tả ngắn gọn giá trị chính của bài viết..."
                className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Chuyên mục bài viết
              </label>
              <input
                type="text"
                list="h2t-article-categories"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2.5 min-h-[42px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100"
              />
              <datalist id="h2t-article-categories">
                {ARTICLE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Khóa học gắn ở cuối bài
              </label>
              <select
                value={relatedCourseId}
                onChange={(e) => setRelatedCourseId(e.target.value)}
                className="w-full px-3 py-2.5 min-h-[42px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="">Không gắn khóa học</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Thời gian đọc (phút)
                </label>
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={readMinutes}
                  onChange={(e) => setReadMinutes(Number(e.target.value))}
                  className="w-full px-3 py-2.5 min-h-[42px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Ngày xuất bản
                </label>
                <input
                  type="date"
                  value={publishedDate}
                  onChange={(e) => setPublishedDate(e.target.value)}
                  className="w-full px-3 py-2.5 min-h-[42px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-mono text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Tên tác giả
                </label>
                <input
                  type="text"
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  className="w-full px-3 py-2.5 min-h-[42px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Chức danh
                </label>
                <input
                  type="text"
                  value={authorRole}
                  onChange={(e) => setAuthorRole(e.target.value)}
                  className="w-full px-3 py-2.5 min-h-[42px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
          </div>

          {/* Multi-section Content Editor */}
          <div className="pt-5 border-t border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Nội dung chi tiết theo từng mục ({sections.length} mục)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Mỗi mục gồm tiêu đề phần, đoạn phân tích và các gạch đầu dòng lưu ý quan trọng.
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddSection}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold rounded-lg cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Thêm mục nội dung</span>
              </button>
            </div>

            <div className="space-y-4">
              {sections.map((sec, idx) => (
                <div
                  key={idx}
                  className="border border-slate-200 dark:border-slate-800 rounded-xl p-4 bg-slate-50/70 dark:bg-slate-950/50 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-blue-700 dark:text-blue-400">
                      Mục #{idx + 1}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleMoveSection(idx, -1)}
                        disabled={idx === 0}
                        aria-label="Chuyển mục lên"
                        className="p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white disabled:opacity-30 cursor-pointer"
                      >
                        <ChevronUp className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveSection(idx, 1)}
                        disabled={idx === sections.length - 1}
                        aria-label="Chuyển mục xuống"
                        className="p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white disabled:opacity-30 cursor-pointer"
                      >
                        <ChevronDown className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveSection(idx)}
                        aria-label="Xóa mục nội dung"
                        className="p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Tiêu đề mục *
                    </label>
                    <input
                      type="text"
                      value={sec.heading}
                      onChange={(e) =>
                        handleUpdateSection(idx, (prev) => ({
                          ...prev,
                          heading: e.target.value,
                        }))
                      }
                      placeholder="Ví dụ: 1. Nguyên tắc phân tách tài sản..."
                      className="w-full px-3 py-2 min-h-[38px] bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-900 dark:text-slate-100"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Nội dung phân tích *
                    </label>
                    <textarea
                      rows={3}
                      value={sec.body}
                      onChange={(e) =>
                        handleUpdateSection(idx, (prev) => ({
                          ...prev,
                          body: e.target.value,
                        }))
                      }
                      placeholder="Nhập nội dung chính của mục này..."
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 leading-relaxed"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Các ý chính / Checklist (mỗi dòng là 1 ý)
                    </label>
                    <textarea
                      rows={3}
                      value={(sec.keyPoints || []).join('\n')}
                      onChange={(e) =>
                        handleUpdateSection(idx, (prev) => ({
                          ...prev,
                          keyPoints: e.target.value.split('\n'),
                        }))
                      }
                      placeholder="Mỗi dòng sẽ hiển thị thành một ý chính nổi bật trong bài viết..."
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 leading-relaxed"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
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
                        onDelete(article.id);
                        onClose();
                      }}
                      className="px-3.5 py-2 min-h-[40px] bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-lg cursor-pointer"
                    >
                      Xác nhận xóa bài viết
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
                    <span>Xóa bài đăng</span>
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
              <span>{isNew ? 'Xuất bản bài đăng' : 'Lưu thay đổi bài đăng'}</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
