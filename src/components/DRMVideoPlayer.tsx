import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  EyeOff,
  KeyRound,
  Lock,
  Maximize2,
  Pause,
  Pencil,
  Play,
  RotateCcw,
  ShieldAlert,
  Trash2,
  Upload,
  Video,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  Course,
  Lesson,
  LessonSlide,
  Member,
  SecurityEventLog,
  StudentProgress,
} from '../types';
import {
  createDRMSessionKey,
  decryptLessonManifest,
  encryptLessonManifest,
} from '../utils/drmCrypto';
import { formatDuration } from '../utils/format';
import {
  deleteLessonVideo,
  getLessonVideoBlobUrl,
  isSafeVideoUrl,
  saveLessonVideo,
} from '../utils/mediaStorage';
import { CourseEditorModal } from './CourseEditorModal';
import { H2TLogo, H2T_LOGO_URL } from './H2TLogo';

interface DRMVideoPlayerProps {
  courses: Course[];
  currentUser: Member;
  selectedCourseId: string;
  selectedLessonId?: string;
  progressMap: Record<string, StudentProgress>;
  securityLogs: SecurityEventLog[];
  onSelectCourse: (courseId: string) => void;
  onToggleLessonComplete: (courseId: string, lessonId: string) => void;
  onSaveNote: (courseId: string, lessonId: string, note: string) => void;
  onRecordQuizPass: (courseId: string, lessonId: string) => void;
  onLogSecurityEvent: (
    lessonTitle: string,
    eventType: SecurityEventLog['eventType']
  ) => void;
  onBuyCourse: (course: Course) => void;
  onActivateStudyCode: (code: string) => {
    ok: boolean;
    message: string;
    courseId?: string;
  };
  onOpenLogin?: () => void;
  onSaveCourse?: (course: Course, isNew: boolean) => void;
  onDeleteCourse?: (courseId: string) => void;
}

export const DRMVideoPlayer: React.FC<DRMVideoPlayerProps> = ({
  courses,
  currentUser,
  selectedCourseId,
  selectedLessonId,
  progressMap,
  securityLogs,
  onSelectCourse,
  onToggleLessonComplete,
  onSaveNote,
  onRecordQuizPass,
  onLogSecurityEvent,
  onBuyCourse,
  onActivateStudyCode,
  onOpenLogin,
  onSaveCourse,
  onDeleteCourse,
}) => {
  const canEditLessons =
    (currentUser.role === 'admin' || currentUser.role === 'instructor') &&
    Boolean(onSaveCourse);
  const isGuest = currentUser.role === 'guest';
  const introCourse = courses[0];
  const introLesson = introCourse?.lessons[0];

  const enrolledCourses = useMemo(
    () =>
      courses.filter(
        (c) =>
          currentUser.enrolledCourseIds.includes(c.id) ||
          c.lessons.some((l) => l.previewFree)
      ),
    [courses, currentUser.enrolledCourseIds]
  );

  const activeCourse = isGuest
    ? introCourse || courses[0]
    : courses.find((c) => c.id === selectedCourseId) ||
      enrolledCourses[0] ||
      courses[0];

  const isEnrolled = currentUser.enrolledCourseIds.includes(activeCourse.id);

  const [currentLessonId, setCurrentLessonId] = useState<string>(() => {
    if (isGuest) return introLesson?.id || '';
    if (selectedLessonId) return selectedLessonId;
    return activeCourse.lessons[0]?.id || '';
  });

  useEffect(() => {
    if (isGuest) {
      if (introLesson && currentLessonId !== introLesson.id) {
        setCurrentLessonId(introLesson.id);
      }
      return;
    }
    if (selectedLessonId && activeCourse.lessons.some((l) => l.id === selectedLessonId)) {
      setCurrentLessonId(selectedLessonId);
    } else if (!activeCourse.lessons.some((l) => l.id === currentLessonId)) {
      setCurrentLessonId(activeCourse.lessons[0]?.id || '');
    }
  }, [isGuest, introLesson, activeCourse, selectedLessonId, currentLessonId]);

  const activeLesson: Lesson = isGuest
    ? introLesson || activeCourse.lessons[0]
    : activeCourse.lessons.find((l) => l.id === currentLessonId) ||
      activeCourse.lessons[0];

  const hasAccessToLesson = isGuest
    ? Boolean(introLesson && activeLesson?.id === introLesson.id)
    : isEnrolled || activeLesson.previewFree;

  const totalSystemVideos = useMemo(
    () => courses.reduce((sum, c) => sum + c.lessons.length, 0),
    [courses]
  );
  const lockedVideosForGuest = Math.max(0, totalSystemVideos - (introLesson ? 1 : 0));
  const visibleSidebarLessons = isGuest
    ? introLesson
      ? [introLesson]
      : []
    : activeCourse.lessons;

  // DRM Crypto & Playback State
  const [drmFingerprint, setDrmFingerprint] = useState<string>('Đang cấp khóa...');
  const [decryptedSlides, setDecryptedSlides] = useState<LessonSlide[]>([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTimeSec, setCurrentTimeSec] = useState(0);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [quality, setQuality] = useState<'1080p' | '720p'>('1080p');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [securityLockReason, setSecurityLockReason] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'notes' | 'quiz' | 'analytics'>('notes');
  const [selectedQuizOption, setSelectedQuizOption] = useState<number | null>(null);
  const [quizFeedback, setQuizFeedback] = useState<string | null>(null);
  const [showCertificate, setShowCertificate] = useState(false);
  const [studyCodeInput, setStudyCodeInput] = useState('');
  const [studyCodeStatus, setStudyCodeStatus] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const sessionKeyRef = useRef<CryptoKey | null>(null);
  const lastSlideIdxRef = useRef<number>(-1);
  const h2tLogoImgRef = useRef<HTMLImageElement | null>(null);
  const [logoLoadedTick, setLogoLoadedTick] = useState(0);
  const [resolvedVideoUrl, setResolvedVideoUrl] = useState<string | null>(null);
  const [videoLoadError, setVideoLoadError] = useState<string | null>(null);

  // Inline Lesson & Video Editor state (Admin / Instructor only)
  const [showLessonEditor, setShowLessonEditor] = useState(false);
  const [showCourseEditorModal, setShowCourseEditorModal] = useState(false);
  const [editTitle, setEditTitle] = useState(activeLesson.title);
  const [editChapter, setEditChapter] = useState(activeLesson.chapter);
  const [editDurationSec, setEditDurationSec] = useState(activeLesson.durationSec);
  const [editTranscript, setEditTranscript] = useState(activeLesson.transcript);
  const [editPreviewFree, setEditPreviewFree] = useState(activeLesson.previewFree);
  const [editVideoUrl, setEditVideoUrl] = useState(activeLesson.videoUrl || '');
  const [editVideoFileName, setEditVideoFileName] = useState(activeLesson.videoFileName || '');
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [editorFeedback, setEditorFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (typeof Image === 'undefined') return;
    const img = new Image();
    img.src = H2T_LOGO_URL;
    img.onload = () => {
      h2tLogoImgRef.current = img;
      setLogoLoadedTick((t) => t + 1);
    };
  }, []);

  const courseProgress: StudentProgress = progressMap[activeCourse.id] || {
    courseId: activeCourse.id,
    completedLessonIds: [],
    studyMinutesByDay: [10, 20, 15, 30, 25, 40, 35],
    notes: {},
    quizScores: {},
  };

  // Ordered chapters for sequential unlocking (must finish Part 1 before Part 2+)
  const orderedChapters = useMemo(() => {
    const seen: string[] = [];
    for (const l of activeCourse.lessons) {
      if (!seen.includes(l.chapter)) {
        seen.push(l.chapter);
      }
    }
    return seen;
  }, [activeCourse.lessons]);

  const getPrerequisiteInfo = useCallback(
    (lesson: Lesson) => {
      const chapterIdx = orderedChapters.indexOf(lesson.chapter);
      if (chapterIdx <= 0) {
        return { unlocked: true, blockingChapter: '', firstIncompleteLessonId: '' };
      }
      const priorLessons = activeCourse.lessons.filter((l) => {
        const idx = orderedChapters.indexOf(l.chapter);
        return idx >= 0 && idx < chapterIdx;
      });
      const firstIncomplete = priorLessons.find(
        (l) => !courseProgress.completedLessonIds.includes(l.id)
      );
      if (!firstIncomplete) {
        return { unlocked: true, blockingChapter: '', firstIncompleteLessonId: '' };
      }
      return {
        unlocked: false,
        blockingChapter: firstIncomplete.chapter,
        firstIncompleteLessonId: firstIncomplete.id,
      };
    },
    [orderedChapters, activeCourse.lessons, courseProgress.completedLessonIds]
  );

  const activePrereq = getPrerequisiteInfo(activeLesson);
  const isPrerequisiteLocked = hasAccessToLesson && !activePrereq.unlocked;

  const [noteDraft, setNoteDraft] = useState(
    courseProgress.notes[activeLesson.id] || ''
  );

  useEffect(() => {
    setNoteDraft(courseProgress.notes[activeLesson.id] || '');
    setSelectedQuizOption(null);
    setQuizFeedback(null);
    setCurrentTimeSec(0);
    setIsPlaying(false);
    setEditorFeedback(null);
  }, [activeLesson.id, activeCourse.id]);

  useEffect(() => {
    setEditTitle(activeLesson.title);
    setEditChapter(activeLesson.chapter);
    setEditDurationSec(activeLesson.durationSec);
    setEditTranscript(activeLesson.transcript);
    setEditPreviewFree(activeLesson.previewFree);
    setEditVideoUrl(activeLesson.videoUrl || '');
    setEditVideoFileName(activeLesson.videoFileName || '');
  }, [
    activeLesson.id,
    activeLesson.title,
    activeLesson.chapter,
    activeLesson.durationSec,
    activeLesson.transcript,
    activeLesson.previewFree,
    activeLesson.videoUrl,
    activeLesson.videoFileName,
    activeCourse.id,
  ]);

  // Resolve uploaded IndexedDB video or safe external video URL
  useEffect(() => {
    let active = true;
    let objectUrlToRevoke: string | null = null;
    setVideoLoadError(null);

    if (!activeLesson.videoUrl || !hasAccessToLesson) {
      setResolvedVideoUrl(null);
      return;
    }

    getLessonVideoBlobUrl(activeLesson.videoUrl)
      .then((url) => {
        if (!active) {
          if (url && url.startsWith('blob:')) URL.revokeObjectURL(url);
          return;
        }
        if (url && url.startsWith('blob:')) {
          objectUrlToRevoke = url;
        }
        setResolvedVideoUrl(url);
        if (!url) {
          setVideoLoadError('Không tìm thấy tệp video trên trình duyệt này. Vui lòng tải lại video.');
        }
      })
      .catch(() => {
        if (active) {
          setResolvedVideoUrl(null);
          setVideoLoadError('Không thể tải nguồn video bài giảng.');
        }
      });

    return () => {
      active = false;
      if (objectUrlToRevoke) {
        URL.revokeObjectURL(objectUrlToRevoke);
      }
    };
  }, [activeLesson.videoUrl, activeLesson.id, hasAccessToLesson]);

  // Sync HTML5 video element with custom DRM controls
  useEffect(() => {
    const vid = videoRef.current;
    if (!vid || !resolvedVideoUrl) return;
    vid.playbackRate = playbackRate;
    vid.muted = !soundEnabled;
    if (isPlaying && !securityLockReason && hasAccessToLesson && !isPrerequisiteLocked) {
      vid.play().catch(() => {
        setIsPlaying(false);
      });
    } else {
      vid.pause();
    }
  }, [
    isPlaying,
    playbackRate,
    soundEnabled,
    securityLockReason,
    resolvedVideoUrl,
    hasAccessToLesson,
    isPrerequisiteLocked,
  ]);

  // Ephemeral AES-256-GCM key generation & decryption pipeline
  useEffect(() => {
    let cancelled = false;
    async function initDrmStream() {
      if (!hasAccessToLesson) {
        setDecryptedSlides([]);
        setDrmFingerprint('KHOA-BAO-MAT');
        return;
      }
      const key = await createDRMSessionKey();
      sessionKeyRef.current = key;
      const packet = await encryptLessonManifest(
        key,
        activeLesson.drmKeyId,
        activeLesson.slides,
        currentUser.email
      );
      const slides = await decryptLessonManifest(key, packet);
      if (!cancelled) {
        setDrmFingerprint(packet.sessionFingerprint);
        setDecryptedSlides(slides);
      }
    }
    initDrmStream();
    return () => {
      cancelled = true;
    };
  }, [activeLesson.id, activeLesson.drmKeyId, currentUser.email, hasAccessToLesson]);

  // Subtle Web Audio cue when transitioning slides (no external audio URLs)
  const playTransitionChime = useCallback(() => {
    if (!soundEnabled || typeof window === 'undefined') return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(528, ctx.currentTime);
      gain.gain.setValueAtTime(0.03, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.2);
    } catch {
      // Ignore autoplay audio restrictions
    }
  }, [soundEnabled]);

  // Playback timer (only for Canvas Slide mode when no uploaded/external video is attached)
  useEffect(() => {
    if (resolvedVideoUrl) return;
    if (!isPlaying || securityLockReason || !hasAccessToLesson) return;
    const interval = window.setInterval(() => {
      setCurrentTimeSec((prev) => {
        const next = prev + 0.25 * playbackRate;
        if (next >= activeLesson.durationSec) {
          setIsPlaying(false);
          return activeLesson.durationSec;
        }
        return next;
      });
    }, 250);
    return () => window.clearInterval(interval);
  }, [
    resolvedVideoUrl,
    isPlaying,
    playbackRate,
    activeLesson.durationSec,
    securityLockReason,
    hasAccessToLesson,
  ]);

  // Anti-screen-recording, focus loss, PrintScreen, and DevTools shortcut defense
  useEffect(() => {
    if (!hasAccessToLesson) return;

    const triggerLock = (
      reason: string,
      eventType: SecurityEventLog['eventType']
    ) => {
      setIsPlaying(false);
      setSecurityLockReason(reason);
      onLogSecurityEvent(activeLesson.title, eventType);
    };

    const handleVisibility = () => {
      if (document.hidden) {
        triggerLock(
          'Phát hiện chuyển tab hoặc thu nhỏ cửa sổ. Video tạm khóa để chống quay màn hình.',
          'focus_loss'
        );
      }
    };

    const handleBlur = () => {
      if (isPlaying) {
        triggerLock(
          'Cửa sổ trình duyệt mất tiêu điểm (nghi vấn phần mềm ghi hình). Đã tạm ẩn khung hình bảo vệ.',
          'focus_loss'
        );
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const isCaptureShortcut =
        e.key === 'PrintScreen' ||
        e.key === 'F12' ||
        ((e.ctrlKey || e.metaKey) && ['s', 'u', 'p'].includes(key)) ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && ['i', 'j', 'c', 's', '3', '4', '5'].includes(key));

      if (isCaptureShortcut) {
        e.preventDefault();
        triggerLock(
          'Phát hiện tổ hợp phím chụp/quay màn hình hoặc kiểm tra mã nguồn. Nội dung được bảo vệ bản quyền.',
          'shortcut_blocked'
        );
      }
    };

    // Intercept browser getDisplayMedia while DRM lesson is mounted
    const mediaDevices = navigator.mediaDevices;
    const hasGetDisplayMedia =
      Boolean(mediaDevices) && typeof mediaDevices.getDisplayMedia === 'function';
    const originalGetDisplayMedia = hasGetDisplayMedia
      ? mediaDevices.getDisplayMedia.bind(mediaDevices)
      : null;

    if (mediaDevices && originalGetDisplayMedia) {
      mediaDevices.getDisplayMedia = async () => {
        triggerLock(
          'Chính sách bảo mật cấm chia sẻ hoặc quay màn hình trình duyệt trong khi phát bài giảng.',
          'screen_capture_blocked'
        );
        throw new DOMException('DRM Policy: Screen capture blocked', 'NotAllowedError');
      };
    }

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('blur', handleBlur);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyDown);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyDown);
      if (mediaDevices && originalGetDisplayMedia) {
        mediaDevices.getDisplayMedia = originalGetDisplayMedia;
      }
    };
  }, [hasAccessToLesson, isPlaying, activeLesson.title, onLogSecurityEvent]);

  // Render encrypted lesson stream onto HTML5 Canvas (zero downloadable <video> source!)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = 960;
    const height = 540;
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;

    const slides = decryptedSlides.length > 0 ? decryptedSlides : activeLesson.slides;
    const progressRatio = activeLesson.durationSec > 0 ? currentTimeSec / activeLesson.durationSec : 0;
    const slideIdx = Math.min(
      slides.length - 1,
      Math.floor(progressRatio * slides.length)
    );

    if (isPlaying && lastSlideIdxRef.current !== -1 && lastSlideIdxRef.current !== slideIdx) {
      playTransitionChime();
    }
    lastSlideIdxRef.current = slideIdx;

    const slide = slides[slideIdx] || {
      heading: activeLesson.title,
      diagramLabel: activeCourse.title,
      bullets: [activeLesson.transcript],
    };

    // Background slate canvas
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, width, height);

    // Subtle grid lines
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 0; x < width; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 0; y < height; y += 48) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    // Header strip inside video stream
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(40, 32, width - 80, 44);
    ctx.fillStyle = '#93C5FD';
    ctx.font = '600 13px "JetBrains Mono", monospace';
    ctx.fillText(
      `H2T STREAM · ${quality} · ${activeLesson.drmKeyId} · SLIDE ${slideIdx + 1}/${slides.length}`,
      56,
      59
    );

    // Synchronized H2T Brand Logo stamp inside top-right of video stream
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(width - 122, 38, 72, 32);
    if (h2tLogoImgRef.current) {
      const img = h2tLogoImgRef.current;
      const cropX = img.naturalWidth * 0.14;
      const cropY = img.naturalHeight * 0.16;
      const cropW = img.naturalWidth * 0.72;
      const cropH = img.naturalHeight * 0.68;
      ctx.drawImage(img, cropX, cropY, cropW, cropH, width - 118, 41, 64, 26);
    } else {
      ctx.fillStyle = '#0F2D52';
      ctx.font = '800 16px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('H2T', width - 104, 60);
    }

    // Slide Title
    ctx.fillStyle = '#F8FAFC';
    ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(slide.heading, 40, 125);

    // Architecture / Flow Diagram bar
    ctx.fillStyle = 'rgba(29, 78, 216, 0.22)';
    ctx.strokeStyle = '#3B82F6';
    ctx.lineWidth = 1.5;
    ctx.fillRect(40, 148, width - 80, 46);
    ctx.strokeRect(40, 148, width - 80, 46);
    ctx.fillStyle = '#DBEAFE';
    ctx.font = '500 15px "JetBrains Mono", monospace';
    ctx.fillText(slide.diagramLabel, 56, 177);

    // Bullet points
    ctx.font = '400 18px "Be Vietnam Pro", sans-serif';
    let yCursor = 236;
    slide.bullets.forEach((b, i) => {
      ctx.fillStyle = '#60A5FA';
      ctx.fillText(`0${i + 1}.`, 40, yCursor);
      ctx.fillStyle = '#E2E8F0';
      // Simple word wrap
      const words = b.split(' ');
      let line = '';
      let xStart = 84;
      for (const w of words) {
        const test = line + w + ' ';
        if (ctx.measureText(test).width > width - 130) {
          ctx.fillText(line.trim(), xStart, yCursor);
          line = w + ' ';
          yCursor += 28;
        } else {
          line = test;
        }
      }
      if (line.trim()) {
        ctx.fillText(line.trim(), xStart, yCursor);
      }
      yCursor += 38;
    });

    // Optional Code Snippet Box
    if (slide.codeSnippet) {
      ctx.fillStyle = '#020617';
      ctx.strokeStyle = '#334155';
      ctx.fillRect(40, Math.max(yCursor, 355), width - 80, 128);
      ctx.strokeRect(40, Math.max(yCursor, 355), width - 80, 128);
      ctx.fillStyle = '#93C5FD';
      ctx.font = '400 13px "JetBrains Mono", monospace';
      const codeLines = slide.codeSnippet.split('\n');
      codeLines.forEach((cl, idx) => {
        ctx.fillText(cl, 58, Math.max(yCursor, 355) + 28 + idx * 21);
      });
    }

    // Dynamic Forensic Watermark baked directly into canvas pixels
    if (activeCourse.drmPolicy.watermarkEnabled) {
      const tick = Math.floor(currentTimeSec / 3);
      const wmX = 80 + ((tick * 173) % 480);
      const wmY = 95 + ((tick * 109) % 370);
      ctx.save();
      ctx.translate(wmX, wmY);
      ctx.rotate(-0.12);
      ctx.fillStyle = 'rgba(248, 250, 252, 0.20)';
      ctx.font = '500 13px "JetBrains Mono", monospace';
      ctx.fillText(
        `H2T · ${currentUser.email} · ${currentUser.id} · ${drmFingerprint}`,
        0,
        0
      );
      ctx.restore();
    }
  }, [
    decryptedSlides,
    activeLesson,
    activeCourse,
    currentTimeSec,
    isPlaying,
    quality,
    currentUser.email,
    currentUser.id,
    drmFingerprint,
    playTransitionChime,
    logoLoadedTick,
  ]);

  const handleToggleFullscreen = () => {
    const el = stageContainerRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      el.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const completedCount = courseProgress.completedLessonIds.length;
  const totalLessons = activeCourse.lessons.length;
  const completionPct =
    totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0;

  return (
    <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-8 pb-24 md:pb-12 space-y-6">
      {/* Top Classroom Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <H2TLogo size="xs" />
            <span>
              {isGuest
                ? 'Bài 1'
                : `Phòng học - Học Viên : ${currentUser.name}`}
            </span>
          </div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
            {isGuest ? 'Học Thử Miễn Phí' : activeCourse.title}
          </h1>
        </div>

        <div className="flex items-center gap-3">
          {isGuest ? (
            onOpenLogin && (
              <button
                type="button"
                onClick={onOpenLogin}
                className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap"
              >
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Đăng nhập để mở toàn bộ video</span>
              </button>
            )
          ) : (
            <select
              aria-label="Chọn khóa học"
              value={activeCourse.id}
              onChange={(e) => onSelectCourse(e.target.value)}
              className="px-3 py-2 min-h-[40px] bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-700 dark:focus:border-blue-500 max-w-[260px]"
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {currentUser.enrolledCourseIds.includes(c.id) ? '✓ ' : ''}
                  {c.title}
                </option>
              ))}
            </select>
          )}

          {!isGuest && completionPct >= 100 && (
            <button
              type="button"
              onClick={() => setShowCertificate(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap"
            >
              <Award className="w-4 h-4" aria-hidden="true" />
              <span>Xem chứng chỉ</span>
            </button>
          )}
        </div>
      </div>

      {/* Study Access Code Activation Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!studyCodeInput.trim()) return;
          const res = onActivateStudyCode(studyCodeInput.trim().toUpperCase());
          setStudyCodeStatus({ ok: res.ok, message: res.message });
          if (res.ok && res.courseId) {
            onSelectCourse(res.courseId);
            setStudyCodeInput('');
          }
        }}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      >
        <div className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
          <KeyRound className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" aria-hidden="true" />
          <span>
            Nhập <strong>Mã học</strong> được cấp trong Email để mở khóa và vào lớp:
          </span>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={studyCodeInput}
            onChange={(e) => setStudyCodeInput(e.target.value)}
            placeholder="Ví dụ: HOC-MT01-8421"
            className="px-3 py-1.5 min-h-[36px] bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono uppercase text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-700 dark:focus:border-blue-500 w-44"
          />
          <button
            type="submit"
            className="px-3.5 py-1.5 min-h-[36px] bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap"
          >
            Kích hoạt mã học
          </button>
        </div>
      </form>
      {studyCodeStatus && (
        <p
          className={`text-xs px-4 py-2.5 rounded-lg border ${
            studyCodeStatus.ok
              ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800/70 text-emerald-900 dark:text-emerald-200'
              : 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800/70 text-amber-900 dark:text-amber-200'
          }`}
        >
          {studyCodeStatus.message}
        </p>
      )}

      {/* Main Two-Zone Classroom Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left/Top Stage: DRM Video Player */}
        <div className="lg:col-span-8 space-y-4">
          <div
            ref={stageContainerRef}
            onContextMenu={(e) => {
              e.preventDefault();
              onLogSecurityEvent(activeLesson.title, 'context_menu_blocked');
            }}
            onDragStart={(e) => e.preventDefault()}
            className="drm-protected bg-slate-950 rounded-xl border border-slate-800 overflow-hidden"
          >
            {/* Admin/Instructor quick edit bar (technical DRM text hidden from player header) */}
            {canEditLessons && (
              <div className="px-4 py-2 bg-slate-900 border-b border-slate-800 flex items-center justify-end text-xs text-slate-300">
                <button
                  type="button"
                  onClick={() => setShowLessonEditor((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 text-[11px] font-semibold rounded-md cursor-pointer"
                >
                  <Pencil className="w-3 h-3" aria-hidden="true" />
                  <span>{showLessonEditor ? 'Đóng chỉnh sửa' : 'Chỉnh sửa & Up video'}</span>
                </button>
              </div>
            )}

            {/* Canvas Video Viewport */}
            <div className="relative aspect-video bg-slate-950">
              {!hasAccessToLesson ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-slate-900 text-white">
                  <Lock className="w-10 h-10 text-blue-400 mb-3" aria-hidden="true" />
                  <h2 className="font-display text-lg font-bold">
                    Nội dung được bảo vệ bản quyền
                  </h2>
                  <p className="text-sm text-slate-300 mt-1 max-w-md">
                    Bài giảng này dành riêng cho học viên đã đăng ký khóa học. Đăng ký để mở khóa toàn bộ video HD và tài liệu.
                  </p>
                  <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => onBuyCourse(activeCourse)}
                      className="px-5 py-2.5 min-h-[42px] bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-lg cursor-pointer"
                    >
                      Đăng ký khóa học ngay
                    </button>
                    {currentUser.role === 'guest' && onOpenLogin && (
                      <button
                        type="button"
                        onClick={onOpenLogin}
                        className="px-5 py-2.5 min-h-[42px] bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white text-sm font-semibold rounded-lg cursor-pointer"
                      >
                        Đã có tài khoản? Đăng nhập
                      </button>
                    )}
                  </div>
                </div>
              ) : isPrerequisiteLocked ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-slate-900 text-white">
                  <Lock className="w-10 h-10 text-amber-400 mb-3" aria-hidden="true" />
                  <h2 className="font-display text-lg font-bold">
                    Cần học hết Phần 1 để mở khóa bài giảng tiếp theo
                  </h2>
                  <p className="text-sm text-slate-300 mt-1.5 max-w-md">
                    Theo lộ trình đào tạo tuần tự, bạn cần hoàn thành toàn bộ bài giảng trong{' '}
                    <strong className="text-white">{activePrereq.blockingChapter}</strong> trước khi chuyển sang phần này.
                  </p>
                  {activePrereq.firstIncompleteLessonId && (
                    <button
                      type="button"
                      onClick={() => {
                        setSecurityLockReason(null);
                        setCurrentLessonId(activePrereq.firstIncompleteLessonId);
                      }}
                      className="mt-5 px-5 py-2.5 min-h-[42px] bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-lg cursor-pointer"
                    >
                      Quay lại hoàn thành Phần 1
                    </button>
                  )}
                </div>
              ) : (
                <>
                  {resolvedVideoUrl ? (
                    <div className="relative w-full h-full bg-black">
                      <video
                        ref={videoRef}
                        src={resolvedVideoUrl}
                        playsInline
                        controlsList="nodownload noplaybackrate"
                        disablePictureInPicture
                        onContextMenu={(e) => {
                          e.preventDefault();
                          onLogSecurityEvent(activeLesson.title, 'context_menu_blocked');
                        }}
                        onTimeUpdate={(e) => setCurrentTimeSec(e.currentTarget.currentTime)}
                        onLoadedMetadata={(e) => {
                          const dur = Math.round(e.currentTarget.duration);
                          if (Number.isFinite(dur) && dur > 0 && canEditLessons && dur !== activeLesson.durationSec && onSaveCourse) {
                            setEditDurationSec(dur);
                          }
                        }}
                        onEnded={() => setIsPlaying(false)}
                        onClick={() => {
                          setSecurityLockReason(null);
                          setIsPlaying((p) => !p);
                        }}
                        className={`w-full h-full object-contain transition-all duration-150 ${
                          securityLockReason ? 'blur-xl opacity-30' : ''
                        }`}
                      />
                      {activeCourse.drmPolicy.watermarkEnabled && !securityLockReason && (
                        <div
                          aria-hidden="true"
                          style={{
                            top: `${15 + ((Math.floor(currentTimeSec / 3) * 19) % 62)}%`,
                            left: `${10 + ((Math.floor(currentTimeSec / 3) * 23) % 45)}%`,
                          }}
                          className="pointer-events-none select-none absolute font-mono text-[11px] sm:text-xs text-white/25 -rotate-6 whitespace-nowrap transition-all duration-700"
                        >
                          H2T · {currentUser.email} · {currentUser.id} · {drmFingerprint}
                        </div>
                      )}
                    </div>
                  ) : (
                    <canvas
                      ref={canvasRef}
                      className={`w-full h-full block transition-all duration-150 ${
                        securityLockReason ? 'blur-xl opacity-30' : ''
                      }`}
                    />
                  )}

                  {videoLoadError && !resolvedVideoUrl && (
                    <div className="absolute top-3 left-3 right-3 bg-amber-950/90 border border-amber-700/70 text-amber-200 text-xs px-3 py-2 rounded-lg">
                      {videoLoadError}
                    </div>
                  )}

                  {securityLockReason && (
                    <div className="absolute inset-0 bg-slate-950/85 flex flex-col items-center justify-center p-6 text-center text-white">
                      <ShieldAlert className="w-11 h-11 text-amber-400 mb-3" aria-hidden="true" />
                      <h3 className="font-display text-lg font-bold">
                        Tạm khóa khung hình theo chính sách bảo mật
                      </h3>
                      <p className="text-sm text-slate-300 mt-1.5 max-w-md">
                        {securityLockReason}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setSecurityLockReason(null);
                          setIsPlaying(true);
                        }}
                        className="mt-5 px-5 py-2.5 min-h-[42px] bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-lg cursor-pointer"
                      >
                        Xác nhận & Tiếp tục phát
                      </button>
                    </div>
                  )}

                  {!isPlaying && !securityLockReason && currentTimeSec === 0 && (
                    <button
                      type="button"
                      onClick={() => setIsPlaying(true)}
                      aria-label="Phát bài giảng"
                      className="absolute inset-0 flex items-center justify-center bg-slate-950/35 hover:bg-slate-950/25 transition-colors cursor-pointer"
                    >
                      <span className="w-16 h-16 rounded-full bg-blue-700 text-white flex items-center justify-center shadow-lg">
                        <Play className="w-7 h-7 ml-0.5" />
                      </span>
                    </button>
                  )}
                </>
              )}
            </div>

            {/* Custom Transport Controls (zero native download controls) */}
            {hasAccessToLesson && !isPrerequisiteLocked && (
              <div className="px-4 py-3 bg-slate-900 border-t border-slate-800 space-y-2.5 text-slate-200">
                <input
                  type="range"
                  min={0}
                  max={
                    resolvedVideoUrl && videoRef.current?.duration && Number.isFinite(videoRef.current.duration)
                      ? Math.max(1, Math.round(videoRef.current.duration))
                      : activeLesson.durationSec
                  }
                  value={currentTimeSec}
                  onChange={(e) => {
                    const nextSec = Number(e.target.value);
                    setCurrentTimeSec(nextSec);
                    if (videoRef.current) {
                      videoRef.current.currentTime = nextSec;
                    }
                  }}
                  aria-label="Thanh thời lượng bài giảng"
                  className="w-full accent-blue-600 cursor-pointer"
                />

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSecurityLockReason(null);
                        setIsPlaying((p) => !p);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] bg-blue-700 hover:bg-blue-600 text-white text-xs font-semibold rounded-md cursor-pointer"
                    >
                      {isPlaying ? (
                        <>
                          <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Tạm dừng</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Phát</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setCurrentTimeSec(0);
                        if (videoRef.current) {
                          videoRef.current.currentTime = 0;
                        }
                      }}
                      aria-label="Phát lại từ đầu"
                      className="p-2 text-slate-300 hover:text-white rounded-md cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>

                    <span className="font-mono text-xs text-slate-300 tabular-nums">
                      {formatDuration(currentTimeSec)} /{' '}
                      {formatDuration(
                        resolvedVideoUrl && videoRef.current?.duration && Number.isFinite(videoRef.current.duration)
                          ? Math.round(videoRef.current.duration)
                          : activeLesson.durationSec
                      )}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSoundEnabled((s) => !s)}
                      aria-label={soundEnabled ? 'Tắt âm báo chuyển slide' : 'Bật âm báo chuyển slide'}
                      className="p-2 text-slate-300 hover:text-white rounded-md cursor-pointer"
                    >
                      {soundEnabled ? (
                        <Volume2 className="w-4 h-4" />
                      ) : (
                        <VolumeX className="w-4 h-4" />
                      )}
                    </button>

                    <select
                      aria-label="Tốc độ phát"
                      value={playbackRate}
                      onChange={(e) => setPlaybackRate(Number(e.target.value))}
                      className="bg-slate-800 border border-slate-700 text-xs font-mono text-slate-200 rounded px-2 py-1.5"
                    >
                      <option value={0.75}>0.75x</option>
                      <option value={1}>1.0x</option>
                      <option value={1.25}>1.25x</option>
                      <option value={1.5}>1.5x</option>
                      <option value={2}>2.0x</option>
                    </select>

                    <select
                      aria-label="Độ phân giải"
                      value={quality}
                      onChange={(e) => setQuality(e.target.value as '1080p' | '720p')}
                      className="bg-slate-800 border border-slate-700 text-xs font-mono text-slate-200 rounded px-2 py-1.5"
                    >
                      <option value="1080p">1080p HD</option>
                      <option value="720p">720p</option>
                    </select>

                    <button
                      type="button"
                      onClick={handleToggleFullscreen}
                      aria-label="Toàn màn hình"
                      className="p-2 text-slate-300 hover:text-white rounded-md cursor-pointer"
                    >
                      <Maximize2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Inline Admin / Instructor Video Upload & Lesson Editor */}
          {canEditLessons && showLessonEditor && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!onSaveCourse) return;
                if (!editTitle.trim() || !editChapter.trim()) {
                  setEditorFeedback({
                    ok: false,
                    text: 'Vui lòng nhập đầy đủ Tên chương và Tiêu đề bài giảng.',
                  });
                  return;
                }
                if (editVideoUrl.trim() && !isSafeVideoUrl(editVideoUrl)) {
                  setEditorFeedback({
                    ok: false,
                    text: 'Đường dẫn video phải là tệp đã tải lên hoặc liên kết https:// hợp lệ.',
                  });
                  return;
                }
                const updatedLessons = activeCourse.lessons.map((l) =>
                  l.id === activeLesson.id
                    ? {
                        ...l,
                        title: editTitle.trim(),
                        chapter: editChapter.trim(),
                        durationSec: Math.max(10, Math.round(Number(editDurationSec) || 60)),
                        transcript: editTranscript.trim(),
                        previewFree: editPreviewFree,
                        videoUrl: editVideoUrl.trim() || undefined,
                        videoFileName: editVideoFileName.trim() || undefined,
                      }
                    : l
                );
                onSaveCourse({ ...activeCourse, lessons: updatedLessons }, false);
                setEditorFeedback({
                  ok: true,
                  text: 'Đã lưu chỉnh sửa bài giảng & video vào khóa học.',
                });
              }}
              className="bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-800/70 rounded-xl p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200 dark:border-amber-800/60 pb-3">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                  <Video className="w-4 h-4 text-blue-700 dark:text-blue-400" aria-hidden="true" />
                  <span>Chỉnh sửa bài giảng &amp; Tải video lên</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowCourseEditorModal(true)}
                    className="px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    Sửa toàn bộ giáo trình
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowLessonEditor(false)}
                    aria-label="Đóng trình chỉnh sửa video"
                    className="p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white rounded-lg cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Tên chương / phần *
                  </label>
                  <input
                    type="text"
                    required
                    value={editChapter}
                    onChange={(e) => setEditChapter(e.target.value)}
                    className="w-full px-3 py-2 min-h-[38px] bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2 items-end">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Thời lượng (giây)
                    </label>
                    <input
                      type="number"
                      min={10}
                      max={14400}
                      value={editDurationSec}
                      onChange={(e) => setEditDurationSec(Number(e.target.value))}
                      className="w-full px-3 py-2 min-h-[38px] bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <label className="flex items-center gap-2 min-h-[38px] px-2.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-800 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editPreviewFree}
                      onChange={(e) => setEditPreviewFree(e.target.checked)}
                      className="w-4 h-4 accent-blue-700 dark:accent-blue-500"
                    />
                    <span className="truncate">Học thử</span>
                  </label>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Tiêu đề bài giảng *
                  </label>
                  <input
                    type="text"
                    required
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="w-full px-3 py-2 min-h-[38px] bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="sm:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      Tệp video bài giảng (MP4, WebM, MOV tối đa 250 MB)
                    </span>
                    <div className="flex items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[36px] bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold rounded-lg cursor-pointer">
                        <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>
                          {uploadingVideo
                            ? 'Đang tải video...'
                            : editVideoUrl
                            ? 'Đổi video khác'
                            : 'Tải video lên từ máy'}
                        </span>
                        <input
                          type="file"
                          accept="video/mp4,video/webm,video/quicktime,video/x-m4v,video/ogg,.mp4,.webm,.mov"
                          className="sr-only"
                          disabled={uploadingVideo}
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            e.target.value = '';
                            if (!file || !onSaveCourse) return;
                            setUploadingVideo(true);
                            setEditorFeedback(null);
                            try {
                              const oldUrl = editVideoUrl;
                              const saved = await saveLessonVideo(file);
                              if (oldUrl && oldUrl.startsWith('idb://')) {
                                void deleteLessonVideo(oldUrl);
                              }
                              const nextDur = saved.durationSec ?? editDurationSec;
                              setEditVideoUrl(saved.videoUrl);
                              setEditVideoFileName(saved.fileName);
                              setEditDurationSec(nextDur);

                              const updatedLessons = activeCourse.lessons.map((l) =>
                                l.id === activeLesson.id
                                  ? {
                                      ...l,
                                      title: editTitle.trim() || l.title,
                                      chapter: editChapter.trim() || l.chapter,
                                      durationSec: nextDur,
                                      transcript: editTranscript.trim(),
                                      previewFree: editPreviewFree,
                                      videoUrl: saved.videoUrl,
                                      videoFileName: saved.fileName,
                                    }
                                  : l
                              );
                              onSaveCourse({ ...activeCourse, lessons: updatedLessons }, false);
                              setEditorFeedback({
                                ok: true,
                                text: `Đã tải lên video "${saved.fileName}" và áp dụng ngay cho bài giảng.`,
                              });
                            } catch (err) {
                              setEditorFeedback({
                                ok: false,
                                text:
                                  err instanceof Error
                                    ? err.message
                                    : 'Không thể tải video lên.',
                              });
                            } finally {
                              setUploadingVideo(false);
                            }
                          }}
                        />
                      </label>
                      {editVideoUrl && (
                        <button
                          type="button"
                          onClick={() => {
                            if (editVideoUrl.startsWith('idb://')) {
                              void deleteLessonVideo(editVideoUrl);
                            }
                            setEditVideoUrl('');
                            setEditVideoFileName('');
                            if (onSaveCourse) {
                              const updatedLessons = activeCourse.lessons.map((l) =>
                                l.id === activeLesson.id
                                  ? { ...l, videoUrl: undefined, videoFileName: undefined }
                                  : l
                              );
                              onSaveCourse({ ...activeCourse, lessons: updatedLessons }, false);
                            }
                            setEditorFeedback({
                              ok: true,
                              text: 'Đã gỡ video khỏi bài giảng.',
                            });
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-2 min-h-[36px] text-xs font-semibold text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800/70 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Xóa video</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {editVideoUrl && (
                    <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
                      Nguồn video hiện tại:{' '}
                      <span className="font-mono">{editVideoFileName || editVideoUrl}</span>
                    </p>
                  )}

                  <div>
                    <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                      Hoặc dán đường dẫn video trực tiếp (https://...mp4)
                    </label>
                    <input
                      type="url"
                      value={editVideoUrl.startsWith('idb://') ? '' : editVideoUrl}
                      onChange={(e) => {
                        setEditVideoUrl(e.target.value);
                        setEditVideoFileName('');
                      }}
                      placeholder="https://cdn.example.com/bai-giang.mp4"
                      className="w-full px-3 py-1.5 min-h-[36px] bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Nội dung tóm tắt / Transcript
                  </label>
                  <textarea
                    rows={2}
                    value={editTranscript}
                    onChange={(e) => setEditTranscript(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              {editorFeedback && (
                <p
                  className={`text-xs px-3 py-2 rounded-lg border ${
                    editorFeedback.ok
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                      : 'bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-800 text-red-800 dark:text-red-200'
                  }`}
                >
                  {editorFeedback.text}
                </p>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowLessonEditor(false)}
                  className="px-4 py-2 min-h-[38px] bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-lg cursor-pointer"
                >
                  Đóng
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 min-h-[38px] bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold rounded-lg cursor-pointer"
                >
                  Lưu thay đổi bài giảng
                </button>
              </div>
            </form>
          )}

          {/* Lesson Transcript & Interactive Tabs */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <H2TLogo size="xs" />
                  <span>{activeLesson.chapter}</span>
                </div>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  {activeLesson.title}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {canEditLessons && (
                  <button
                    type="button"
                    onClick={() => setShowLessonEditor((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 hover:bg-amber-100 dark:hover:bg-amber-900/50 text-amber-900 dark:text-amber-300 text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{showLessonEditor ? 'Ẩn trình sửa video' : 'Chỉnh sửa & Up video'}</span>
                  </button>
                )}

                {isEnrolled && (
                  <button
                    type="button"
                    onClick={() => onToggleLessonComplete(activeCourse.id, activeLesson.id)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-semibold rounded-lg cursor-pointer transition-colors ${
                      courseProgress.completedLessonIds.includes(activeLesson.id)
                        ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                        : 'bg-slate-900 dark:bg-blue-600 text-white hover:bg-slate-800 dark:hover:bg-blue-500'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {courseProgress.completedLessonIds.includes(activeLesson.id)
                        ? 'Đã hoàn thành bài học'
                        : 'Đánh dấu hoàn thành'}
                    </span>
                  </button>
                )}
              </div>
            </div>

            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              {activeLesson.transcript}
            </p>

            {/* Sub-tabs: Notes, Quiz, Analytics */}
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setActiveTab('notes')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                    activeTab === 'notes'
                      ? 'bg-slate-900 dark:bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  Ghi chú cá nhân
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('quiz')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                    activeTab === 'quiz'
                      ? 'bg-slate-900 dark:bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  Kiểm tra kiến thức
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('analytics')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                    activeTab === 'analytics'
                      ? 'bg-slate-900 dark:bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  Phân tích tiến độ & Nhật ký bảo mật
                </button>
              </div>

              {activeTab === 'notes' && (
                <div className="space-y-3">
                  <textarea
                    rows={3}
                    value={noteDraft}
                    onChange={(e) => setNoteDraft(e.target.value)}
                    placeholder="Ghi chú lại điểm trọng tâm tại bài giảng này..."
                    className="w-full p-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-700 dark:focus:border-blue-500"
                  />
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => onSaveNote(activeCourse.id, activeLesson.id, noteDraft)}
                      className="px-4 py-2 bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold rounded-lg cursor-pointer"
                    >
                      Lưu ghi chú
                    </button>
                  </div>
                </div>
              )}

              {activeTab === 'quiz' && (
                <div className="space-y-3">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {activeLesson.checkpointQuestion.question}
                  </p>
                  <div className="space-y-2">
                    {activeLesson.checkpointQuestion.options.map((opt, idx) => (
                      <label
                        key={idx}
                        className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer text-sm ${
                          selectedQuizOption === idx
                            ? 'border-blue-700 dark:border-blue-500 bg-blue-50/50 dark:bg-blue-950/40 text-slate-900 dark:text-white'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/40 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                        }`}
                      >
                        <input
                          type="radio"
                          name="lesson-quiz"
                          checked={selectedQuizOption === idx}
                          onChange={() => setSelectedQuizOption(idx)}
                          className="accent-blue-700 dark:accent-blue-500"
                        />
                        <span>{opt}</span>
                      </label>
                    ))}
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <button
                      type="button"
                      disabled={selectedQuizOption === null}
                      onClick={() => {
                        if (selectedQuizOption === activeLesson.checkpointQuestion.correctIndex) {
                          setQuizFeedback('Chính xác! Bạn đã hoàn thành câu hỏi kiểm tra của bài giảng.');
                          onRecordQuizPass(activeCourse.id, activeLesson.id);
                        } else {
                          setQuizFeedback('Chưa chính xác. Hãy xem lại slide tóm tắt và thử lại.');
                        }
                      }}
                      className="px-4 py-2 bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 disabled:bg-slate-300 dark:disabled:bg-slate-700 text-white text-xs font-semibold rounded-lg cursor-pointer"
                    >
                      Kiểm tra đáp án
                    </button>
                    {quizFeedback && (
                      <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                        {quizFeedback}
                      </span>
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'analytics' && (
                <div className="space-y-5">
                  <div>
                    <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 mb-2">
                      <span>Thời lượng học tập 7 ngày qua (phút/ngày)</span>
                      <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                        Tổng: {courseProgress.studyMinutesByDay.reduce((a, b) => a + b, 0)} phút
                      </span>
                    </div>
                    <div className="grid grid-cols-7 gap-2 items-end h-28 pt-4 border border-slate-200 dark:border-slate-800 rounded-lg p-3 bg-slate-50 dark:bg-slate-950/60">
                      {courseProgress.studyMinutesByDay.map((mins, idx) => {
                        const heightPct = Math.max(8, Math.min(100, Math.round((mins / 75) * 100)));
                        const days = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
                        return (
                          <div key={idx} className="flex flex-col items-center gap-1 h-full justify-end">
                            <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                              {mins}p
                            </span>
                            <div
                              style={{ height: `${heightPct}%` }}
                              className="w-full max-w-[28px] bg-blue-700 dark:bg-blue-500 rounded-t"
                            />
                            <span className="text-[11px] text-slate-500 dark:text-slate-400">{days[idx]}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Real DRM Security Audit Events */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        Nhật ký bảo vệ phiên hiện tại
                      </h4>
                      <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {securityLogs.length} sự kiện
                      </span>
                    </div>
                    {securityLogs.length === 0 ? (
                      <p className="text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg p-3">
                        Chưa ghi nhận hành vi sao chép hoặc quay màn hình bất thường trong phiên học này.
                      </p>
                    ) : (
                      <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                        {securityLogs.slice(0, 5).map((log) => (
                          <div key={log.id} className="px-3 py-2 bg-white dark:bg-slate-900 flex items-center justify-between gap-2 text-xs">
                            <span className="inline-flex items-center gap-1.5 text-amber-800 dark:text-amber-400 font-medium">
                              <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>
                                {log.eventType === 'focus_loss' && 'Mất tiêu điểm / chuyển tab'}
                                {log.eventType === 'context_menu_blocked' && 'Chặn chuột phải tải video'}
                                {log.eventType === 'shortcut_blocked' && 'Chặn phím tắt chụp/DevTools'}
                                {log.eventType === 'screen_capture_blocked' && 'Chặn API quay màn hình'}
                              </span>
                            </span>
                            <span className="font-mono text-slate-400 dark:text-slate-500 tabular-nums">
                              {new Date(log.timestamp).toLocaleTimeString('vi-VN')}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Zone: Course Progress & Chapter Syllabus */}
        <aside className="lg:col-span-4 space-y-4">
          {!isGuest && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">Tiến độ hoàn thành</span>
                <span className="font-mono text-sm font-bold text-blue-700 dark:text-blue-400 tabular-nums">
                  {completionPct}%
                </span>
              </div>
              <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                <div
                  style={{ width: `${completionPct}%` }}
                  className="h-full bg-blue-700 dark:bg-blue-500 transition-all duration-200"
                />
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                Đã hoàn thành {completedCount}/{totalLessons} bài giảng · Quy chuẩn bảo vệ: tối đa {activeCourse.drmPolicy.maxDevices} thiết bị
              </p>
            </div>
          )}

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-4 py-3 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                {isGuest ? 'Video giới thiệu' : 'Giáo trình bài giảng'}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {isGuest ? `${visibleSidebarLessons.length} video` : `${totalLessons} bài`}
              </span>
            </div>

            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {visibleSidebarLessons.map((lesson, index) => {
                const isSelected = lesson.id === activeLesson.id;
                const isDone = courseProgress.completedLessonIds.includes(lesson.id);
                const accessible = isGuest ? true : isEnrolled || lesson.previewFree;
                const prereq = getPrerequisiteInfo(lesson);
                const lockedByPart = !isGuest && accessible && !prereq.unlocked;
                return (
                  <button
                    key={lesson.id}
                    type="button"
                    onClick={() => {
                      if (isGuest) return;
                      setSecurityLockReason(null);
                      setCurrentLessonId(lesson.id);
                    }}
                    className={`w-full text-left px-4 py-3.5 flex items-start gap-3 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-blue-50/70 dark:bg-blue-950/50'
                        : lockedByPart
                        ? 'bg-slate-50/70 dark:bg-slate-950/50 opacity-80'
                        : 'bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <span className="font-mono text-xs text-slate-400 dark:text-slate-500 mt-0.5 tabular-nums">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {isGuest ? 'Video giới thiệu đầu tiên' : lesson.chapter}
                      </p>
                      <p className={`text-sm font-medium mt-0.5 ${isSelected ? 'text-blue-800 dark:text-blue-300 font-semibold' : 'text-slate-900 dark:text-slate-100'}`}>
                        {lesson.title}
                      </p>
                      <div className="mt-1 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-mono tabular-nums">{formatDuration(lesson.durationSec)}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {isGuest
                            ? 'Video giới thiệu miễn phí'
                            : isDone
                            ? 'Đã xong'
                            : lockedByPart
                            ? 'Học hết Phần 1 để mở khóa'
                            : accessible
                            ? lesson.previewFree && !isEnrolled
                              ? 'Học thử miễn phí'
                              : 'Sẵn sàng phát'
                            : 'Yêu cầu đăng ký'}
                        </span>
                      </div>
                    </div>
                    {!accessible || lockedByPart ? (
                      <Lock className="w-4 h-4 text-slate-400 dark:text-slate-500 shrink-0 mt-1" aria-hidden="true" />
                    ) : isDone && !isGuest ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-1" aria-hidden="true" />
                    ) : (
                      <EyeOff className="w-4 h-4 text-slate-300 dark:text-slate-600 shrink-0 mt-1" aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>

            {isGuest && (
              <div className="p-4 bg-slate-50 dark:bg-slate-950/70 border-t border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex items-start gap-2.5">
                  <Lock className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white">
                      Các video khác chỉ hiện sau khi đăng nhập
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      Còn {lockedVideosForGuest} video bài giảng chuyên sâu khác trong hệ thống khóa học. Vui lòng đăng nhập tài khoản để xem danh sách đầy đủ.
                    </p>
                  </div>
                </div>
                <div className="flex flex-col gap-2">
                  {onOpenLogin && (
                    <button
                      type="button"
                      onClick={onOpenLogin}
                      className="w-full py-2.5 px-3 min-h-[38px] bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold rounded-lg cursor-pointer"
                    >
                      Đăng nhập để xem thêm video
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onBuyCourse(activeCourse)}
                    className="w-full py-2 px-3 min-h-[36px] bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    Đăng ký khóa học
                  </button>
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Completion Certificate Modal */}
      {showCertificate && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 dark:bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white dark:bg-slate-900 border-2 border-slate-900 dark:border-slate-700 rounded-xl max-w-2xl w-full p-8 text-center space-y-5">
            <div className="flex justify-center">
              <H2TLogo size="lg" />
            </div>
            <p className="text-xs font-semibold tracking-widest text-blue-700 dark:text-blue-400 uppercase">
              H2T · Chứng nhận hoàn thành khóa học
            </p>
            <h2 className="font-display text-3xl font-bold text-slate-900 dark:text-white">
              {currentUser.name}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Đã hoàn thành 100% chương trình đào tạo và vượt qua bài kiểm tra đánh giá cho khóa học:
            </p>
            <p className="font-display text-xl font-bold text-slate-900 dark:text-white">
              {activeCourse.title}
            </p>
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Giảng viên: {activeCourse.instructorName} · H2T</span>
              <span className="font-mono">Mã xác thực: H2T-CERT-{activeCourse.id}-{currentUser.id}</span>
            </div>
            <div className="pt-2 flex justify-center gap-3">
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                In chứng chỉ
              </button>
              <button
                type="button"
                onClick={() => setShowCertificate(false)}
                className="px-4 py-2 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-lg cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Full Course Editor Modal from Classroom */}
      {canEditLessons && showCourseEditorModal && onSaveCourse && (
        <CourseEditorModal
          course={activeCourse}
          onClose={() => setShowCourseEditorModal(false)}
          onSave={onSaveCourse}
          onDelete={onDeleteCourse}
        />
      )}
    </div>
  );
};
