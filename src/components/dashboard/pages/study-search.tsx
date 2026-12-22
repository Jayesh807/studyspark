"use client";
// Updated TextToPdfPanel: Cleaned layout to exactly match centered DoubtPanel styling

import { useEffect, useMemo, useRef, useState } from "react";
import { FormattedAnswer } from "../formatted-answer";
import { createPortal } from "react-dom";
import { useTextDraft } from "@/hooks/use-text-draft";
import dynamic from "next/dynamic";
import { toolIcons } from "@/components/landing/tool-icons";
import { LauncherIcon } from "@/components/tools/launcher-icon";
import { toolLinks } from "@/content/tool-links";
import { motion, AnimatePresence } from "framer-motion";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Bot,
  BrainCircuit,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  Crown,
  Download,
  Eye,
  FileCode,
  FileDown,
  FileText,
  Flag,
  HelpCircle,
  Camera,
  QrCode,
  FilePenLine,
  Gauge,
  Image as ImageIcon,
  Lightbulb,
  Loader2,
  MessageSquareText,
  PartyPopper,
  ListChecks,
  Plus,
  Printer,
  Rocket,
  RotateCcw,
  Send,
  Sparkles,
  Trophy,
  Upload,
  UploadCloud,
  X,
  Zap,
} from "lucide-react";
import { toast } from "sonner";

import { AI_TOOLS, ownsPlan, type Access, type Usage } from "@/lib/payments/razorpay-plans";
import { ApiError, apiFetch, handleError } from "@/lib/api";
import { cn } from "@/lib/utils";
import { GlassCard, PageTransition, StaggerContainer, StaggerItem } from "@/components/shared/motion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { RazorpayModal, type PlanId } from "@/components/dashboard/razorpay-modal";
import { PassportPhotoStudio } from "@/components/tools/passport-photo-studio";
import { QrGeneratorStudio } from "@/components/tools/qr-generator/client";
import { ExamResizerStudio } from "@/components/tools/exam-resizer-studio";
import { ImageCompressorStudio } from "@/components/tools/image-compressor-studio";
import { ImageConverterStudio } from "@/components/tools/image-converter-studio";
import type { GeneratedResume, ResumeMakerInput } from "@/lib/resume/schema";

interface StudyDocument {
  id: string;
  fileName: string;
  pageCount: number;
  chunkCount: number;
  doubtCount: number;
  extractionSource?: "pdf-text" | "gemini-ocr";
}

interface QuizQuestion {
  question: string;
  options: string[];
  answer: string;
  explanation: string;
  type?: "single" | "numerical" | "multiple" | "fill_blank" | "true_false";
  answers?: string[];
}

interface ChatMessage {
  id: string;
  role: "student" | "assistant";
  text: string;
  found?: boolean;
  sources?: Array<{ pageNumber: number; score: number }>;
}

const BrowserPdfEditor = dynamic(() => import("@/app/tools/text-to-pdf/editor"), {
  loading: () => <div className="h-96 w-full animate-pulse rounded-2xl bg-white/5" aria-label="Loading editor" />,
});
const PdfToolkit = dynamic(() => import("@/components/tools/pdf-toolkit"), { ssr: false });
const GradeCalculator = dynamic(() => import("@/components/tools/cgpa-calculator"), { ssr: false });
const moreTools = ["pdfKit", "grades"] as const;
const studyTools = ["quiz", "doubt", "textToPdf", "resume", "imageConverter", "imageCompressor", "passportPhoto", "qrGenerator", "examResizer", "browserPdf", ...moreTools] as const;
type StudyTool = typeof studyTools[number];

function usesPdfUpload(tool: StudyTool) {
  return tool === "quiz" || tool === "doubt" || tool === "textToPdf";
}
type ViewMode = "hub" | StudyTool;
type QuizCount = 5 | 10;

const ANSWER_SEPARATOR = " || ";
const TEXT_TO_PDF_MIN_CHARS = 10;
const TEXT_TO_PDF_MAX_CHARS = 15000;

function getQuestionTypeLabel(type?: QuizQuestion["type"]) {
  if (type === "numerical") return "Numerical MCQ";
  if (type === "multiple") return "Multiple Correct";
  if (type === "fill_blank") return "Fill in the Blank";
  if (type === "true_false") return "True / False";
  return "Single Correct";
}

function getCorrectAnswers(question: QuizQuestion) {
  const answers =
    question.type === "multiple" && question.answers?.length
      ? question.answers
      : question.type === "multiple"
        ? question.answer.split(/\s*,\s*/)
        : [question.answer];
  return answers.map((answer) => answer.trim()).filter(Boolean);
}

function getSelectedAnswers(value?: string) {
  return value ? value.split(ANSWER_SEPARATOR).map((answer) => answer.trim()).filter(Boolean) : [];
}

function isQuizAnswerCorrect(question: QuizQuestion, selected?: string) {
  const expected = getCorrectAnswers(question).map((answer) => answer.toLowerCase()).sort();
  const actual = getSelectedAnswers(selected).map((answer) => answer.toLowerCase()).sort();
  return expected.length === actual.length && expected.every((answer, index) => answer === actual[index]);
}

function WorkspaceUpgrade({ unlimited, onUpgrade }: { unlimited: boolean; onUpgrade: () => void }) {
  if (unlimited) {
    return (
      <span className="hidden sm:inline-flex h-9 items-center gap-1.5 rounded-full border border-amber-400/50 bg-amber-400/10 px-3.5 text-xs font-extrabold text-amber-700 dark:text-amber-300 shrink-0">
        <Crown className="size-4" aria-hidden="true" />
        Unlimited Pass
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={onUpgrade}
      aria-haspopup="dialog"
      className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-orange-400 p-1 pr-2.5 text-xs font-bold text-orange-950 shadow-[0_0_16px_rgba(249,115,22,0.45)] transition-[background-color,box-shadow] hover:bg-orange-300 hover:shadow-[0_0_22px_rgba(249,115,22,0.65)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 sm:text-sm"
    >
      <span className="flex size-7 items-center justify-center rounded-full border border-current/20 bg-current/15">
        <Crown className="size-4 fill-current" aria-hidden="true" />
      </span>
      Upgrade
      <ChevronRight className="hidden size-5 rounded-full bg-current/15 p-0.5 sm:block" strokeWidth={3} aria-hidden="true" />
    </button>
  );
}

function SubPageHeader({
  activeTool,
  document,
  quizCount,
  onCountChange,
  onBack,
  onSelectTool,
  uploading,
  onUpload,
  onDownloadQuiz,
  hasQuestions,
  premiumStatus,
  onOpenUpgrade,
}: {
  activeTool: StudyTool;
  document: StudyDocument | null;
  quizCount?: QuizCount;
  onCountChange?: (count: QuizCount) => void;
  onBack: () => void;
  onSelectTool: (tool: StudyTool) => void;
  uploading?: boolean;
  onUpload?: (file: File) => Promise<void>;
  onDownloadQuiz?: () => void;
  hasQuestions?: boolean;
  premiumStatus?: Access & Usage;
  onOpenUpgrade?: (plan?: PlanId) => void;
}) {
  const headerFileInputRef = useRef<HTMLInputElement>(null);
  const activeTab = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const tab = activeTab.current;
    const strip = tab?.parentElement;
    if (!tab || !strip) return;
    const reveal = () => {
      strip.scrollLeft = tab.offsetLeft - (strip.clientWidth - tab.offsetWidth) / 2;
    };
    reveal();
    const observer = new ResizeObserver(reveal);
    observer.observe(strip);
    return () => observer.disconnect();
  }, [activeTool]);
  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-slate-950/40 backdrop-blur-md border border-white/10 shadow-2xl animate-in fade-in slide-in-from-top-2 duration-300 w-full p-3 sm:p-4 print:hidden">
      {/* Hidden file input for header Change PDF button */}
      {onUpload && (
        <input
          type="file"
          ref={headerFileInputRef}
          accept=".pdf,application/pdf"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void onUpload(file);
            e.target.value = "";
          }}
        />
      )}

      {/* Top row: Back button & Document / Active tool indicator */}
      <div className="flex items-center justify-between gap-2 w-full min-w-0">
        <Button
          variant="outline"
          size="sm"
          onClick={onBack}
          className="h-9 rounded-full border border-white/10 bg-white/5 hover:bg-white/10 backdrop-blur-sm px-3.5 text-xs font-bold text-slate-200 shadow-md transition-all shrink-0 flex items-center justify-center"
        >
          <ArrowLeft className="mr-1 sm:mr-1.5 h-3.5 w-3.5 text-cyan-400 shrink-0" />
          <span className="hidden sm:inline">Back to Hub</span>
          <span className="inline sm:hidden">Back</span>
        </Button>

        <div className="flex items-center gap-2 shrink-0 min-w-0">
          <Badge className="hidden md:inline-flex h-9 items-center border-transparent bg-cyan-500/10 text-cyan-400 px-3.5 font-bold text-xs ring-1 ring-cyan-500/30 shrink-0">
            {activeTool === "quiz" && (
              <span className="flex items-center gap-1.5">
                <BrainCircuit className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
                <span>AI Exam Simulator</span>
              </span>
            )}
            {(activeTool === "pdfKit" || activeTool === "grades") && toolLinks[activeTool].name}
            {activeTool === "browserPdf" && (
              <span className="flex items-center gap-1.5">
                <FileText className="h-3.5 w-3.5 text-rose-400" />
                Text to PDF
              </span>
            )}
            {activeTool === "examResizer" && (
              <span className="flex items-center gap-1.5">
                <FilePenLine className="h-3.5 w-3.5 text-amber-400" />
                Exam Form Resizer
              </span>
            )}
            {activeTool === "qrGenerator" && (
              <span className="flex items-center gap-1.5">
                <QrCode className="h-3.5 w-3.5 text-indigo-400" />
                QR Code Generator
              </span>
            )}
            {activeTool === "passportPhoto" && (
              <span className="flex items-center gap-1.5">
                <Camera className="h-3.5 w-3.5 text-violet-400" />
                Passport Photo Maker
              </span>
            )}
            {activeTool === "imageCompressor" && (
              <span className="flex items-center gap-1.5">
                <Gauge className="h-3.5 w-3.5 text-teal-400 shrink-0" />
                <span>Image Compressor</span>
              </span>
            )}
            {activeTool === "doubt" && (
              <span className="flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-violet-400 shrink-0" />
                <span>Sparks AI Assistant</span>
              </span>
            )}
            {activeTool === "textToPdf" && (
              <span className="flex items-center gap-1.5">
                <FileText className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                <span>Text to PDF Studio</span>
              </span>
            )}
            {activeTool === "resume" && (
              <span className="flex items-center gap-1.5">
                <FileText className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                <span>AI Resume Maker</span>
              </span>
            )}
            {activeTool === "imageConverter" && (
              <span className="flex items-center gap-1.5">
                <ImageIcon className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                <span>Image to PDF &amp; Converter</span>
              </span>
            )}
          </Badge>

          <WorkspaceUpgrade
            unlimited={ownsPlan(premiumStatus, "combo")}
            onUpgrade={() => onOpenUpgrade?.("combo")}
          />

          {uploading ? (
            <motion.div
              initial={{ scale: 0.85, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-cyan-500/15 px-3.5 py-1 text-xs font-bold text-cyan-400 border border-cyan-500/30 shadow-md shadow-cyan-500/10 shrink-0"
            >
              <Loader2 className="h-3.5 w-3.5 text-cyan-400 animate-spin shrink-0" />
              <span className="hidden sm:inline">Indexing PDF...</span>
              <span className="inline sm:hidden">Indexing...</span>
            </motion.div>
          ) : document ? (
            <motion.div
              initial={{ scale: 0.85, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="hidden sm:inline-flex h-9 items-center gap-1.5 rounded-full bg-emerald-500/15 px-3.5 py-1 text-xs font-bold text-emerald-400 border border-emerald-500/30 shadow-md shadow-emerald-500/10 max-w-[150px] sm:max-w-[180px] truncate shrink-0"
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
              <span className="truncate">{document.fileName}</span>
            </motion.div>
          ) : null}
        </div>
      </div>

      {/* Bottom row: Mode pills & Right Action Group (5 Qs, 10 Qs, Change PDF, Download Quiz) */}
      <div className="flex w-full flex-col items-stretch justify-center gap-2 border-t border-white/5 pt-2 sm:flex-row sm:items-center sm:justify-between">
        {/* Tool selector tabs with Glassmorphism and Sliding Animation */}
        <div className="relative flex h-10 w-full min-w-0 max-w-full items-center justify-start gap-1 overflow-x-auto rounded-full border border-white/10 bg-white/5 p-1 shadow-inner scrollbar-none sm:w-auto">
          {studyTools.map((tool) => {
            const isActive = activeTool === tool;
            let label = "";
            let Icon = BrainCircuit;
            let activeBg = "";

            if (tool === "quiz") {
              label = "Exam Mode";
              Icon = BrainCircuit;
              activeBg = "bg-cyan-500/80";
            } else if (tool === "doubt") {
              label = "Ask Doubts";
              Icon = Sparkles;
              activeBg = "bg-gradient-to-r from-violet-600/80 to-fuchsia-600/80";
            } else if (tool === "textToPdf") {
              label = "PDF Studio";
              Icon = FileText;
              activeBg = "bg-emerald-600/80";
            } else if (tool === "pdfKit" || tool === "grades") {
              label = tool === "pdfKit" ? "PDF Toolkit" : "CGPA Calculator";
              Icon = toolIcons[tool].icon;
              activeBg = tool === "pdfKit" ? "bg-red-600/80" : "bg-blue-600/80";
            } else if (tool === "browserPdf") {
              label = "Text to PDF";
              Icon = FileText;
              activeBg = "bg-rose-600/80";
            } else if (tool === "resume") {
              label = "Resume";
              Icon = FileText;
              activeBg = "bg-amber-600/80";
            } else if (tool === "examResizer") {
              label = "Exam Resizer";
              Icon = FilePenLine;
              activeBg = "bg-orange-600/80";
            } else if (tool === "qrGenerator") {
              label = "QR Generator";
              Icon = QrCode;
              activeBg = "bg-indigo-600/80";
            } else if (tool === "passportPhoto") {
              label = "Passport Photo";
              Icon = Camera;
              activeBg = "bg-violet-600/80";
            } else if (tool === "imageCompressor") {
              label = "Compress Image";
              Icon = Gauge;
              activeBg = "bg-teal-600/80";
            } else {
              label = "Image to PDF";
              Icon = ImageIcon;
              activeBg = "bg-sky-600/80";
            }

            return (
              <button
                key={tool}
                ref={isActive ? activeTab : undefined}
                aria-pressed={isActive}
                type="button"
                onClick={() => onSelectTool(tool)}
                className="relative flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold whitespace-nowrap focus:outline-none"
                style={{ WebkitTapHighlightColor: "transparent" }}
              >
                {isActive && (
                  <motion.span
                    layoutId="activeSubTab"
                    className={cn(
                      "absolute inset-0 rounded-full backdrop-blur-sm shadow-sm z-0",
                      activeBg
                    )}
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                  />
                )}
                <Icon
                  className={cn(
                    "h-3.5 w-3.5 shrink-0 transition-colors z-10",
                    isActive ? "text-white" : "text-slate-400"
                  )}
                />
                <span
                  className={cn(
                    "transition-colors z-10",
                    isActive
                      ? "text-white font-bold"
                      : "text-slate-400 hover:text-slate-200"
                  )}
                >
                  {label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Action Group: 5 Qs, 10 Qs, Change PDF, Download Quiz with Glassmorphism */}
        <div className="flex h-10 w-full max-w-full items-center justify-start gap-1.5 overflow-x-auto rounded-full border border-white/10 bg-white/5 p-1 text-xs font-semibold shadow-inner scrollbar-none sm:w-auto sm:shrink-0 sm:justify-center">
          {/* 5 Qs / 10 Qs buttons with Sliding Animation */}
          {activeTool === "quiz" && onCountChange && quizCount && (
            <>
              {([5, 10] as const).map((num) => {
                const isActive = quizCount === num;
                return (
                  <button
                    key={num}
                    type="button"
                    onClick={() => {
                      if (
                        num === 10 &&
                        !premiumStatus?.hasUnlockedTenQuestions &&
                        (premiumStatus?.tenQuestionTrialsUsed ?? 0) >= AI_TOOLS.exam_10q.limit
                      ) {
                        toast.error("Free 10-Question trial limit reached (4/4). Upgrade for lifetime access!");
                        onOpenUpgrade?.("exam_10q");
                        return;
                      }
                      onCountChange(num);
                    }}
                    className="relative flex h-8 shrink-0 items-center justify-center rounded-full px-3 text-xs font-semibold whitespace-nowrap transition-all focus:outline-none"
                    style={{ WebkitTapHighlightColor: "transparent" }}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="activeQuizCount"
                        className="absolute inset-0 rounded-full bg-cyan-500/80 backdrop-blur-sm shadow-sm z-0"
                        transition={{ type: "spring", stiffness: 380, damping: 30 }}
                      />
                    )}
                    <span
                      className={cn(
                        "z-10 flex items-center gap-1 transition-colors",
                        isActive
                          ? "text-white font-bold"
                          : "text-slate-400 hover:text-slate-200"
                      )}
                    >
                      {num} Qs
                      {num === 10 && !premiumStatus?.hasUnlockedTenQuestions && (
                        <span className="text-[9px] text-amber-300 font-extrabold ml-0.5">
                          ({Math.max(0, AI_TOOLS.exam_10q.limit - (premiumStatus?.tenQuestionTrialsUsed ?? 0))} Left)
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </>
          )}

          {/* Change PDF button */}
          {onUpload && usesPdfUpload(activeTool) && (
            <button
              type="button"
              disabled={uploading}
              onClick={() => headerFileInputRef.current?.click()}
              className="flex h-8 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/5 px-3 text-xs font-semibold whitespace-nowrap text-slate-200 transition-all hover:bg-white/10 disabled:opacity-50"
            >
              {uploading ? "Indexing..." : "Change PDF"}
            </button>
          )}

          {/* Download Quiz button */}
          {activeTool === "quiz" && hasQuestions && onDownloadQuiz && (
            <button
              type="button"
              onClick={onDownloadQuiz}
              className="flex h-8 shrink-0 items-center justify-center rounded-full px-3 text-xs font-bold transition-all whitespace-nowrap bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 border border-emerald-500/25 shadow-sm"
            >
              Download Quiz
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

const LIMITS = [
  { label: "PDF only", value: "5 MB" },
  { label: "Pages", value: "30 max" },
  { label: "Quiz", value: "5 MCQs" },
  { label: "Doubts", value: "10 free per account" },
  { label: "Text PDF", value: "15,000 chars" },
];

const TOOL_TABS = [
  {
    value: "quiz" as const,
    label: "Exam Mode",
    description: "Take timed practice tests",
    icon: BrainCircuit,
  },
  {
    value: "doubt" as const,
    label: "Ask Doubts",
    description: "Chat with your PDF",
    icon: MessageSquareText,
  },
  {
    value: "textToPdf" as const,
    label: "Text to PDF",
    description: "Format study notes",
    icon: FileText,
  },
];

function UploadPanel({
  document,
  busy,
  error,
  onUpload,
}: {
  document: StudyDocument | null;
  busy: boolean;
  error: string | null;
  onUpload: (file: File) => Promise<void>;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const dragCounter = useRef(0);

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".pdf") && file.type !== "application/pdf") {
      toast.error("Please select or drop a valid PDF file.");
      return;
    }
    void onUpload(file);
  };

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    handleFile(file);
    event.target.value = "";
  };

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current += 1;
    if (e.dataTransfer.items && e.dataTransfer.items.length > 0 && !busy) {
      setIsDragging(true);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = "copy";
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current -= 1;
    if (dragCounter.current <= 0) {
      dragCounter.current = 0;
      setIsDragging(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current = 0;
    setIsDragging(false);
    if (busy) return;
    const file = e.dataTransfer.files?.[0];
    handleFile(file);
  };

  return (
    <div
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onClick={(e) => {
        if (busy) return;
        inputRef.current?.click();
      }}
      className="relative group cursor-pointer"
    >
      {/* Ambient Backdrop Glow */}
      <div
        className={cn(
          "absolute -inset-0.5 rounded-3xl bg-gradient-to-r from-cyan-500/30 via-indigo-500/30 to-purple-500/30 blur-xl transition-all duration-300",
          isDragging ? "opacity-100 blur-2xl scale-[1.02]" : "opacity-50 group-hover:opacity-80"
        )}
      />

      <GlassCard
        className={cn(
          "relative overflow-hidden rounded-3xl p-6 sm:p-7 backdrop-blur-2xl transition-all duration-300 border-2",
          isDragging
            ? "border-cyan-400 bg-cyan-500/10 scale-[1.01] shadow-2xl shadow-cyan-500/30 ring-2 ring-cyan-400/50"
            : "border-transparent hover:border-cyan-500/30"
        )}
      >
        {/* Flicker-free Absolute Drag Overlay */}
        {isDragging && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center rounded-3xl bg-background/90 backdrop-blur-md border-2 border-cyan-400 p-4 text-center pointer-events-none animate-in fade-in zoom-in-95 duration-200">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-cyan-500/20 text-cyan-400 ring-2 ring-cyan-400 animate-bounce mb-2">
              <UploadCloud className="h-8 w-8" />
            </div>
            <h3 className="text-lg font-extrabold text-cyan-300">Drop your PDF file here</h3>
            <p className="text-xs text-cyan-200/80">Sparks AI will index and process your course document instantly</p>
          </div>
        )}

        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-tr from-cyan-500/20 to-indigo-500/20 text-cyan-500 ring-1 ring-cyan-500/30 shadow-inner">
              <UploadCloud className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <div className="mb-1.5 flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold tracking-tight">Upload or Drag & Drop Study PDF</h2>
                <Badge className="border-transparent bg-gradient-to-r from-cyan-500/15 to-indigo-500/15 px-2.5 py-0.5 text-xs font-semibold text-cyan-600 dark:text-cyan-300 ring-1 ring-cyan-500/30">
                  Drag & Drop
                </Badge>
              </div>
              <p className="text-xs sm:text-sm text-muted-foreground mt-1">
                Drag and drop your course PDF anywhere here or click <span className="font-bold text-foreground">Choose PDF</span>.
              </p>
            </div>
          </div>

          <input
            ref={inputRef}
            type="file"
            accept="application/pdf,.pdf"
            className="hidden"
            onChange={handleChange}
          />
          <Button
            disabled={busy}
            onClick={(e) => {
              e.stopPropagation();
              inputRef.current?.click();
            }}
            className="shrink-0 rounded-full bg-gradient-to-r from-cyan-500 via-teal-500 to-indigo-500 px-6 py-3 text-sm font-semibold text-white shadow-xl shadow-cyan-500/20 transition-all duration-300 hover:scale-105 hover:shadow-cyan-500/30 disabled:opacity-50 disabled:hover:scale-100"
          >
            {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <UploadCloud className="mr-2 h-4 w-4" />}
            {busy ? "Processing PDF..." : "Choose PDF"}
          </Button>
        </div>


        {document && (
          <div className="mt-4 flex flex-col gap-2.5 rounded-2xl bg-gradient-to-r from-emerald-500/10 via-teal-500/10 to-indigo-500/10 px-4 py-3 ring-1 ring-emerald-500/25 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-500">
                <FileText className="h-4 w-4" />
              </div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs min-w-0">
                <span className="truncate font-bold text-foreground text-sm">{document.fileName}</span>
                <span className="text-muted-foreground">•</span>
                <span className="font-medium text-muted-foreground">{document.pageCount} pages</span>
                <span className="text-muted-foreground">•</span>
                <span className="font-medium text-muted-foreground">{document.chunkCount} indexed chunks</span>
              </div>
            </div>
            <Badge className="w-fit border-transparent bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-300 ring-1 ring-emerald-500/30">
              <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
              Ready & Indexed
            </Badge>
          </div>
        )}

        {error && (
          <div className="mt-4 flex gap-2 rounded-2xl bg-rose-500/10 p-4 text-sm text-rose-700 ring-1 ring-rose-500/25 dark:text-rose-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>{error}</p>
          </div>
        )}
      </GlassCard>
    </div>
  );
}

function FullTestModeModal({
  documentName,
  questions,
  onClose,
}: {
  documentName: string;
  questions: QuizQuestion[];
  onClose: () => void;
}) {
  const [mounted, setMounted] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, string>>({});
  const [flagged, setFlagged] = useState<Record<number, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const [showConfirmSubmit, setShowConfirmSubmit] = useState(false);
  const [showConfirmExit, setShowConfirmExit] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(() => questions.length * 60);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted || submitted) return;
    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          setSubmitted(true);
          toast.warning("Time's up! Test submitted automatically.");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [mounted, submitted]);

  if (!mounted) return null;

  const currentItem = questions[currentIndex];
  const total = questions.length;
  const answeredCount = Object.keys(selectedAnswers).length;
  const score = questions.reduce(
    (acc, q, i) => acc + (isQuizAnswerCorrect(q, selectedAnswers[i]) ? 1 : 0),
    0
  );
  const accuracy = Math.round((score / total) * 100);
  const timeSpentSec = total * 60 - secondsLeft;
  const typeStats = questions.reduce(
    (stats, question, index) => {
      const type = question.type || "single";
      stats[type] ??= { total: 0, correct: 0 };
      stats[type].total += 1;
      if (isQuizAnswerCorrect(question, selectedAnswers[index])) {
        stats[type].correct += 1;
      }
      return stats;
    },
    {} as Record<string, { total: number; correct: number }>
  );
  const weakTypes = Object.entries(typeStats)
    .filter(([, stat]) => stat.total > 0 && stat.correct / stat.total < 0.7)
    .map(([type]) => getQuestionTypeLabel(type as QuizQuestion["type"]));

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  const toggleFlag = (index: number) => {
    setFlagged((prev) => ({ ...prev, [index]: !prev[index] }));
  };

  const handleRetake = () => {
    setSelectedAnswers({});
    setFlagged({});
    setSubmitted(false);
    setCurrentIndex(0);
    setSecondsLeft(total * 60);
  };

  return createPortal(
    <AnimatePresence>
      <div className="fixed inset-0 z-[9999] flex flex-col bg-slate-950/95 text-slate-100 backdrop-blur-2xl overflow-y-auto animate-in fade-in duration-300 select-none">
        {/* Full Screen Test Header */}
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-800 bg-slate-900/95 px-3.5 py-2.5 sm:px-6 sm:py-4 backdrop-blur-xl gap-2">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <div className="flex h-8 w-8 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl sm:rounded-2xl bg-gradient-to-tr from-cyan-500 to-indigo-600 shadow-lg shadow-cyan-500/20">
              <BrainCircuit className="h-4 w-4 sm:h-5 sm:w-5 text-white" />
            </div>
            <div className="min-w-0">
              <h2 className="text-xs sm:text-base font-bold text-white tracking-tight flex items-center gap-1.5 sm:gap-2 truncate">
                <span className="truncate">Sparks AI Exam Simulator</span>
                <span className="shrink-0 rounded-full bg-cyan-500/20 px-2 py-0.5 text-[10px] sm:text-xs font-semibold text-cyan-400 ring-1 ring-cyan-500/40">
                  {total} Qs
                </span>
              </h2>
              <p className="text-[10px] sm:text-xs text-slate-400 truncate max-w-[120px] xs:max-w-[180px] sm:max-w-md">{documentName}</p>
            </div>
          </div>

          {/* Live Timer & Controls */}
          <div className="flex items-center gap-2 sm:gap-4 shrink-0">
            {!submitted && (
              <div
                className={cn(
                  "flex items-center gap-1 sm:gap-2 rounded-xl sm:rounded-2xl px-2.5 py-1.5 sm:px-4 sm:py-2 font-mono text-xs sm:text-sm font-bold shadow-inner ring-1 transition-all",
                  secondsLeft < 60
                    ? "bg-rose-500/20 text-rose-400 ring-rose-500/50 animate-pulse"
                    : "bg-slate-800/80 text-cyan-300 ring-slate-700"
                )}
              >
                <Clock className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                <span>{formatTime(secondsLeft)}</span>
              </div>
            )}

            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                if (!submitted) {
                  setShowConfirmExit(true);
                } else {
                  onClose();
                }
              }}
              className="rounded-xl border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-700 hover:text-white"
            >
              <X className="h-4 w-4 sm:mr-1.5" />
              <span className="hidden sm:inline">Exit Test</span>
            </Button>
          </div>
        </header>

        {/* Content Area */}
        {!submitted ? (
          <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-between gap-4 sm:gap-6 p-3.5 sm:p-8">
            {/* Top Question Stepper & Palette */}
            <div className="space-y-3 sm:space-y-4">
              <div className="flex items-center justify-between gap-2.5 rounded-2xl bg-slate-900/60 p-3 sm:p-3.5 ring-1 ring-slate-800">
                <div className="text-xs font-semibold text-slate-400 shrink-0">
                  Q <span className="text-cyan-400 font-bold text-sm">{currentIndex + 1}</span> / {total}
                </div>
                {/* Question Palette Pills */}
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-2 px-1 max-w-full">
                  {questions.map((_, idx) => {
                    const isCurrent = idx === currentIndex;
                    const isAns = selectedAnswers[idx] !== undefined;
                    const isFlg = flagged[idx];

                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setCurrentIndex(idx)}
                        className={cn(
                          "relative flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-xl text-xs font-bold transition-all",
                          isCurrent && "bg-cyan-500/25 text-cyan-300 ring-2 ring-cyan-400 font-extrabold shadow-lg shadow-cyan-500/30 scale-105",
                          !isCurrent && isFlg && "bg-amber-500/20 text-amber-400 ring-1 ring-amber-500/40",
                          !isCurrent && !isFlg && isAns && "bg-emerald-500/20 text-emerald-400 ring-1 ring-emerald-500/40",
                          !isCurrent && !isFlg && !isAns && "bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-slate-200"
                        )}
                      >
                        {idx + 1}
                        {isFlg && (
                          <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5 rounded-full bg-amber-400 ring-1 ring-slate-950" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Main Question Card */}
              <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-4 sm:p-8 shadow-2xl backdrop-blur-xl space-y-4 sm:space-y-6">
                <div className="flex items-start justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-500/20 px-3 py-0.5 text-xs font-bold text-indigo-300 ring-1 ring-indigo-500/40">
                    {getQuestionTypeLabel(currentItem?.type)}
                  </span>

                  <button
                    type="button"
                    onClick={() => toggleFlag(currentIndex)}
                    className={cn(
                      "flex items-center gap-1.5 rounded-xl px-2.5 py-1 text-xs font-semibold transition-all ring-1",
                      flagged[currentIndex]
                        ? "bg-amber-500/20 text-amber-400 ring-amber-500/40"
                        : "bg-slate-800/80 text-slate-400 ring-slate-700 hover:text-slate-200"
                    )}
                  >
                    <Flag className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">{flagged[currentIndex] ? "Flagged for Review" : "Flag Question"}</span>
                    <span className="sm:hidden">{flagged[currentIndex] ? "Flagged" : "Flag"}</span>
                  </button>
                </div>

                {currentItem && (() => {
                  return (
                    <div>
                      <h3 className="text-base sm:text-xl font-bold leading-relaxed text-slate-100">
                        {currentItem.question}
                      </h3>
                    </div>
                  );
                })()}

                {/* Options List */}
                <div className="grid gap-2.5 sm:grid-cols-2 pt-1 sm:pt-2">
                  {currentItem?.options.map((option, optionIdx) => {
                    const letter = String.fromCharCode(65 + optionIdx);
                    const isMultiple = currentItem.type === "multiple";
                    const selectedForQuestion = getSelectedAnswers(selectedAnswers[currentIndex]);
                    const isSelected = selectedForQuestion.includes(option);

                    return (
                      <button
                        key={`${currentIndex}-${optionIdx}-${option}`}
                        type="button"
                        onClick={() =>
                          setSelectedAnswers((prev) => {
                            if (isMultiple) {
                              const nextSelected = isSelected
                                ? selectedForQuestion.filter((selected) => selected !== option)
                                : [...selectedForQuestion, option];
                              const updated = { ...prev };
                              if (nextSelected.length === 0) {
                                delete updated[currentIndex];
                              } else {
                                updated[currentIndex] = nextSelected.join(ANSWER_SEPARATOR);
                              }
                              return updated;
                            }

                            if (prev[currentIndex] === option) {
                              const updated = { ...prev };
                              delete updated[currentIndex];
                              return updated;
                            }
                            return {
                              ...prev,
                              [currentIndex]: option,
                            };
                          })
                        }
                        className={cn(
                          "group flex items-center justify-between rounded-2xl p-3 sm:p-4 text-left text-xs sm:text-sm font-medium transition-all ring-1",
                          isSelected
                            ? "bg-gradient-to-r from-cyan-500/20 via-indigo-500/20 to-purple-500/20 text-white ring-2 ring-cyan-400 shadow-xl shadow-cyan-500/10"
                            : "bg-slate-800/50 text-slate-300 ring-slate-700/80 hover:bg-slate-800 hover:text-white"
                        )}
                      >
                        <div className="flex items-center gap-2.5 sm:gap-3 pr-2 min-w-0">
                          <span
                            className={cn(
                              "flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-xl text-xs font-bold transition-all",
                              isSelected
                                ? "bg-gradient-to-r from-cyan-500 to-indigo-500 text-white shadow-md"
                                : "bg-slate-700/80 text-slate-300 group-hover:bg-slate-600"
                            )}
                          >
                            {letter}
                          </span>
                          <span className="leading-snug text-xs sm:text-sm">{option}</span>
                        </div>
                        {isSelected && <Check className="h-4 w-4 text-cyan-400 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Stepper Footer Controls */}
            <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center sm:justify-between pt-3 sm:pt-4 border-t border-slate-800">
              <div className="flex items-center justify-between gap-2 w-full sm:w-auto">
                <Button
                  variant="outline"
                  disabled={currentIndex === 0}
                  onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
                  className="rounded-xl border-slate-700 bg-slate-800 px-3 py-2 text-xs sm:text-sm text-slate-300 hover:bg-slate-700 hover:text-white"
                >
                  <ChevronLeft className="h-4 w-4 mr-1" />
                  Previous
                </Button>

                {currentIndex < total - 1 ? (
                  <Button
                    onClick={() => setCurrentIndex((prev) => Math.min(total - 1, prev + 1))}
                    className="rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-lg shadow-cyan-500/25 hover:brightness-110"
                  >
                    Next
                    <ChevronRight className="h-4 w-4 ml-1" />
                  </Button>
                ) : (
                  <Button
                    onClick={() => setShowConfirmSubmit(true)}
                    className="rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-lg shadow-emerald-500/25 hover:brightness-110"
                  >
                    Finish Test 🎯
                  </Button>
                )}
              </div>

              <Button
                onClick={() => setShowConfirmSubmit(true)}
                className="w-full sm:w-auto rounded-xl bg-slate-800/90 border border-slate-700 text-xs sm:text-sm font-semibold text-slate-200 hover:bg-slate-700 hover:text-white"
              >
                Submit Test ({answeredCount}/{total})
              </Button>
            </div>
          </div>
        ) : (
          /* Detailed Test Results Breakdown Screen */
          <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-8 p-6 sm:p-8 animate-in fade-in zoom-in-95 duration-500">
            {/* Top Score Summary Banner */}
            <div className="rounded-3xl border border-amber-500/40 bg-slate-900/90 p-8 text-center shadow-2xl backdrop-blur-xl space-y-6">
              <div className="relative mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-tr from-amber-500/20 via-amber-400/30 to-yellow-500/20 ring-1 ring-amber-500/40 shadow-xl shadow-amber-500/20">
                <Trophy className="h-10 w-10 text-amber-400 animate-bounce" />
              </div>

              <div>
                <h2 className="text-3xl font-black text-white tracking-tight sm:text-4xl">
                  Test Results Breakdown
                </h2>
                <p className="text-sm text-slate-400 mt-1">{documentName}</p>
              </div>

              {/* Stats Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="rounded-2xl bg-slate-800/60 p-4 border border-slate-700/60">
                  <p className="text-xs text-slate-400 font-semibold">FINAL SCORE</p>
                  <p className="text-2xl font-black text-emerald-400 mt-1">{score} / {total}</p>
                </div>
                <div className="rounded-2xl bg-slate-800/60 p-4 border border-slate-700/60">
                  <p className="text-xs text-slate-400 font-semibold">ACCURACY</p>
                  <p className="text-2xl font-black text-cyan-400 mt-1">{accuracy}%</p>
                </div>
                <div className="rounded-2xl bg-slate-800/60 p-4 border border-slate-700/60">
                  <p className="text-xs text-slate-400 font-semibold">TIME SPENT</p>
                  <p className="text-2xl font-black text-indigo-400 mt-1">{formatTime(timeSpentSec)}</p>
                </div>
                <div className="rounded-2xl bg-slate-800/60 p-4 border border-slate-700/60">
                  <p className="text-xs text-slate-400 font-semibold">GRADE</p>
                  <p className="text-2xl font-black text-amber-400 mt-1">
                    {accuracy >= 90 ? "A+" : accuracy >= 75 ? "A" : accuracy >= 60 ? "B" : "C"}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap justify-center gap-4 pt-2">
                <Button
                  onClick={handleRetake}
                  variant="outline"
                  className="rounded-2xl border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 hover:text-white"
                >
                  <RotateCcw className="h-4 w-4 mr-2" />
                  Retake Test
                </Button>
                <Button
                  onClick={onClose}
                  className="rounded-2xl bg-gradient-to-r from-cyan-500 to-indigo-600 px-6 font-bold text-white shadow-lg hover:brightness-110"
                >
                  Back to Sparks AI
                </Button>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-5 shadow-xl">
                <h3 className="mb-3 text-sm font-extrabold uppercase tracking-wider text-slate-200">
                  Type-wise Score
                </h3>
                <div className="space-y-2">
                  {Object.entries(typeStats).map(([type, stat]) => (
                    <div key={type} className="flex items-center justify-between rounded-2xl bg-slate-800/70 px-3 py-2 text-xs">
                      <span className="font-semibold text-slate-300">{getQuestionTypeLabel(type as QuizQuestion["type"])}</span>
                      <span className="font-extrabold text-cyan-300">{stat.correct}/{stat.total}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-5 shadow-xl">
                <h3 className="mb-3 text-sm font-extrabold uppercase tracking-wider text-slate-200">
                  Suggested Revision Plan
                </h3>
                <p className="text-xs leading-relaxed text-slate-400">
                  {weakTypes.length
                    ? `Revise ${weakTypes.join(", ")} first, then re-attempt wrong questions and read each explanation carefully.`
                    : "Strong performance across all question types. Re-attempt flagged questions once for retention."}
                </p>
              </div>
            </div>

            {/* Question-by-Question Review List */}
            <div className="space-y-4">
              <h3 className="text-lg font-bold text-slate-200 flex items-center gap-2">
                <FileText className="h-5 w-5 text-cyan-400" />
                Question Performance Review
              </h3>

              {questions.map((item, idx) => {
                const userAns = selectedAnswers[idx];
                const isCorrect = isQuizAnswerCorrect(item, userAns);

                return (
                  <div
                    key={idx}
                    className={cn(
                      "rounded-3xl border p-6 space-y-4 backdrop-blur-xl transition-all",
                      isCorrect
                        ? "bg-emerald-950/20 border-emerald-500/30"
                        : "bg-rose-950/20 border-rose-500/30"
                    )}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-slate-800 text-xs font-bold text-slate-300">
                          Q{idx + 1}
                        </span>
                        <span
                          className={cn(
                            "rounded-full px-3 py-0.5 text-xs font-extrabold border",
                            isCorrect
                              ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/40"
                              : "bg-rose-500/20 text-rose-400 border-rose-500/40"
                          )}
                        >
                          {isCorrect ? "Correct ✓" : "Incorrect ✗"}
                        </span>
                      </div>
                    </div>

                    <p className="text-base font-semibold text-slate-100">{item.question}</p>

                    <div className="grid gap-2 sm:grid-cols-2 text-xs">
                      <div className="rounded-xl bg-slate-900/80 p-3 border border-slate-800">
                        <span className="text-slate-400 block mb-1">Your Answer:</span>
                        <span className={cn("font-bold", isCorrect ? "text-emerald-400" : "text-rose-400")}>
                          {userAns ? getSelectedAnswers(userAns).join(", ") : "Not Answered"}
                        </span>
                      </div>
                      <div className="rounded-xl bg-slate-900/80 p-3 border border-slate-800">
                        <span className="text-slate-400 block mb-1">Correct Answer:</span>
                        <span className="font-bold text-emerald-400">{getCorrectAnswers(item).join(", ")}</span>
                      </div>
                    </div>

                    <div className="rounded-xl bg-slate-900/60 p-3.5 text-xs text-slate-300 border border-slate-800/80 leading-relaxed">
                      <span className="font-bold text-cyan-400 block mb-1">AI Explanation:</span>
                      {item.explanation}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Test Submission Confirmation Modal Popup */}
        {showConfirmSubmit && createPortal(
          <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-4 animate-in fade-in duration-200">
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              className="relative max-w-md w-full rounded-3xl bg-slate-900 border border-slate-700/80 p-6 text-center shadow-2xl space-y-5"
            >
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 mx-auto shadow-lg shadow-cyan-500/10">
                <AlertCircle className="h-8 w-8 text-cyan-400" />
              </div>

              <div className="space-y-1.5">
                <h3 className="text-xl sm:text-2xl font-extrabold text-slate-100 tracking-tight">
                  Confirm Test Submission 🎯
                </h3>
                <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                  Are you sure you want to finish and submit your exam test now?
                </p>
              </div>

              {/* Summary Status Pills */}
              <div className="grid grid-cols-2 gap-2.5 text-xs text-left">
                <div className="rounded-2xl bg-slate-800/80 p-3.5 border border-slate-700/80">
                  <span className="text-slate-400 block text-[11px] mb-0.5 font-medium">Answered Questions</span>
                  <span className="font-bold text-emerald-400 text-sm">{answeredCount} / {total}</span>
                </div>
                <div className="rounded-2xl bg-slate-800/80 p-3.5 border border-slate-700/80">
                  <span className="text-slate-400 block text-[11px] mb-0.5 font-medium">Unanswered</span>
                  <span className={cn("font-bold text-sm", total - answeredCount > 0 ? "text-amber-400" : "text-slate-400")}>
                    {total - answeredCount} Qs
                  </span>
                </div>
              </div>

              {total - answeredCount > 0 && (
                <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3 text-xs text-amber-300 flex items-center justify-center gap-2 font-medium">
                  <AlertCircle className="h-4 w-4 text-amber-400 shrink-0" />
                  <span>You have {total - answeredCount} unanswered question{total - answeredCount > 1 ? "s" : ""}!</span>
                </div>
              )}

              {/* Action buttons */}
              <div className="flex items-center gap-3 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowConfirmSubmit(false)}
                  className="flex-1 rounded-xl border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white"
                >
                  Review Answers
                </Button>

                <Button
                  type="button"
                  onClick={() => {
                    setShowConfirmSubmit(false);
                    setSubmitted(true);
                  }}
                  className="flex-1 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 font-bold text-white shadow-lg shadow-emerald-500/25 hover:brightness-110"
                >
                  Confirm & Submit
                </Button>
              </div>
            </motion.div>
          </div>,
          window.document.body
        )}

        {/* Exit Test Confirmation Modal Popup */}
        {showConfirmExit && createPortal(
          <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-4 animate-in fade-in duration-200">
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              className="relative max-w-md w-full rounded-3xl bg-slate-900 border border-slate-700/80 p-6 text-center shadow-2xl space-y-5"
            >
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-500/10 text-rose-400 border border-rose-500/30 mx-auto shadow-lg shadow-rose-500/10">
                <AlertTriangle className="h-8 w-8 text-rose-400" />
              </div>

              <div className="space-y-1.5">
                <h3 className="text-xl sm:text-2xl font-extrabold text-slate-100 tracking-tight">
                  Exit Test Confirmation ⚠️
                </h3>
                <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                  Are you sure you want to exit the exam? Your current progress and marked answers will be lost.
                </p>
              </div>

              {/* Action buttons */}
              <div className="flex items-center gap-3 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowConfirmExit(false)}
                  className="flex-1 rounded-xl border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white font-medium"
                >
                  Continue Test
                </Button>

                <Button
                  type="button"
                  onClick={() => {
                    setShowConfirmExit(false);
                    onClose();
                  }}
                  className="flex-1 rounded-xl bg-gradient-to-r from-rose-500 to-red-600 font-bold text-white shadow-lg shadow-rose-500/25 hover:brightness-110"
                >
                  Yes, Exit Test
                </Button>
              </div>
            </motion.div>
          </div>,
          window.document.body
        )}
      </div>
    </AnimatePresence>,
    window.document.body
  );
}

function CelebrationModal({
  score,
  total,
  onClose,
}: {
  score: number;
  total: number;
  onClose: () => void;
}) {
  const [mounted, setMounted] = useState(false);
  const particles = useMemo(() => Array.from({ length: 45 }), []);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/75 backdrop-blur-md p-4 animate-in fade-in duration-300">
        {/* Background Crackers & Fireworks Particles */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          {particles.map((_, i) => {
            const angle = (i / particles.length) * 360;
            const distance = 140 + (i % 6) * 55;
            const x = Math.cos((angle * Math.PI) / 180) * distance;
            const y = Math.sin((angle * Math.PI) / 180) * distance;
            const colors = ["#f59e0b", "#10b981", "#06b6d4", "#6366f1", "#ec4899", "#8b5cf6", "#eab308"];
            const color = colors[i % colors.length];

            return (
              <motion.div
                key={i}
                initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
                animate={{
                  x: [0, x, x * 1.3],
                  y: [0, y, y + 50],
                  scale: [0, 1.8, 0],
                  opacity: [1, 1, 0],
                  rotate: [0, 360],
                }}
                transition={{
                  duration: 2.2,
                  repeat: Infinity,
                  repeatDelay: 0.3,
                  delay: (i % 10) * 0.08,
                  ease: "easeOut",
                }}
                style={{
                  position: "absolute",
                  left: "50%",
                  top: "45%",
                  width: i % 2 === 0 ? "10px" : "15px",
                  height: i % 2 === 0 ? "10px" : "15px",
                  borderRadius: i % 3 === 0 ? "50%" : "3px",
                  backgroundColor: color,
                  boxShadow: `0 0 14px ${color}`,
                }}
              />
            );
          })}
        </div>

        {/* Congratulations Popup Card */}
        <motion.div
          initial={{ scale: 0.8, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.8, opacity: 0, y: 20 }}
          className="relative max-w-md w-full rounded-3xl bg-background/95 border border-amber-500/40 p-7 text-center shadow-2xl backdrop-blur-2xl space-y-5"
        >
          {/* Trophy & Glow */}
          <div className="relative mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-tr from-amber-500/20 via-amber-400/30 to-yellow-500/20 ring-1 ring-amber-500/40 shadow-xl shadow-amber-500/20">
            <Trophy className="h-10 w-10 text-amber-400 animate-bounce" />
          </div>

          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-3 py-1 text-xs font-extrabold text-amber-600 dark:text-amber-300 ring-1 ring-amber-500/30">
              <Sparkles className="h-3.5 w-3.5" />
              100% Score Achieved!
            </div>
            <h2 className="text-2xl font-extrabold tracking-tight bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-500 bg-clip-text text-transparent sm:text-3xl">
              Congratulations! 🎉
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Outstanding work! You answered all <span className="font-bold text-foreground">{total}/{total}</span> questions correctly!
            </p>
          </div>

          <div className="rounded-2xl bg-muted/40 p-4 ring-1 ring-border/50 flex items-center justify-around">
            <div>
              <p className="text-[11px] text-muted-foreground font-semibold">SCORE</p>
              <p className="text-lg font-extrabold text-emerald-500">{score}/{total}</p>
            </div>
            <div className="h-8 w-px bg-border/60" />
            <div>
              <p className="text-[11px] text-muted-foreground font-semibold">ACCURACY</p>
              <p className="text-lg font-extrabold text-amber-400">100%</p>
            </div>
          </div>

          <Button
            onClick={onClose}
            className="w-full rounded-full bg-gradient-to-r from-amber-500 via-yellow-500 to-amber-600 px-6 py-3 text-sm font-bold text-slate-950 shadow-xl shadow-amber-500/25 transition-all hover:scale-105 hover:from-amber-400 hover:to-yellow-400"
          >
            Awesome! Continue
          </Button>
        </motion.div>
      </div>
    </AnimatePresence>,
    window.document.body
  );
}

function QuizPanel({
  document,
  questions,
  generating,
  uploading,
  quizCount,
  onCountChange,
  onGenerate,
  onUpload,
}: {
  document: StudyDocument | null;
  questions: QuizQuestion[];
  generating: boolean;
  uploading: boolean;
  quizCount: QuizCount;
  onCountChange: (count: QuizCount) => void;
  onGenerate: () => Promise<void>;
  onUpload?: (file: File) => Promise<void>;
}) {
  const busy = generating || uploading;
  const ready = questions.length === quizCount;
  const actionLabel = uploading ? "Uploading PDF…" : generating ? "Generating…" :
    !document ? "Choose PDF" : ready ? "Regenerate" : `Generate ${quizCount} questions`;

  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, string>>({});
  const [checked, setChecked] = useState(false);
  const [showCelebration, setShowCelebration] = useState(false);
  const [isTestModeOpen, setIsTestModeOpen] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && onUpload) {
      void onUpload(file);
    }
    e.target.value = "";
  };

  useEffect(() => {
    setSelectedAnswers({});
    setChecked(false);
    setShowCelebration(false);
  }, [questions]);

  const answeredCount = Object.keys(selectedAnswers).length;
  const score = questions.reduce(
    (total, item, index) => total + (isQuizAnswerCorrect(item, selectedAnswers[index]) ? 1 : 0),
    0
  );

  const handleCheck = () => {
    setChecked(true);
    if (questions.length > 0 && score === questions.length) {
      setShowCelebration(true);
    }
  };

  const handleDownloadQuizPdf = async () => {
    if (!questions || questions.length === 0) return;
    setDownloadingPdf(true);
    try {
      const res = await fetch("/api/study-search/quiz-to-pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          documentTitle: document?.fileName || "Course Study Material",
          questions,
        }),
      });

      if (!res.ok) throw new Error("Failed to generate Quiz PDF");

      const contentType = res.headers.get("content-type") || "";
      const blob = await res.blob();
      const downloadUrl = window.URL.createObjectURL(blob);

      if (contentType.includes("text/html")) {
        const win = window.open(downloadUrl, "_blank");
        if (!win) {
          toast.error("Pop-up blocked. Please allow pop-ups to view/print your Quiz PDF.");
        } else {
          toast.success("Quiz PDF ready! Use 'Save as PDF' in the print view.");
        }
      } else {
        const a = window.document.createElement("a");
        a.href = downloadUrl;
        a.download = `${(document?.fileName || "Quiz_Paper").replace(/[^a-zA-Z0-9_\-]/g, "_")}_Quiz_Exam_Paper.pdf`;
        window.document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(downloadUrl);
        toast.success("Quiz PDF generated & downloaded!");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to download Quiz PDF");
    } finally {
      setDownloadingPdf(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center w-full flex-1 min-h-full my-auto py-4 sm:py-8">
      <input
        type="file"
        ref={fileInputRef}
        accept=".pdf,application/pdf"
        className="hidden"
        onChange={handleFileChange}
      />
      <section
        aria-labelledby="exam-practice-title"
        className="mx-auto my-auto w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900/60 p-5 text-left sm:p-7"
      >
        <div className="flex items-center gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-slate-800 bg-slate-950/70 text-emerald-400">
            {ready ? (
              <CheckCircle2 className="size-5" strokeWidth={1.6} aria-hidden="true" />
            ) : (
              <ListChecks className="size-5 text-cyan-400" strokeWidth={1.6} aria-hidden="true" />
            )}
          </span>
          <div className="min-w-0">
            <h3 id="exam-practice-title" className="text-xl font-semibold tracking-tight text-slate-50 sm:text-2xl">
              {ready ? "Your exam is ready" : "Create a practice exam"}
            </h3>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-400">
              <FileText className="size-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate" title={document?.fileName}>{document?.fileName || "Choose a PDF to get started"}</span>
            </p>
          </div>
        </div>

        <dl className="my-6 grid grid-cols-3 divide-x divide-slate-800 border-y border-slate-800 py-4 text-center">
          <div>
            <dt className="text-xs text-slate-400">Questions</dt>
            <dd className="mt-1 text-sm font-semibold text-slate-100 sm:text-base">{quizCount}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-400">Duration</dt>
            <dd className="mt-1 text-sm font-semibold text-slate-100 sm:text-base">{quizCount} min</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-400">Format</dt>
            <dd className="mt-1 text-sm font-semibold text-slate-100 sm:text-base">MCQ</dd>
          </div>
        </dl>

        <div className="flex flex-col gap-3 sm:flex-row">
          {ready && (
            <Button
              type="button"
              disabled={busy}
              onClick={() => setIsTestModeOpen(true)}
              className="h-11 rounded-lg text-sm font-semibold sm:flex-1"
            >
              Start exam
            </Button>
          )}
          <Button
            type="button"
            disabled={busy}
            onClick={() => {
              if (!document) {
                fileInputRef.current?.click();
                return;
              }
              void onGenerate();
            }}
            variant={ready ? "outline" : "default"}
            className="h-11 rounded-lg text-sm font-medium sm:flex-1"
          >
            {!busy && !document && <Upload className="size-4" aria-hidden="true" />}
            {!busy && ready && <RotateCcw className="size-4" aria-hidden="true" />}
            <span aria-live="polite">{actionLabel}</span>
          </Button>
        </div>
      </section>

      {showCelebration && (
        <CelebrationModal
          score={score}
          total={questions.length}
          onClose={() => setShowCelebration(false)}
        />
      )}

      {isTestModeOpen && (
        <FullTestModeModal
          documentName={document?.fileName || "Course Study Material"}
          questions={questions}
          onClose={() => setIsTestModeOpen(false)}
        />
      )}
    </div>
  );
}

function DoubtPanel({
  document,
  messages,
  busy,
  remainingDoubts,
  onAsk,
  onUpload,
}: {
  document: StudyDocument | null;
  messages: ChatMessage[];
  busy: boolean;
  remainingDoubts: number;
  onAsk: (question: string) => Promise<void>;
  onUpload?: (file: File) => Promise<void>;
}) {
  const [question, setQuestion] = useTextDraft("question");
  const endRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && onUpload) {
      void onUpload(file);
    }
    e.target.value = "";
  };

  const canAsk = Boolean(document) && question.trim().length >= 3 && remainingDoubts > 0 && !busy;
  const isChatting = messages.length > 0;

  const ALL_PROMPT_SETS = [
    [
      "Summarize only the real study topics from this PDF",
      "List the formulas and definitions found in this PDF",
      "Create 3 exam questions from this PDF content",
      "Explain the main concept from this PDF step-by-step",
    ],
    [
      "What questions can be asked from this PDF?",
      "Give a 60-second recap using only this PDF",
      "What are 5 key terms from this PDF I must memorize?",
      "Explain this PDF as if I am a beginner",
    ],
    [
      "Compare the main ideas mentioned in this PDF",
      "What real-world applications are mentioned in this PDF?",
      "What assumptions or limitations are stated in this PDF?",
      "Generate a practice problem from this PDF with solution",
    ],
    [
      "What are the key exam takeaways from this PDF?",
      "Provide a cheat sheet from this PDF only",
      "Explain the trickiest PDF concept in simple terms",
      "Create 3 true/false questions from this PDF",
    ],
  ];

  const currentPromptIndex = Math.floor(messages.length / 2) % ALL_PROMPT_SETS.length;
  const quickPrompts = ALL_PROMPT_SETS[currentPromptIndex];

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, busy]);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!canAsk) return;
    const nextQuestion = question.trim();
    setQuestion("");
    void onAsk(nextQuestion);
  };

  const handleChipClick = (promptText: string) => {
    if (!document || remainingDoubts <= 0 || busy) return;
    void onAsk(promptText);
  };

  return (
    <div className="flex flex-col w-full flex-1 h-full justify-between py-2 sm:py-4">
      <input
        type="file"
        ref={fileInputRef}
        accept=".pdf,application/pdf"
        className="hidden"
        onChange={handleFileChange}
      />
      {!isChatting ? (
        <>
          <div className="my-auto flex flex-col items-center justify-center py-6 text-center w-full max-w-2xl mx-auto space-y-6 animate-in fade-in zoom-in-95 duration-300">
            {document && (
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3.5 py-1 text-[11px] font-semibold text-emerald-400 border border-emerald-500/25 shadow-sm max-w-md sm:max-w-lg mb-1 truncate"
              >
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                <span className="truncate">
                  PDF Indexed: <span className="font-normal text-slate-300">{document.fileName}</span>
                </span>
              </motion.div>
            )}
            <div className="space-y-2">
              <h2
                style={{ fontFamily: "var(--font-poppins), sans-serif" }}
                className="text-2xl sm:text-3xl md:text-4xl font-extrabold tracking-tight text-slate-100 flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <span>What can I help with today?</span>
                <Sparkles className="h-7 w-7 sm:h-8 sm:w-8 text-violet-400 animate-pulse shrink-0" />
              </h2>
              <p className="text-xs sm:text-sm text-slate-400 max-w-md mx-auto leading-relaxed">
                Ask anything from your indexed PDF document. Answers are strictly grounded with exact page citations.
              </p>
            </div>

            {/* Gemini Quick Suggestion Chips */}
            {document && remainingDoubts > 0 && (
              <div className="w-full max-w-xl space-y-2 pt-2">
                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Suggested Questions</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-left">
                  {quickPrompts.map((chip, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleChipClick(chip)}
                      disabled={busy}
                      className="flex items-center gap-2 rounded-2xl bg-slate-900/60 hover:bg-slate-800/80 p-3.5 text-xs font-medium text-slate-200 border border-slate-800 transition-all hover:border-violet-500/40 hover:scale-[1.01] text-left group"
                    >
                      <Lightbulb className="h-4 w-4 text-violet-400 group-hover:text-fuchsia-400 shrink-0" />
                      <span className="truncate">{chip}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Gemini Centered Bottom Floating Input Bar */}
          <form onSubmit={submit} className="relative group w-full max-w-xl sm:max-w-2xl mx-auto mt-auto pt-4 pb-16 sm:pb-0 px-2 sm:px-0">
            <div className="absolute -inset-0.5 rounded-full bg-gradient-to-r from-violet-500 via-fuchsia-500 to-cyan-500 opacity-15 blur-sm transition duration-500 group-hover:opacity-30 group-focus-within:opacity-40 group-focus-within:blur-md" />
            <div
              onClick={() => {
                if (!document && !busy) {
                  fileInputRef.current?.click();
                }
              }}
              className={cn(
                "relative flex items-center rounded-full bg-white/5 px-4 sm:px-6 py-3.5 sm:py-4.5 shadow-2xl backdrop-blur-md border border-white/10 focus-within:ring-2 focus-within:ring-violet-500 hover:bg-white/10 transition-all",
                !document && "cursor-pointer"
              )}
            >
              <Sparkles className="h-4.5 w-4.5 sm:h-5 sm:w-5 text-violet-400 shrink-0 mr-2 sm:mr-3 animate-pulse" />
              <input
                type="text"
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                onClick={(e) => {
                  if (!document && !busy) {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                disabled={!document || remainingDoubts <= 0}
                placeholder={
                  document
                    ? remainingDoubts <= 0
                      ? "Free questions used up"
                      : "Ask Sparks AI anything from your PDF..."
                    : "Upload a PDF first from the Hub to ask doubts"
                }
                className="w-full bg-transparent text-sm sm:text-base text-slate-100 placeholder:text-slate-500 focus:outline-none disabled:cursor-not-allowed font-medium"
              />
              <div className="ml-3 flex items-center shrink-0">
                <Button
                  type={document ? "submit" : "button"}
                  disabled={document ? !canAsk : busy}
                  onClick={(e) => {
                    if (!document) {
                      e.stopPropagation();
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  className="h-10 w-10 sm:h-11 sm:w-11 rounded-full bg-gradient-to-r from-violet-600/80 to-fuchsia-600/80 p-0 text-white shadow-lg backdrop-blur-sm transition-all hover:scale-105 disabled:opacity-40 disabled:hover:scale-100 flex items-center justify-center border border-white/10"
                  aria-label="Ask doubt"
                >
                  <Send className="h-4 w-4 sm:h-5 sm:w-5" />
                </Button>
              </div>
            </div>
          </form>
        </>
      ) : (
        <>
          <div className="scrollbar-thin my-4 min-h-0 flex-1 space-y-4 overflow-y-auto bg-transparent p-1 sm:p-2">
            {messages.map((message) => {
              const isStudent = message.role === "student";

              return (
                <div
                  key={message.id}
                  className={cn(
                    "flex items-start gap-2.5 transition-all duration-300",
                    isStudent ? "justify-end" : "justify-start"
                  )}
                >
                  {!isStudent && (
                    <div className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-tr from-violet-500/20 via-fuchsia-500/20 to-cyan-500/20 ring-1 ring-violet-500/40 text-violet-400 shadow-sm">
                      <Sparkles className="h-3.5 w-3.5" />
                    </div>
                  )}

                  <div
                    className={cn(
                      "min-w-0 w-fit max-w-[85%] sm:max-w-[78%] rounded-3xl px-4 py-3 text-sm shadow-md transition-all",
                      isStudent
                        ? "rounded-tr-sm bg-gradient-to-r from-violet-600 via-fuchsia-600 to-cyan-600 text-white shadow-violet-500/15 font-medium"
                        : message.found === false
                          ? "rounded-tl-sm bg-amber-500/10 text-amber-900 ring-1 ring-amber-500/30 dark:text-amber-200"
                          : "rounded-tl-sm bg-slate-900/90 backdrop-blur-xl text-slate-100 ring-1 ring-violet-500/20 border border-violet-500/10 shadow-xl"
                    )}
                  >
                    {isStudent ? (
                      <p className="whitespace-pre-wrap leading-relaxed font-medium">{message.text}</p>
                    ) : (
                      <FormattedAnswer text={message.text} />
                    )}

                    {message.sources && message.sources.length > 0 && (
                      <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-800 pt-2.5">
                        <span className="text-[11px] font-semibold text-slate-400 mr-1">
                          Sources:
                        </span>
                        {message.sources.map((source) => (
                          <span
                            key={`${message.id}-${source.pageNumber}-${source.score}`}
                            className="inline-flex items-center gap-1 rounded-full bg-violet-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-violet-400 ring-1 ring-violet-500/25 transition-all hover:bg-violet-500/20"
                          >
                            <FileText className="h-3 w-3 text-violet-400" />
                            Page {source.pageNumber}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
            {busy && (
              <div className="flex items-center gap-2.5 rounded-3xl bg-slate-900/90 px-4 py-3 text-xs font-semibold text-slate-300 ring-1 ring-violet-500/30 w-fit backdrop-blur-xl shadow-lg animate-pulse">
                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-violet-500/20 text-violet-400">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                </div>
                Sparks AI is searching PDF chunks...
              </div>
            )}
            {!busy && remainingDoubts > 0 && (
              <div className="pt-3 pb-1 space-y-2 animate-in fade-in duration-300">
                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  Suggested Questions
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-left">
                  {quickPrompts.map((chip, idx) => (
                    <button
                      key={`chat-chip-${idx}`}
                      type="button"
                      onClick={() => handleChipClick(chip)}
                      disabled={busy}
                      className="flex items-center gap-2 rounded-2xl bg-slate-900/80 hover:bg-slate-800/90 p-3 text-xs font-medium text-slate-200 border border-slate-800 transition-all hover:border-violet-500/40 hover:scale-[1.01] text-left group"
                    >
                      <Lightbulb className="h-4 w-4 text-violet-400 group-hover:text-fuchsia-400 shrink-0" />
                      <span className="truncate">{chip}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Active Chat Input Bar */}
          <form onSubmit={submit} className="relative group mt-3">
            <div className="absolute -inset-0.5 rounded-full bg-gradient-to-r from-violet-500 via-fuchsia-500 to-cyan-500 opacity-15 blur-sm transition duration-500 group-hover:opacity-30 group-focus-within:opacity-40 group-focus-within:blur-md" />
            <div className="relative flex items-center rounded-full bg-white/5 px-6 py-4.5 sm:py-5 shadow-2xl backdrop-blur-md border border-white/10 focus-within:ring-2 focus-within:ring-violet-500/70 hover:bg-white/10 transition-all">
              <input
                type="text"
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                disabled={!document || remainingDoubts <= 0}
                placeholder={
                  document
                    ? remainingDoubts <= 0
                      ? "Free questions used up"
                      : "Ask follow-up question..."
                    : "Upload a PDF first to ask doubts"
                }
                className="w-full bg-transparent text-sm sm:text-base text-slate-100 placeholder:text-slate-500 focus:outline-none disabled:cursor-not-allowed"
              />
              <div className="ml-3 flex items-center shrink-0">
                <Button
                  type="submit"
                  disabled={!canAsk}
                  className="h-11 w-11 rounded-full bg-gradient-to-r from-violet-600/80 to-fuchsia-600/80 p-0 text-white shadow-md backdrop-blur-sm transition-all hover:scale-105 disabled:opacity-40 disabled:hover:scale-100 flex items-center justify-center border border-white/10"
                  aria-label="Ask doubt"
                >
                  <Send className="h-5 w-5" />
                </Button>
              </div>
            </div>
          </form>
        </>
      )}
    </div>
  );
}

const pdfFormats = [
  ["auto", "Auto"],
  ["english", "English"],
  ["hindi", "Hindi (हिन्दी)"],
  ["maths", "Science & Maths"],
  ["code", "Code"],
  ["summary", "Summary"],
] as const;
type PdfFormat = (typeof pdfFormats)[number][0];

function TextToPdfPanel({
  busy,
  format,
  onFormatChange,
  generated,
  onGenerate,
  onSaveAsPdf,
  onDownload,
}: {
  busy: boolean;
  format: PdfFormat;
  onFormatChange: (format: PdfFormat) => void;
  generated: { text: string; format: PdfFormat } | null;
  onGenerate: (text: string, tag?: Exclude<PdfFormat, "auto">) => Promise<void>;
  onSaveAsPdf: () => void;
  onDownload: () => void;
}) {
  const [text, setText, draftFailed] = useTextDraft("pdf-studio");
  const pdfReady = generated?.format === format && generated.text === text.trim();

  const trimmedTextLength = text.trim().length;
  const textLength = text.length;
  const canGenerate = trimmedTextLength >= TEXT_TO_PDF_MIN_CHARS && trimmedTextLength <= TEXT_TO_PDF_MAX_CHARS && !busy;
  const isMultiLine = text.includes("\n") || text.length > 70;

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!canGenerate) return;
    if (pdfReady) return onSaveAsPdf();
    void onGenerate(text.trim(), format === "auto" ? undefined : format);
  };

  return (
    <div className="flex flex-col items-center justify-between w-full flex-1 h-full py-2 sm:py-4 px-2 sm:px-4 overflow-y-auto min-h-full">
      {/* Upper Content: Title, Subtitle & Actions */}
      <div className="my-auto flex flex-col items-center justify-center py-2 sm:py-6 text-center w-full max-w-2xl sm:max-w-3xl md:max-w-4xl mx-auto space-y-4 sm:space-y-6 animate-in fade-in zoom-in-95 duration-300">
        <div className="space-y-2 sm:space-y-3 w-full">
          <h3
            style={{ fontFamily: "var(--font-poppins), sans-serif" }}
            className="text-xl sm:text-3xl md:text-4xl font-extrabold tracking-tight text-slate-100 flex items-center justify-center gap-2"
          >
            <span>Create Formatted Study Notes</span>
            <FileText className="h-6 w-6 sm:h-8 sm:w-8 text-emerald-400 shrink-0" />
          </h3>
          <p className="text-xs sm:text-sm text-slate-400 max-w-md mx-auto leading-relaxed px-2">
            Paste your rough notes or study material below to generate beautifully styled, print-ready PDF notes.
          </p>
          <fieldset disabled={busy} className="mx-auto max-w-2xl">
            <legend className="mx-auto mb-2 text-xs font-medium text-slate-300">PDF format</legend>
            <div className="flex flex-wrap justify-center gap-2">
              {pdfFormats.map(([value, label]) => (
                <label key={value} className={busy ? "cursor-wait opacity-60" : "cursor-pointer"}>
                  <input type="radio" name="pdf-format" value={value} checked={format === value}
                    onChange={() => onFormatChange(value)} className="peer sr-only" />
                  <span className="inline-flex min-h-10 items-center rounded-lg border border-slate-700 bg-slate-900 px-3 text-sm font-medium text-slate-300 peer-checked:border-[var(--action-bg)] peer-checked:bg-[var(--action-bg)] peer-checked:text-[color:var(--action-text)] peer-checked:ring-1 peer-checked:ring-white/50 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-white">
                    {label}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          {text && <div className="text-xs text-slate-400">
            {draftFailed ? "Autosave unavailable. Copy your notes before leaving." : "Draft saved in this browser."}
            <button type="button" className="ml-3 underline" onClick={() => setText("")}>Clear draft</button>
          </div>}

          {pdfReady && (
            <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
              <Button
                type="button"
                onClick={onSaveAsPdf}
                className="rounded-[15px] bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 px-5 py-2.5 text-xs sm:text-sm font-bold text-white shadow-lg transition-all animate-in fade-in slide-in-from-top-2 duration-300"
              >
                Preview
              </Button>
              <Button
                type="button"
                onClick={onDownload}
                className="rounded-[15px] bg-cyan-600 hover:bg-cyan-500 px-5 py-2.5 text-xs sm:text-sm font-bold text-white shadow-lg transition-all animate-in fade-in slide-in-from-top-2 duration-300"
              >
                Download PDF
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Input Form Pinned to Bottom Dock */}
      <form onSubmit={submit} className="mt-auto flex flex-col items-center gap-3 w-full max-w-2xl sm:max-w-3xl mx-auto pt-2 pb-16 sm:pb-4 shrink-0 px-2 sm:px-0">
        <div
          className={cn(
            "relative group w-full mx-auto transition-all duration-500 ease-in-out",
            isMultiLine ? "max-w-2xl sm:max-w-3xl" : "max-w-xl sm:max-w-2xl"
          )}
        >
          <div
            className={cn(
              "absolute -inset-0.5 bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 opacity-40 blur-md transition-all duration-500 group-hover:opacity-75 group-focus-within:opacity-100 group-focus-within:blur-lg",
              isMultiLine ? "rounded-3xl" : "rounded-full"
            )}
          />
          <div
            className={cn(
              "relative flex bg-slate-900/90 backdrop-blur-2xl px-4 sm:px-6 py-3 sm:py-4 shadow-2xl border border-slate-800 transition-all duration-300 focus-within:ring-2 focus-within:ring-emerald-500/60",
              isMultiLine ? "rounded-3xl items-end" : "rounded-full items-center"
            )}
          >
            <textarea
              rows={1}
              value={text}
              onChange={(event) => setText(event.target.value)}
              maxLength={TEXT_TO_PDF_MAX_CHARS}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  if (canGenerate) submit(e);
                }
              }}
              placeholder="Paste notes or summary to generate a PDF..."
              className="w-full bg-transparent text-xs sm:text-base text-slate-100 placeholder:text-slate-500 focus:outline-none disabled:cursor-not-allowed resize-none min-h-[32px] max-h-[220px] overflow-y-auto leading-relaxed py-1 font-medium"
              onInput={(e) => {
                const target = e.target as HTMLTextAreaElement;
                target.style.height = "auto";
                target.style.height = `${Math.min(target.scrollHeight, 220)}px`;
              }}
            />
            <div className="ml-2 sm:ml-3 flex shrink-0 items-end gap-2 self-end pb-0.5">
              <span
                className={cn(
                  "mb-2 min-w-[64px] text-right text-[10px] font-semibold tabular-nums sm:min-w-[76px] sm:text-[11px]",
                  textLength >= TEXT_TO_PDF_MAX_CHARS
                    ? "text-amber-300"
                    : trimmedTextLength > 0 && trimmedTextLength < TEXT_TO_PDF_MIN_CHARS
                      ? "text-slate-500"
                      : "text-slate-400"
                )}
              >
                {textLength}/{TEXT_TO_PDF_MAX_CHARS}
              </span>
              <Button
                type="submit"
                disabled={!canGenerate}
                className="h-9 w-9 sm:h-11 sm:w-11 rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 p-0 text-white shadow-md transition-all hover:scale-105 disabled:opacity-40 disabled:hover:scale-100"
                aria-label="Generate PDF"
              >
                {busy ? <Loader2 className="h-4 w-4 sm:h-5 sm:w-5 animate-spin" /> : <Sparkles className="h-4 w-4 sm:h-5 sm:w-5" />}
              </Button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}

const RESUME_SAMPLE: ResumeMakerInput = {
  fullName: "Asha Sharma",
  email: "asha@example.com",
  phone: "+91 98765 43210",
  location: "Indore, India",
  links: "github.com/asha-dev | linkedin.com/in/asha-sharma",
  targetRole: "Frontend Developer Intern",
  tone: "internship",
  education: [
    {
      school: "Amrita ahead",
      degree: "BCA",
      dates: "2023 - 2027",
      details: "Relevant coursework: Data Structures, Web Development, DBMS",
    },
  ],
  experience: [],
  projects: [
    {
      name: "Study Planner Dashboard",
      tech: "React, Next.js, TypeScript, Tailwind CSS",
      link: "github.com/asha-dev/study-planner",
      details:
        "Built a responsive dashboard for task management, calendar planning, focus sessions, and weekly study analytics.",
    },
    {
      name: "Typing Speed Practice Tool",
      tech: "JavaScript, React, CSS",
      link: "asha-dev.github.io/typing-practice",
      details:
        "Created an interactive typing practice interface with accuracy tracking, timer state, and result feedback.",
    },
  ],
  skills: "React, Next.js, TypeScript, JavaScript, Tailwind CSS, Git, REST APIs",
  certifications: "",
  achievements: "",
};

const emptyProject = () => ({ name: "", tech: "", link: "", details: "" });
const emptyExperience = () => ({ role: "", organization: "", dates: "", details: "" });

function readResumeDraft(raw: string): ResumeMakerInput {
  if (!raw) return RESUME_SAMPLE;
  try {
    const data = JSON.parse(raw);
    // Drafts can be incomplete, unlike the validated submission.
    if (!data || !["education", "experience", "projects"].every(key =>
      Array.isArray(data[key]) && data[key].every((row: unknown) =>
        row && typeof row === "object" && Object.values(row).every(value => typeof value === "string")
      )
    )) return RESUME_SAMPLE;
    if (Object.entries(data).some(([key, value]) =>
      !["education", "experience", "projects"].includes(key) && typeof value !== "string"
    )) return RESUME_SAMPLE;
    return data;
  } catch {
    return RESUME_SAMPLE;
  }
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function resumeLinkHref(link: string) {
  const trimmed = link.trim();
  if (!trimmed) return "";
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return `mailto:${trimmed}`;
  if (/^https?:\/\//i.test(trimmed) || /^mailto:/i.test(trimmed) || /^tel:/i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function splitLinks(links?: string) {
  return (links || "")
    .split(/\s*\|\s*|\s*,\s*/)
    .map((link) => link.trim())
    .filter(Boolean);
}

const RESUME_DOCUMENT_CSS = `
  @page { size: A4; margin: 0; }
  * { box-sizing: border-box; }
  body { margin: 0; background: #ffffff; color: #1e293b; font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; font-size: 9.8pt; line-height: 1.45; }
  .editable-resume { width: 100%; max-width: 794px; min-height: 920px; margin: 0 auto; background: #ffffff; color: #1e293b; font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; padding: 32px; }
  .editable-resume h1 { margin: 0 0 4px; color: #0f172a; font-size: 30px; line-height: 1.05; font-weight: 800; text-transform: uppercase; letter-spacing: 0; }
  .editable-resume .headline { margin: 4px 0 0; color: #2563eb; font-size: 15px; font-weight: 700; }
  .editable-resume .contact { margin: 8px 0 0; color: #475569; font-size: 12px; border-bottom: 2px solid #ef4444; padding-bottom: 8px; }
  .editable-resume a { color: #2563eb; text-decoration: none; }
  .editable-resume section { margin: 16px 0 0; page-break-inside: avoid; }
  .editable-resume h2 { margin: 0 0 8px; padding-bottom: 4px; border-bottom: 1px solid #e5e7eb; color: #0f172a; font-size: 17px; font-weight: 700; text-transform: uppercase; letter-spacing: 0; page-break-after: avoid; }
  .editable-resume p { margin: 0; }
  .editable-resume .summary { margin-top: 8px; font-size: 14px; line-height: 1.55; }
  .editable-resume .skills { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px; }
  .editable-resume .skill { display: inline-block; background-color: #f3f4f6; padding: 6px 10px; border-radius: 4px; border: 1px solid #e5e7eb; font-weight: 700; font-size: 12px; }
  .editable-resume .item { margin-top: 8px; }
  .editable-resume .row { display: table; width: 100%; font-size: 14px; font-weight: 700; color: #0f172a; }
  .editable-resume .row-left, .editable-resume .row-right { display: table-cell; vertical-align: top; }
  .editable-resume .row-left { width: 70%; }
  .editable-resume .row-right { width: 30%; text-align: right; color: #64748b; font-weight: 400; }
  .editable-resume .accent { color: #2563eb; font-size: 13px; font-weight: 700; }
  .editable-resume .project-tech { margin-top: 1px; margin-bottom: 1px; line-height: 1.25; }
  .editable-resume .education-section h2 { font-size: 15px; margin-bottom: 8px; }
  .editable-resume .education-title { color: #0f172a; font-size: 14px; font-weight: 700; line-height: 1.25; }
  .editable-resume .education-detail { color: #1e293b; font-size: 12px; line-height: 1.35; margin-top: 3px; }
  .editable-resume .education-label { color: rgba(15, 23, 42, 0.7); font-weight: 700; }
  .editable-resume ul { margin: 4px 0 0 20px; padding: 0; color: #1e293b; font-size: 13px; line-height: 1.5; }
  .editable-resume li { margin: 0 0 2px; }
  @media print {
    html, body { margin: 0 !important; padding: 0 !important; background: #ffffff !important; }
    .editable-resume { max-width: none !important; min-height: auto !important; padding: 14mm 16mm !important; }
  }
`;

function openPrintableResumeWindow(printableHtml: string, title: string) {
  const actionBarScriptAndHtml = `
  <style>
    .doc-action-bar {
      position: fixed;
      bottom: 24px;
      left: 50%;
      transform: translateX(-50%);
      display: flex;
      align-items: center;
      gap: 12px;
      background: #0f172a;
      padding: 12px 24px;
      border-radius: 9999px;
      border: 1px solid rgba(255, 255, 255, 0.18);
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.5);
      z-index: 999999;
      font-family: system-ui, -apple-system, sans-serif;
    }
    .doc-action-bar .bar-label {
      font-size: 13px;
      font-weight: 800;
      color: #fbbf24;
      margin-right: 4px;
      letter-spacing: 0.02em;
    }
    .doc-action-bar button {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      padding: 9px 18px;
      border-radius: 9999px;
      font-size: 13px;
      font-weight: 700;
      cursor: pointer;
      border: none;
      transition: all 0.15s ease-in-out;
    }
    .doc-action-bar .btn-download {
      background: #2563eb;
      color: #ffffff;
      box-shadow: 0 4px 12px rgba(37, 99, 235, 0.35);
    }
    .doc-action-bar .btn-download:hover {
      background: #1d4ed8;
    }
    .doc-action-bar .btn-print {
      background: rgba(255, 255, 255, 0.12);
      color: #ffffff;
      border: 1px solid rgba(255, 255, 255, 0.2);
    }
    .doc-action-bar .btn-print:hover {
      background: rgba(255, 255, 255, 0.22);
    }
    .doc-action-bar .btn-copy {
      background: rgba(255, 255, 255, 0.12);
      color: #ffffff;
      border: 1px solid rgba(255, 255, 255, 0.2);
    }
    .doc-action-bar .btn-copy:hover {
      background: rgba(255, 255, 255, 0.22);
    }
    .doc-action-bar .btn-copy.copied {
      background: #166534;
      color: #86efac;
    }
    body {
      padding-bottom: 96px !important;
    }
    @media print {
      @page {
        size: A4;
        margin: 0;
      }
      html, body {
        margin: 0 !important;
        padding: 0 !important;
        background: #ffffff !important;
      }
      .editable-resume, body > div:not(.doc-action-bar) {
        padding: 14mm 16mm !important;
        max-width: none !important;
        box-shadow: none !important;
      }
      .doc-action-bar {
        display: none !important;
      }
    }
  </style>
  <div class="doc-action-bar" id="doc-action-bar">
    <span class="bar-label">⚡ StudySpark Resume</span>
    <button class="btn-download" onclick="window.print()" title="Save as PDF via browser print dialog">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
      Download PDF
    </button>
    <button class="btn-print" onclick="window.print()" title="Print resume document">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>
      Print
    </button>
    <button class="btn-copy" id="copy-btn" title="Copy resume text to clipboard">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
      Copy All
    </button>
  </div>
  <script>
    document.getElementById('copy-btn').addEventListener('click', async function() {
      var btn = this;
      try {
        var container = document.querySelector('.editable-resume') || document.body;
        var text = container.innerText;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(text);
        } else {
          var ta = document.createElement('textarea');
          ta.value = text;
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          document.body.removeChild(ta);
        }
        btn.classList.add('copied');
        btn.innerText = 'Copied!';
        setTimeout(function() {
          btn.classList.remove('copied');
          btn.innerText = 'Copy All';
        }, 2000);
      } catch(e) {}
    });
  </script>
</body>`;

  let fullHtml = printableHtml;
  if (!fullHtml.includes("<title>")) {
    fullHtml = fullHtml.replace("<head>", `<head><title>${title}</title>`);
  } else {
    fullHtml = fullHtml.replace(/<title>.*?<\/title>/gi, `<title>${title}</title>`);
  }

  if (fullHtml.includes("</body>")) {
    fullHtml = fullHtml.replace("</body>", actionBarScriptAndHtml);
  } else {
    fullHtml += actionBarScriptAndHtml;
  }

  const blob = new Blob([fullHtml], { type: "text/html" });
  const url = URL.createObjectURL(blob);
  const win = window.open(url, "_blank");

  if (!win) {
    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.right = "-9999px";
    iframe.style.bottom = "-9999px";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    document.body.appendChild(iframe);
    iframe.contentWindow?.document.open();
    iframe.contentWindow?.document.write(fullHtml);
    iframe.contentWindow?.document.close();
    iframe.contentWindow?.focus();
    setTimeout(() => {
      iframe.contentWindow?.print();
    }, 400);
  }
}

function buildEditedResumeHtml(markup: string) {
  const printableMarkup = markup
    .replace(/\scontenteditable="[^"]*"/gi, "")
    .replace(/\sspellcheck="[^"]*"/gi, "");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <style>${RESUME_DOCUMENT_CSS}</style>
</head>
<body>
  ${printableMarkup}
</body>
</html>`;
}

function buildResumeText(resume: GeneratedResume) {
  const lines = [
    resume.contact.fullName.toUpperCase(),
    resume.headline,
    [resume.contact.email, resume.contact.phone, resume.contact.location, resume.contact.links].filter(Boolean).join(" | "),
    "",
    "PROFESSIONAL SUMMARY",
    resume.summary,
    "",
    "TECHNICAL SKILLS",
    resume.skills.join(", "),
  ];

  if (resume.experience.length) {
    lines.push("", "PROFESSIONAL EXPERIENCE");
    resume.experience.forEach((exp) => {
      lines.push(`${exp.title}${exp.organization ? ` - ${exp.organization}` : ""}${exp.dates ? ` | ${exp.dates}` : ""}`);
      exp.bullets.forEach((bullet) => lines.push(`- ${bullet}`));
    });
  }

  if (resume.projects.length) {
    lines.push("", "KEY PROJECTS");
    resume.projects.forEach((project) => {
      lines.push(`${project.name}${project.link ? ` | ${project.link}` : ""}`);
      if (project.tech) lines.push(project.tech);
      project.bullets.forEach((bullet) => lines.push(`- ${bullet}`));
    });
  }

  lines.push("", "EDUCATION & CERTIFICATIONS");
  resume.education.forEach((edu) => {
    lines.push(`${edu.degree}, ${edu.school}${edu.dates ? ` | ${edu.dates}` : ""}`);
    if (edu.details) lines.push(edu.details);
  });
  resume.certifications.forEach((cert) => lines.push(`Certification: ${cert}`));
  resume.achievements.forEach((achievement) => lines.push(`Achievement: ${achievement}`));

  return lines.join("\n");
}

function buildResumeHtml(resume: GeneratedResume) {
  const contactItems = [
    resume.contact.email,
    resume.contact.phone,
    resume.contact.location,
    ...splitLinks(resume.contact.links),
  ].filter(Boolean) as string[];

  const contactHtml = contactItems
    .map((item) => {
      const href = resumeLinkHref(item);
      const isLinked = href && !item.includes(" ") && (item.includes(".") || item.includes("@"));
      return isLinked
        ? `<a href="${escapeHtml(href)}" target="_blank" rel="noreferrer">${escapeHtml(item)}</a>`
        : escapeHtml(item);
    })
    .join(" <span>|</span> ");

  const section = (title: string, body: string, className = "") =>
    body ? `<section${className ? ` class="${className}"` : ""}><h2>${title}</h2>${body}</section>` : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <style>
    @page { size: A4; margin: 0; }
    * { box-sizing: border-box; }
    body { margin: 0; background: #ffffff; color: #1e293b; font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; font-size: 9.8pt; line-height: 1.45; }
    @media print {
      html, body { margin: 0 !important; padding: 0 !important; background: #ffffff !important; }
      body { padding: 14mm 16mm !important; }
    }
    h1 { margin: 0 0 4px; color: #0f172a; font-size: 21pt; line-height: 1.05; font-weight: 800; text-transform: uppercase; letter-spacing: 0; }
    .headline { color: #2563eb; font-size: 11pt; font-weight: 700; margin: 0 0 7px; }
    .contact { color: #475569; font-size: 8.8pt; border-bottom: 2px solid #ef4444; padding-bottom: 8px; margin-bottom: 12px; }
    a { color: #2563eb; text-decoration: none; }
    section { margin: 0 0 10px; page-break-inside: avoid; }
    h2 { margin: 0 0 7px; padding-bottom: 4px; border-bottom: 1px solid #e5e7eb; color: #0f172a; font-size: 10.5pt; font-weight: 700; text-transform: uppercase; letter-spacing: .04em; page-break-after: avoid; }
    p { margin: 0; }
    ul { margin: 3px 0 0 15px; padding: 0; }
    li { margin: 0 0 2px; }
    .title-row { display: table; width: 100%; margin-top: 2px; }
    .title-left, .title-right { display: table-cell; vertical-align: top; }
    .title-left { width: 70%; font-weight: 700; color: #0f172a; }
    .title-right { width: 30%; text-align: right; color: #64748b; font-size: 8.9pt; }
    .accent { color: #2563eb; font-weight: 700; }
    .project-tech { margin-top: 1px; margin-bottom: 1px; line-height: 1.25; }
    .education-section h2 { font-size: 10.2pt; margin-bottom: 7px; }
    .education-title { color: #0f172a; font-size: 9.8pt; font-weight: 700; line-height: 1.25; }
    .education-detail { color: #1e293b; font-size: 9pt; line-height: 1.35; margin-top: 2px; }
    .education-label { color: rgba(15, 23, 42, 0.7); font-weight: 700; }
    .skill { display: inline-block; background-color: #f3f4f6; padding: 3px 8px; border-radius: 4px; border: 1px solid #e5e7eb; margin-right: 5px; margin-bottom: 5px; font-weight: 700; font-size: 8.5pt; }
  </style>
</head>
<body>
  <header>
    <h1>${escapeHtml(resume.contact.fullName)}</h1>
    <p class="headline">${escapeHtml(resume.headline)}</p>
    <p class="contact">${contactHtml}</p>
  </header>
  ${section("Professional Summary", `<p>${escapeHtml(resume.summary)}</p>`)}
  ${section("Technical Skills", resume.skills.map((skill) => `<span class="skill">${escapeHtml(skill)}</span>`).join(""))}
  ${section(
    "Professional Experience",
    resume.experience
      .map(
        (exp) => `<div class="item">
          <div class="title-row"><div class="title-left">${escapeHtml(exp.title)}${exp.organization ? ` - ${escapeHtml(exp.organization)}` : ""}</div><div class="title-right">${escapeHtml(exp.dates || "")}</div></div>
          <ul>${exp.bullets.map((bullet) => `<li>${escapeHtml(bullet)}</li>`).join("")}</ul>
        </div>`
      )
      .join("")
  )}
  ${section(
    "Key Projects",
    resume.projects
      .map((project) => {
        const link = project.link ? `<a href="${escapeHtml(resumeLinkHref(project.link))}" target="_blank" rel="noreferrer">${escapeHtml(project.link)}</a>` : "";
        return `<div class="item">
          <div class="title-row"><div class="title-left">${escapeHtml(project.name)}</div><div class="title-right">${link}</div></div>
          ${project.tech ? `<p class="accent project-tech">${escapeHtml(project.tech)}</p>` : ""}
          <ul>${project.bullets.map((bullet) => `<li>${escapeHtml(bullet)}</li>`).join("")}</ul>
        </div>`;
      })
      .join("")
  )}
  ${section(
    "Education & Certifications",
    resume.education
      .map(
        (edu) => `<div class="item">
          <div class="title-row"><div class="title-left education-title">${escapeHtml(edu.degree)}, ${escapeHtml(edu.school)}</div><div class="title-right">${escapeHtml(edu.dates || "")}</div></div>
          ${edu.details ? `<p class="education-detail"><strong class="education-label">Relevant coursework:</strong> ${escapeHtml(edu.details.replace(/^Relevant coursework:\s*/i, ""))}</p>` : ""}
        </div>`
      )
      .join("") +
    resume.certifications.map((cert) => `<p><strong>Certification:</strong> ${escapeHtml(cert)}</p>`).join("") +
    resume.achievements.map((achievement) => `<p><strong>Achievement:</strong> ${escapeHtml(achievement)}</p>`).join(""),
    "education-section"
  )}
</body>
</html>`;
}

function ResumePreview({
  resume,
  editable,
  previewRef,
}: {
  resume: GeneratedResume;
  editable: boolean;
  previewRef: React.RefObject<HTMLDivElement | null>;
}) {
  return (
    <div
      ref={previewRef}
      className={cn(
        "editable-resume mx-auto min-h-[920px] w-full max-w-[794px] rounded-xl bg-white p-8 font-sans text-[#1e293b] shadow-2xl outline-none",
        editable && "ring-2 ring-amber-400 ring-offset-4 ring-offset-slate-950"
      )}
      contentEditable={editable}
      suppressContentEditableWarning
      spellCheck={false}
    >
      <header>
        <h1 className="m-0 text-[30px] font-extrabold uppercase leading-none tracking-normal text-[#0f172a]">{resume.contact.fullName}</h1>
        <p className="headline mt-1 text-[15px] font-bold text-blue-600">{resume.headline}</p>
        <p className="contact mt-2 border-b-2 border-red-500 pb-2 text-[12px] text-[#475569]">
          {[resume.contact.email, resume.contact.phone, resume.contact.location].filter(Boolean).join(" | ")}
          {splitLinks(resume.contact.links).map((link) => (
            <span key={link}>
              {" | "}
              <a href={resumeLinkHref(link)} target="_blank" rel="noreferrer" className="text-blue-600">
                {link}
              </a>
            </span>
          ))}
        </p>
      </header>

      <section className="mt-4">
        <h2 className="border-b border-slate-200 pb-1 text-[17px] font-bold uppercase tracking-normal text-[#0f172a]">Professional Summary</h2>
        <p className="summary mt-2 text-[14px] leading-relaxed">{resume.summary}</p>
      </section>

      <section className="mt-4">
        <h2 className="border-b border-slate-200 pb-1 text-[17px] font-bold uppercase tracking-normal text-[#0f172a]">Technical Skills</h2>
        <div className="skills mt-2 flex flex-wrap gap-2">
          {resume.skills.map((skill) => (
            <span key={skill} className="skill rounded border border-slate-200 bg-slate-100 px-2 py-1 text-[12px] font-bold">
              {skill}
            </span>
          ))}
        </div>
      </section>

      {resume.experience.length > 0 && (
        <section className="mt-4">
          <h2 className="border-b border-slate-200 pb-1 text-[17px] font-bold uppercase tracking-normal text-[#0f172a]">Professional Experience</h2>
          {resume.experience.map((exp, index) => (
            <div key={`${exp.title}-${index}`} className="item mt-2">
              <div className="row flex justify-between gap-3 text-[14px] font-bold text-[#0f172a]">
                <span className="row-left">{exp.title}{exp.organization ? ` - ${exp.organization}` : ""}</span>
                <span className="row-right shrink-0 font-normal text-[#64748b]">{exp.dates}</span>
              </div>
              <ul className="mt-1 list-disc pl-5 text-[13px] leading-relaxed text-[#1e293b]">
                {exp.bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}
              </ul>
            </div>
          ))}
        </section>
      )}

      {resume.projects.length > 0 && (
        <section className="mt-4">
          <h2 className="border-b border-slate-200 pb-1 text-[17px] font-bold uppercase tracking-normal text-[#0f172a]">Key Projects</h2>
          {resume.projects.map((project, index) => (
            <div key={`${project.name}-${index}`} className="item mt-2">
              <div className="row flex justify-between gap-3 text-[14px] font-bold text-[#0f172a]">
                <span className="row-left">{project.name}</span>
                {project.link && (
                  <a href={resumeLinkHref(project.link)} target="_blank" rel="noreferrer" className="row-right shrink-0 font-normal text-blue-600">
                    {project.link}
                  </a>
                )}
              </div>
              {project.tech && <p className="accent project-tech mt-0.5 mb-0.5 text-[13px] font-bold leading-tight text-blue-600">{project.tech}</p>}
              <ul className="mt-0.5 list-disc pl-5 text-[13px] leading-relaxed text-[#1e293b]">
                {project.bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}
              </ul>
            </div>
          ))}
        </section>
      )}

      <section className="education-section mt-4">
        <h2 className="border-b border-slate-200 pb-1 text-[15px] font-bold uppercase tracking-normal text-[#0f172a]">Education & Certifications</h2>
        {resume.education.map((edu, index) => (
          <div key={`${edu.school}-${index}`} className="item mt-2">
            <div className="row flex justify-between gap-3 text-[14px] font-bold text-[#0f172a]">
              <span className="row-left education-title text-[14px] leading-tight text-[#0f172a]">{edu.degree}, {edu.school}</span>
              <span className="row-right shrink-0 font-normal text-[#64748b]">{edu.dates}</span>
            </div>
            {edu.details && <p className="education-detail mt-0.5 text-[12px] leading-snug text-[#1e293b]"><strong className="education-label font-bold text-[#0f172a]/70">Relevant coursework:</strong> {edu.details.replace(/^Relevant coursework:\s*/i, "")}</p>}
          </div>
        ))}
        {resume.certifications.map((cert) => <p key={cert} className="mt-1 text-[13px]"><strong>Certification:</strong> {cert}</p>)}
        {resume.achievements.map((achievement) => <p key={achievement} className="mt-1 text-[13px]"><strong>Achievement:</strong> {achievement}</p>)}
      </section>
    </div>
  );
}

function ResumeMakerPanel({
  hasUnlockedResume,
  resumeGenerationsUsed,
  onOpenUpgrade,
  onGenerationSuccess,
}: {
  hasUnlockedResume?: boolean;
  resumeGenerationsUsed?: number;
  onOpenUpgrade?: (plan?: PlanId) => void;
  onGenerationSuccess?: () => void;
}) {
  const [resumeDraft, saveResumeDraft] = useTextDraft("resume");
  const formData = useMemo(() => readResumeDraft(resumeDraft), [resumeDraft]);
  function setFormData(next: ResumeMakerInput) {
    saveResumeDraft(next === RESUME_SAMPLE ? "" : JSON.stringify(next));
  }
  const [resume, setResume] = useState<GeneratedResume | null>(null);
  const [editedResumeHtml, setEditedResumeHtml] = useState<string | null>(null);
  const [isEditingPreview, setIsEditingPreview] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [includeExperience, setIncludeExperience] = useState(false);
  const resumePreviewRef = useRef<HTMLDivElement | null>(null);

  const canSubmit = formData.fullName.trim() && formData.targetRole.trim() && formData.skills.trim();

  const updateProject = (index: number, patch: Partial<ResumeMakerInput["projects"][number]>) => {
    const projects = [...formData.projects];
    projects[index] = { ...projects[index], ...patch };
    setFormData({ ...formData, projects });
  };

  const updateExperience = (index: number, patch: Partial<ResumeMakerInput["experience"][number]>) => {
    const experience = [...formData.experience];
    experience[index] = { ...experience[index], ...patch };
    setFormData({ ...formData, experience });
  };

  const handleGenerate = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSubmit) return;

    if (!hasUnlockedResume && (resumeGenerationsUsed ?? 0) >= 2) {
      toast.error("Free resume generation limit reached (2/2). Upgrade for lifetime access!");
      onOpenUpgrade?.("resume");
      return;
    }

    setIsGenerating(true);
    try {
      const payload: ResumeMakerInput = {
        ...formData,
        experience: includeExperience ? formData.experience.filter((item) => item.role.trim() && item.details.trim()) : [],
        projects: formData.projects.filter((item) => item.name.trim() && item.details.trim()),
      };
      const data = await apiFetch<{ resume: GeneratedResume }>("/api/ai/resume-maker", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setResume(data.resume);
      setEditedResumeHtml(null);
      onGenerationSuccess?.();
      setIsEditingPreview(false);
      toast.success("AI resume generated");
    } catch (error) {
      if (error instanceof ApiError && error.status === 403) return onOpenUpgrade?.("resume");
      handleError(error, "Could not generate resume");
    } finally {
      setIsGenerating(false);
    }
  };

  const downloadTxt = () => {
    if (!resume) return;
    const text = resumePreviewRef.current?.innerText?.trim() || buildResumeText(resume);
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = window.document.createElement("a");
    link.href = url;
    link.download = `${resume.contact.fullName.replace(/[^a-z0-9]+/gi, "_")}_Resume.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const previewResume = () => {
    if (!resume) return;
    const currentPreviewHtml = resumePreviewRef.current?.outerHTML;
    const printableHtml = currentPreviewHtml
      ? buildEditedResumeHtml(currentPreviewHtml)
      : editedResumeHtml || buildResumeHtml(resume);
    openPrintableResumeWindow(printableHtml, `${resume.contact.fullName} - Resume`);
    toast.success("Opened resume preview");
  };

  const downloadPdf = async () => {
    if (!resume) return;
    setIsDownloading(true);
    const currentPreviewHtml = resumePreviewRef.current?.outerHTML;
    const printableHtml = currentPreviewHtml
      ? buildEditedResumeHtml(currentPreviewHtml)
      : editedResumeHtml || buildResumeHtml(resume);
    const fileName = `${resume.contact.fullName.replace(/[^a-z0-9]+/gi, "_")}_Resume`;

    try {
      const response = await fetch("/api/ai/resume-maker", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "pdf",
          html: printableHtml,
          fileName,
        }),
      });

      if (response.ok) {
        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        const link = window.document.createElement("a");
        link.href = url;
        link.download = `${fileName}.pdf`;
        link.click();
        URL.revokeObjectURL(url);
        toast.success("Resume PDF downloaded");
        setIsDownloading(false);
        return;
      }
    } catch {
      // Direct API failed or unavailable on live server
    }

    setIsDownloading(false);
    openPrintableResumeWindow(printableHtml, `${resume.contact.fullName} - Resume`);
    toast.success("Opened PDF print window — choose 'Save as PDF'");
  };

  const startEditingPreview = () => {
    if (!resume) return;
    setIsEditingPreview(true);
    requestAnimationFrame(() => resumePreviewRef.current?.focus());
  };

  const finishEditingPreview = () => {
    if (!resumePreviewRef.current) return;
    setEditedResumeHtml(buildEditedResumeHtml(resumePreviewRef.current.outerHTML));
    setIsEditingPreview(false);
    toast.success("Resume edits saved for download");
  };

  const copyResume = async () => {
    if (!resume) return;
    const text = resumePreviewRef.current?.innerText?.trim() || buildResumeText(resume);
    await navigator.clipboard.writeText(text);
    toast.success("Resume copied");
  };

  return (
    <div className="grid h-auto min-h-full w-full grid-cols-1 gap-4 overflow-visible lg:h-full lg:min-h-0 lg:grid-cols-[1.05fr_.95fr] lg:overflow-hidden">
      <form
        onSubmit={handleGenerate}
        className="overflow-visible rounded-2xl border border-white/10 bg-white/[0.03] p-4 shadow-2xl scrollbar-thin scrollbar-thumb-indigo-500/70 scrollbar-track-transparent sm:p-5 lg:min-h-0 lg:overflow-y-auto"
      >
        <div className="mb-5 space-y-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-[11px] font-extrabold uppercase text-amber-300">
              <Sparkles className="h-3.5 w-3.5" />
              Sparks AI Resume Builder
            </div>
            {hasUnlockedResume ? (
              <span className="rounded-full bg-amber-400/20 border border-amber-400/40 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-300">
                ⭐ Unlimited Pass
              </span>
            ) : (
              <button
                type="button"
                onClick={() => onOpenUpgrade?.("resume")}
                className="rounded-full bg-amber-500/10 border border-amber-500/30 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-300 hover:bg-amber-500/20"
              >
                {Math.max(0, 2 - (resumeGenerationsUsed ?? 0))} Free Generations Left
              </button>
            )}
          </div>
          <h2 className="text-2xl font-extrabold leading-tight text-white sm:text-3xl">Build an honest ATS resume</h2>
          <p className="text-sm leading-relaxed text-slate-400">Add real facts in the fields. AI turns them into clean, recruiter-ready bullets.</p>
          <Button type="button" variant="outline" onClick={() => setFormData(RESUME_SAMPLE)} className="mt-2 rounded-xl border-white/15 bg-white/5 text-slate-100">
            <RotateCcw className="mr-2 h-4 w-4 text-amber-300" />
            Load Sample
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {[
            ["Full Name", "fullName"],
            ["Target Role", "targetRole"],
            ["Email", "email"],
            ["Phone", "phone"],
            ["Location", "location"],
            ["Links", "links"],
          ].map(([label, key]) => (
            <label key={key} className="space-y-1 text-xs font-bold text-slate-400">
              <span>{label}</span>
              <input
                value={String(formData[key as keyof ResumeMakerInput] || "")}
                onChange={(event) => setFormData({ ...formData, [key]: event.target.value })}
                className="h-11 w-full rounded-xl border border-white/10 bg-white/5 px-3 text-sm font-semibold text-slate-100 outline-none focus:border-amber-400/70"
              />
            </label>
          ))}
          <label className="space-y-1 text-xs font-bold text-slate-400 sm:col-span-2">
            <span>Resume Style</span>
            <select
              value={formData.tone}
              onChange={(event) => setFormData({ ...formData, tone: event.target.value as ResumeMakerInput["tone"] })}
              className="h-11 w-full rounded-xl border border-white/10 bg-slate-900 px-3 text-sm font-semibold text-slate-100 outline-none focus:border-amber-400/70"
            >
              <option value="ats">ATS-friendly</option>
              <option value="fresher">Fresher</option>
              <option value="internship">Internship</option>
              <option value="professional">Professional</option>
            </select>
          </label>
        </div>

        <h3 className="mt-5 text-sm font-extrabold uppercase text-amber-300">Education</h3>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {[
            ["College / School", "school"],
            ["Degree / Course", "degree"],
            ["Dates", "dates"],
            ["Details", "details"],
          ].map(([label, key]) => (
            <label key={key} className="space-y-1 text-xs font-bold text-slate-400">
              <span>{label}</span>
              <input
                value={String(formData.education[0]?.[key as keyof ResumeMakerInput["education"][number]] || "")}
                onChange={(event) => {
                  const education = [...formData.education];
                  education[0] = { ...education[0], [key]: event.target.value };
                  setFormData({ ...formData, education });
                }}
                className="h-11 w-full rounded-xl border border-white/10 bg-white/5 px-3 text-sm font-semibold text-slate-100 outline-none focus:border-amber-400/70"
              />
            </label>
          ))}
        </div>

        <h3 className="mt-5 text-sm font-extrabold uppercase text-amber-300">Projects</h3>
        <div className="mt-3 space-y-3">
          {formData.projects.map((project, index) => (
            <div key={index} className="rounded-xl border border-white/10 bg-black/15 p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-300">Project #{index + 1}</span>
                {formData.projects.length > 1 && (
                  <button type="button" onClick={() => setFormData({ ...formData, projects: formData.projects.filter((_, i) => i !== index) })} className="text-slate-400 hover:text-red-300">
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input value={project.name} onChange={(e) => updateProject(index, { name: e.target.value })} placeholder="Project Name" className="h-10 rounded-xl border border-white/10 bg-white/5 px-3 text-sm text-slate-100 outline-none" />
                <input value={project.tech || ""} onChange={(e) => updateProject(index, { tech: e.target.value })} placeholder="Tech Stack" className="h-10 rounded-xl border border-white/10 bg-white/5 px-3 text-sm text-slate-100 outline-none" />
                <input value={project.link || ""} onChange={(e) => updateProject(index, { link: e.target.value })} placeholder="Project Link / GitHub URL" className="h-10 rounded-xl border border-white/10 bg-white/5 px-3 text-sm text-slate-100 outline-none sm:col-span-2" />
                <textarea value={project.details} onChange={(e) => updateProject(index, { details: e.target.value })} placeholder="Project details and impact" className="min-h-20 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-slate-100 outline-none sm:col-span-2" />
              </div>
            </div>
          ))}
          <Button type="button" variant="outline" onClick={() => setFormData({ ...formData, projects: [...formData.projects, emptyProject()] })} className="rounded-xl border-white/15 bg-white/5 text-slate-100">
            <Plus className="mr-2 h-4 w-4" />
            Add Another Project
          </Button>
        </div>

        <div className="mt-5 flex items-center justify-between">
          <h3 className="text-sm font-extrabold uppercase text-amber-300">Work Experience</h3>
          <label className="flex items-center gap-2 text-xs font-bold text-slate-300">
            <input type="checkbox" checked={includeExperience} onChange={(e) => setIncludeExperience(e.target.checked)} />
            Include experience
          </label>
        </div>
        {includeExperience && (
          <div className="mt-3 space-y-3">
            {(formData.experience.length ? formData.experience : [emptyExperience()]).map((exp, index) => (
              <div key={index} className="rounded-xl border border-white/10 bg-black/15 p-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-300">Experience #{index + 1}</span>
                  {formData.experience.length > 1 && (
                    <button type="button" onClick={() => setFormData({ ...formData, experience: formData.experience.filter((_, i) => i !== index) })} className="text-slate-400 hover:text-red-300">
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input value={exp.role} onChange={(e) => updateExperience(index, { role: e.target.value })} placeholder="Role" className="h-10 rounded-xl border border-white/10 bg-white/5 px-3 text-sm text-slate-100 outline-none" />
                  <input value={exp.organization || ""} onChange={(e) => updateExperience(index, { organization: e.target.value })} placeholder="Organization" className="h-10 rounded-xl border border-white/10 bg-white/5 px-3 text-sm text-slate-100 outline-none" />
                  <input value={exp.dates || ""} onChange={(e) => updateExperience(index, { dates: e.target.value })} placeholder="Dates" className="h-10 rounded-xl border border-white/10 bg-white/5 px-3 text-sm text-slate-100 outline-none sm:col-span-2" />
                  <textarea value={exp.details} onChange={(e) => updateExperience(index, { details: e.target.value })} placeholder="Responsibility, impact, tools used" className="min-h-20 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-slate-100 outline-none sm:col-span-2" />
                </div>
              </div>
            ))}
            <Button type="button" variant="outline" onClick={() => setFormData({ ...formData, experience: [...formData.experience, emptyExperience()] })} className="rounded-xl border-white/15 bg-white/5 text-slate-100">
              <Plus className="mr-2 h-4 w-4" />
              Add Experience
            </Button>
          </div>
        )}

        <div className="mt-5 space-y-3">
          <label className="block space-y-1 text-xs font-bold text-slate-400">
            <span>Skills</span>
            <textarea value={formData.skills} onChange={(e) => setFormData({ ...formData, skills: e.target.value })} className="min-h-20 w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-slate-100 outline-none" />
          </label>
          <label className="block space-y-1 text-xs font-bold text-slate-400">
            <span>Certifications</span>
            <textarea value={formData.certifications || ""} onChange={(e) => setFormData({ ...formData, certifications: e.target.value })} placeholder="Google Cloud Digital Leader, freeCodeCamp Responsive Web Design" className="min-h-16 w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-slate-100 outline-none" />
          </label>
          <label className="block space-y-1 text-xs font-bold text-slate-400">
            <span>Achievements</span>
            <textarea value={formData.achievements || ""} onChange={(e) => setFormData({ ...formData, achievements: e.target.value })} placeholder="Hackathon wins, open source, awards" className="min-h-16 w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-slate-100 outline-none" />
          </label>
        </div>

        <Button type="submit" disabled={!canSubmit || isGenerating} className="mt-5 w-full rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 font-bold text-white">
          {isGenerating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
          Generate AI Resume
        </Button>
      </form>

      <div className="flex min-h-[420px] flex-col overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] p-4 shadow-2xl sm:p-5 lg:min-h-0">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h2 className="text-2xl font-extrabold leading-tight text-white sm:text-3xl">Resume Preview</h2>
            <p className="text-sm leading-relaxed text-slate-400">Copy, download, or edit directly after checking the output.</p>
          </div>
          <div className="flex w-full gap-2 overflow-x-auto scrollbar-none sm:w-auto">
            {resume && (
              isEditingPreview ? (
                <Button type="button" onClick={finishEditingPreview} className="shrink-0 rounded-xl bg-amber-600 text-white hover:bg-amber-500">
                  <Check className="mr-2 h-4 w-4" />
                  Done
                </Button>
              ) : (
                <Button type="button" variant="outline" onClick={startEditingPreview} className="shrink-0 rounded-xl border-amber-400/40 bg-amber-400/10 text-amber-200 hover:bg-amber-400/20">
                  Edit
                </Button>
              )
            )}
            <Button type="button" variant="outline" disabled={!resume || isEditingPreview} onClick={copyResume} className="shrink-0 rounded-xl border-white/15 bg-white/5 text-slate-100">
              Copy
            </Button>
            <Button type="button" variant="outline" disabled={!resume || isEditingPreview} onClick={downloadTxt} className="shrink-0 rounded-xl border-white/15 bg-white/5 text-slate-100">
              <Download className="mr-2 h-4 w-4" />
              TXT
            </Button>
            <Button type="button" variant="outline" disabled={!resume || isEditingPreview} onClick={previewResume} className="shrink-0 rounded-xl border-amber-500/40 bg-amber-500/15 font-bold text-amber-300 hover:bg-amber-500/25">
              <Eye className="mr-2 h-4 w-4 text-amber-300" />
              Preview
            </Button>
          </div>
        </div>

        <div className="min-h-[300px] flex-1 overflow-y-auto rounded-2xl border border-amber-500/25 bg-black/15 p-3 scrollbar-thin scrollbar-thumb-indigo-500/70 scrollbar-track-transparent sm:min-h-[420px] sm:p-4 lg:min-h-0">
          {resume ? (
            <ResumePreview resume={resume} editable={isEditingPreview} previewRef={resumePreviewRef} />
          ) : (
            <div className="flex h-full min-h-[270px] flex-col items-center justify-center px-4 text-center sm:min-h-[420px]">
              <FileText className="mb-4 h-12 w-12 text-amber-300 sm:h-14 sm:w-14" />
              <h3 className="text-lg font-extrabold text-white sm:text-xl">Resume preview appears here</h3>
              <p className="mt-2 max-w-md text-sm text-slate-400">
                Generate an honest, ATS-friendly resume from your real education, skills, experience, and projects.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function SparksIntroSplash({ onComplete }: { onComplete: () => void }) {
  useEffect(() => {
    const timer = setTimeout(() => {
      onComplete();
    }, 1800);
    return () => clearTimeout(timer);
  }, [onComplete]);

  return createPortal(
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 2.2, filter: "blur(28px)" }}
      transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
      className="fixed inset-0 z-[99999] flex flex-col items-center justify-center bg-slate-950 text-slate-100 select-none overflow-hidden"
    >
      {/* Dark Subtle Ambient Mesh & Radial Glow */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#1e293b_1px,transparent_1px),linear-gradient(to_bottom,#1e293b_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_50%,#000_70%,transparent_100%)] opacity-25" />
      <div className="pointer-events-none absolute h-[500px] w-[500px] rounded-full bg-gradient-to-tr from-cyan-500/25 via-indigo-500/20 to-purple-500/25 blur-3xl opacity-70" />

      {/* Main Container */}
      <div className="relative z-10 flex flex-col items-center justify-center space-y-7 text-center px-4 max-w-sm">
        {/* Netflix-Style Cinematic Zooming 3-Star Constellation */}
        <motion.div
          initial={{ scale: 0.15, opacity: 0, filter: "blur(12px)" }}
          animate={{ scale: [0.15, 1.3, 1], opacity: [0, 1, 1], filter: ["blur(12px)", "blur(0px)", "blur(0px)"] }}
          transition={{ duration: 1.1, ease: [0.215, 0.61, 0.355, 1] }}
          className="relative flex items-center justify-center h-28 w-28 sm:h-32 sm:w-32"
        >
          {/* Shockwave Glow Expansion Aura */}
          <motion.div
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: [0.5, 2.5], opacity: [0.8, 0] }}
            transition={{ duration: 1.2, delay: 0.4, ease: "easeOut" }}
            className="absolute inset-0 rounded-full bg-gradient-to-r from-cyan-400 to-indigo-500 blur-xl"
          />

          {/* Main Glowing Aura */}
          <div className="absolute inset-0 rounded-full bg-cyan-400/25 blur-2xl animate-pulse" />

          {/* Center Main Star */}
          <div className="relative z-10 text-cyan-400 drop-shadow-[0_0_24px_rgba(6,182,212,0.95)]">
            <Sparkles className="h-16 w-16 sm:h-20 sm:w-20 fill-cyan-400/20" />
          </div>

          {/* Top-Left Star */}
          <div className="absolute top-1 left-1 z-20 text-cyan-300 drop-shadow-[0_0_12px_rgba(6,182,212,0.8)]">
            <Sparkles className="h-7 w-7 sm:h-8 sm:w-8 fill-cyan-300/30" />
          </div>

          {/* Bottom-Right Star */}
          <div className="absolute bottom-1 right-1 z-20 text-cyan-300 drop-shadow-[0_0_12px_rgba(6,182,212,0.8)]">
            <Sparkles className="h-6 w-6 sm:h-7 sm:w-7 fill-cyan-300/30" />
          </div>
        </motion.div>

        {/* Title & Modern Progress Bar */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35, duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          className="space-y-4 flex flex-col items-center"
        >
          <h1 className="text-xl sm:text-2xl font-bold tracking-[0.2em] uppercase bg-gradient-to-r from-cyan-300 via-indigo-200 to-purple-300 bg-clip-text text-transparent">
            SPARKS AI WORKSPACE
          </h1>

          {/* Linear Smooth Progress Bar */}
          <div className="w-48 h-[3px] rounded-full bg-slate-800/80 overflow-hidden relative border border-slate-700/50">
            <motion.div
              initial={{ x: "-100%" }}
              animate={{ x: "0%" }}
              transition={{ duration: 1.3, delay: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className="h-full w-full bg-gradient-to-r from-cyan-500 via-indigo-500 to-purple-500 shadow-sm shadow-cyan-400"
            />
          </div>

          <p className="text-[11px] font-medium tracking-wide text-slate-400 uppercase">
            Initializing Engine
          </p>
        </motion.div>
      </div>
    </motion.div>,
    window.document.body
  );
}

export function StudySearchPage() {
  const [mounted, setMounted] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>("hub");
  const [activeTool, setActiveTool] = useState<StudyTool>("quiz");
  const [document, setDocument] = useState<StudyDocument | null>(null);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  // Premium & Razorpay State
  const [isRazorpayModalOpen, setIsRazorpayModalOpen] = useState(false);
  const [razorpayInitialPlan, setRazorpayInitialPlan] = useState<PlanId>("combo");
  const [premiumStatus, setPremiumStatus] = useState({
    tenQuestionTrialsUsed: 0,
    resumeGenerationsUsed: 0,
    hasUnlockedTenQuestions: false,
    hasUnlockedResume: false,
    hasUnlockedDoubts: false,
    hasUnlockedPdf: false,
    doubtsUsed: 0,
    pdfGenerationsUsed: 0,
  });

  const remainingDoubts = premiumStatus.hasUnlockedDoubts ? Infinity : Math.max(0, AI_TOOLS.doubts.limit - premiumStatus.doubtsUsed);
  const remainingPdf = premiumStatus.hasUnlockedPdf ? Infinity : Math.max(0, AI_TOOLS.pdf.limit - premiumStatus.pdfGenerationsUsed);
  const fetchPremiumStatus = async () => {
    try {
      const data = await apiFetch<typeof premiumStatus>("/api/user/premium-status");
      if (data) {
        setPremiumStatus(data);
      }
    } catch {
      toast.error("Could not load your AI usage. Please refresh before buying a plan.");
    }
  };

  useEffect(() => {
    void fetchPremiumStatus();
  }, []);

  const openUpgradeModal = (plan: PlanId = "combo") => {
    void fetchPremiumStatus();
    setRazorpayInitialPlan(plan);
    setIsRazorpayModalOpen(true);
  };

  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [generatingQuiz, setGeneratingQuiz] = useState(false);
  const [asking, setAsking] = useState(false);
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [pdfFormat, setPdfFormat] = useState<PdfFormat>("auto");
  const [generated, setGenerated] = useState<{ text: string; format: PdfFormat } | null>(null);
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const [isPdfBlobHtml, setIsPdfBlobHtml] = useState(false);
  const [showIntroSplash, setShowIntroSplash] = useState(true);

  const [isPortalDragging, setIsPortalDragging] = useState(false);
  const portalDragCounter = useRef(0);

  useEffect(() => {
    setMounted(true);
  }, []);

  const handlePortalDragEnter = (e: React.DragEvent) => {
    if (!usesPdfUpload(activeTool)) return;
    e.preventDefault();
    e.stopPropagation();
    portalDragCounter.current += 1;
    if (e.dataTransfer.items && e.dataTransfer.items.length > 0 && !uploading) {
      setIsPortalDragging(true);
    }
  };

  const handlePortalDragOver = (e: React.DragEvent) => {
    if (!usesPdfUpload(activeTool)) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = "copy";
  };

  const handlePortalDragLeave = (e: React.DragEvent) => {
    if (!usesPdfUpload(activeTool)) return;
    e.preventDefault();
    e.stopPropagation();
    portalDragCounter.current -= 1;
    if (portalDragCounter.current <= 0) {
      portalDragCounter.current = 0;
      setIsPortalDragging(false);
    }
  };

  const handlePortalDrop = (e: React.DragEvent) => {
    if (!usesPdfUpload(activeTool)) return;
    e.preventDefault();
    e.stopPropagation();
    portalDragCounter.current = 0;
    setIsPortalDragging(false);
    if (uploading) return;
    const file = e.dataTransfer.files?.[0];
    if (file) {
      if (!file.name.toLowerCase().endsWith(".pdf") && file.type !== "application/pdf") {
        toast.error("Please select or drop a valid PDF file.");
        return;
      }
      void uploadPdf(file);
    }
  };

  useEffect(() => {
    setMounted(true);
  }, []);

  const statusText = useMemo(() => {
    if (uploading) return "Processing PDF and creating embeddings";
    if (document) return "Ready for quiz and doubt chat";
    return "Upload a study PDF to begin";
  }, [document, uploading]);

  const handleOpenTool = (tool: StudyTool) => {
    setActiveTool(tool);
    setViewMode(tool);
  };

  const uploadPdf = async (file: File) => {
    setUploading(true);
    setQuestions([]);
    setMessages([]);
    setUploadError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch("/api/study-search/upload", {
        method: "POST",
        body: formData,
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(
          typeof data.error === "string"
            ? data.error
            : "Could not upload PDF"
        );
      }
      setDocument(data.document);
      toast.success(
        data.document?.extractionSource === "gemini-ocr"
          ? "PDF indexed with OCR. Select a feature below to begin!"
          : "PDF indexed. Select a feature below to begin!"
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not upload PDF";
      setUploadError(message);
      toast.error(message);
    } finally {
      setUploading(false);
    }
  };

  const [quizCount, setQuizCount] = useState<QuizCount>(5);

  const generateQuiz = async () => {
    if (!document) return;

    if (
      quizCount === 10 &&
      !premiumStatus.hasUnlockedTenQuestions &&
      premiumStatus.tenQuestionTrialsUsed >= AI_TOOLS.exam_10q.limit
    ) {
      toast.error("Free 10-Question trial limit reached (4/4). Upgrade for lifetime access!");
      openUpgradeModal("exam_10q");
      return;
    }

    setGeneratingQuiz(true);
    try {
      const result = await apiFetch<{ quiz: { questions: QuizQuestion[] } }>(
        `/api/study-search/documents/${document.id}/quiz`,
        {
          method: "POST",
          body: JSON.stringify({ count: quizCount }),
        }
      );
      setQuestions(result.quiz.questions);
      toast.success(`${result.quiz.questions.length} quiz questions generated`);
      void fetchPremiumStatus();
    } catch (error) {
      if (error instanceof ApiError && error.status === 403) { void fetchPremiumStatus(); return openUpgradeModal("exam_10q"); }
      handleError(error, "Could not generate quiz");
    } finally {
      setGeneratingQuiz(false);
    }
  };

  const askDoubt = async (question: string) => {
    if (!document) return;
    const studentMessage: ChatMessage = {
      id: `student-${Date.now()}`,
      role: "student",
      text: question,
    };
    setMessages((current) => [...current, studentMessage]);
    setAsking(true);

    try {
      const result = await apiFetch<{
        answer: string;
        found: boolean;
        sources: Array<{ pageNumber: number; score: number }>;
        remainingDoubts?: number | null;
      }>(`/api/study-search/documents/${document.id}/doubt`, {
        method: "POST",
        body: JSON.stringify({ question }),
      });
      void fetchPremiumStatus();
      setMessages((current) => [
        ...current,
        {
          id: `assistant-${Date.now()}`,
          role: "assistant",
          text: result.answer,
          found: result.found,
          sources: result.sources,
        },
      ]);
    } catch (error) {
      if (error instanceof ApiError && error.status === 403) { void fetchPremiumStatus(); return openUpgradeModal("doubts"); }
      handleError(error, "Could not answer doubt");
    } finally {
      setAsking(false);
    }
  };

  const generatePdf = async (
    text: string,
    formatTag?: Exclude<PdfFormat, "auto">
  ) => {
    if (!remainingPdf) return openUpgradeModal("pdf");
    setGeneratingPdf(true);
    setGenerated(null);
    if (pdfBlobUrl) {
      URL.revokeObjectURL(pdfBlobUrl);
      setPdfBlobUrl(null);
    }
    try {
      const response = await fetch("/api/study-search/text-to-pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // Without an explicit tag the server detects Hindi / maths / code content itself
        body: JSON.stringify({ text, ...(formatTag ? { formatTag } : {}) }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        if (response.status === 403) {
          void fetchPremiumStatus();
          return openUpgradeModal("pdf");
        }
        throw new Error(
          typeof data.error === "string" ? data.error : "Could not create PDF"
        );
      }

      const contentType = response.headers.get("content-type") || "";
      const isHtml = contentType.includes("text/html");
      setIsPdfBlobHtml(isHtml);

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      setPdfBlobUrl(url);
      void fetchPremiumStatus();
      setGenerated({ text, format: formatTag ?? "auto" });

      if (isHtml) {
        toast.success("Document ready! Click 'Save as PDF' or 'Download' to save.");
      } else {
        toast.success("PDF ready! Click Download to save it.");
      }
    } catch (error) {
      handleError(error, "Could not create PDF");
    } finally {
      setGeneratingPdf(false);
    }
  };

  const saveAsPdf = () => {
    if (!pdfBlobUrl) return;
    const win = window.open(pdfBlobUrl, "_blank");
    if (!win) {
      toast.error("Pop-up blocked. Please allow pop-ups to view/print your document.");
    } else {
      toast.success("Print view opened! Select 'Save as PDF' to save your document.");
    }
  };

  const downloadPdf = () => {
    if (!pdfBlobUrl) return;
    if (isPdfBlobHtml) {
      const win = window.open(pdfBlobUrl, "_blank");
      if (!win) {
        toast.error("Pop-up blocked. Please allow pop-ups to view/print your document.");
      } else {
        toast.success("Opening print window! Select 'Save as PDF' to save.");
      }
    } else {
      const link = window.document.createElement("a");
      link.href = pdfBlobUrl;
      link.download = "study-notes.pdf";
      link.click();
      toast.success("PDF downloaded");
    }
  };

  return (
    <div style={{ fontFamily: "var(--font-poppins), sans-serif" }}>
      <PageTransition className="relative space-y-4">
        {/* Full Screen High-Tech Intro Splash Overlay */}
        <AnimatePresence>
          {showIntroSplash && (
            <SparksIntroSplash onComplete={() => setShowIntroSplash(false)} />
          )}
        </AnimatePresence>

        {viewMode === "hub" ? (
          /* MAIN SPARKS AI HUB VIEW */
          <StaggerContainer delay={0.05} className="space-y-5 animate-in fade-in duration-300">
            {/* Header Card */}
            <StaggerItem>
              <div className="dashboard-surface rounded-2xl border border-border/60 p-4 sm:p-6">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="flex min-w-0 items-center gap-2.5 text-lg font-semibold tracking-tight text-foreground sm:text-xl">
                      <span className="hidden size-8 shrink-0 items-center justify-center min-[420px]:flex rounded-lg border border-indigo-500/25 bg-indigo-500/10">
                        <Sparkles className="size-4" strokeWidth={1.6} stroke="url(#workspace-hub-icon-gradient)">
                          <defs>
                            <linearGradient id="workspace-hub-icon-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
                              <stop offset="0%" stopColor="#38bdf8" />
                              <stop offset="100%" stopColor="#a855f7" />
                            </linearGradient>
                          </defs>
                        </Sparkles>
                      </span>
                      <span className="bg-gradient-to-r from-sky-600 via-indigo-500 to-purple-600 bg-clip-text text-transparent dark:from-sky-400 dark:via-indigo-400 dark:to-purple-400">
                        Sparks AI Workspace Hub
                      </span>
                    </h2>
                    <WorkspaceUpgrade
                      unlimited={ownsPlan(premiumStatus, "combo")}
                      onUpgrade={() => openUpgradeModal("combo")}
                    />
                  </div>
                  <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
                    Launch AI tools to generate quizzes, ask grounded doubts, format notes into PDFs, or build an ATS resume.
                  </p>
                </div>

                {/* Stat Widgets */}
                <div className="mt-5 grid grid-cols-1 gap-2.5 min-[420px]:grid-cols-2 lg:grid-cols-4">
                  <div className="flex items-center gap-3 rounded-xl border border-border/50 bg-background/40 px-3 py-3.5">
                    <div className="dashboard-icon-tile text-sky-500 dark:text-sky-400">
                      <FileText className="size-4" strokeWidth={1.6} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Indexed Document</p>
                      <p className="truncate text-sm font-medium text-foreground">
                        {document ? document.fileName : "No PDF Uploaded"}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 rounded-xl border border-border/50 bg-background/40 px-3 py-3.5">
                    <div className="dashboard-icon-tile text-indigo-500 dark:text-indigo-400">
                      <BrainCircuit className="size-4" strokeWidth={1.6} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Exam Quiz</p>
                      <p className="text-sm font-medium text-foreground">
                        {questions.length > 0 ? `${questions.length} MCQs Generated` : "Ready (5 or 10 Qs)"}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 rounded-xl border border-border/50 bg-background/40 px-3 py-3.5">
                    <div className="dashboard-icon-tile text-purple-500 dark:text-purple-400">
                      <HelpCircle className="size-4" strokeWidth={1.6} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Ask Doubts</p>
                      <p className="text-sm font-medium text-foreground">
                        {premiumStatus.hasUnlockedDoubts ? "Unlimited" : remainingDoubts + " / 10 free left"}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 rounded-xl border border-border/50 bg-background/40 px-3 py-3.5">
                    <div className="dashboard-icon-tile text-emerald-600 dark:text-emerald-400">
                      <Download className="size-4" strokeWidth={1.6} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">PDF Exporter</p>
                      <p className="text-sm font-medium text-foreground">
                        {premiumStatus.hasUnlockedPdf ? "Unlimited" : remainingPdf + " / 5 free left"}
                      </p>
                    </div>
                  </div>

                </div>
              </div>
            </StaggerItem>

            {/* 3 Interactive Feature Launcher Cards */}
            <StaggerItem>
              <div className="space-y-3 pt-2">
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                  <Zap className="h-4 w-4 text-cyan-400" />
                  Select AI Feature to Launch
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
                  {/* Card 1: Exam Mode */}
                  <div
                    onClick={() => handleOpenTool("quiz")}
                    className="group relative cursor-pointer overflow-hidden rounded-3xl border border-cyan-500/30 bg-background/80 p-6 backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 hover:border-cyan-400 flex flex-col justify-between"
                  >

                    <div className="space-y-4 relative z-10">
                      <div className="dashboard-icon-tile text-cyan-500 dark:text-cyan-400">
                        <LauncherIcon name="quiz" className="h-5 w-5" />
                      </div>

                      <div>
                        <span className="text-[10px] font-bold text-cyan-400 uppercase tracking-wider">Feature #1</span>
                        <h3 className="text-lg font-bold text-foreground group-hover:text-cyan-400 transition-colors">
                          AI Exam Mode
                        </h3>
                        <p className="text-xs text-muted-foreground leading-relaxed mt-1">
                          Generate 5 or 10 interactive multiple-choice questions grounded in your course PDF and take timed exam tests.
                        </p>
                      </div>
                    </div>

                    <div className="pt-6 relative z-10">
                      <Button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenTool("quiz");
                        }}
                        className="flex h-9 w-full items-center justify-center rounded-lg border border-cyan-500/30 bg-cyan-500/5 px-3 text-center text-xs font-medium text-cyan-700 transition-colors hover:bg-cyan-500/15 dark:text-cyan-300"
                      >
                        Launch Exam Mode →
                      </Button>
                    </div>
                  </div>

                  {/* Card 2: Ask Doubts (Gemini UI) */}
                  <div
                    onClick={() => handleOpenTool("doubt")}
                    className="group relative cursor-pointer overflow-hidden rounded-3xl border border-violet-500/30 bg-background/80 p-6 backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 hover:border-violet-400 flex flex-col justify-between"
                  >

                    <div className="space-y-4 relative z-10">
                      <div className="dashboard-icon-tile text-violet-500 dark:text-violet-400">
                        <LauncherIcon name="doubt" className="h-5 w-5" />
                      </div>

                      <div>
                        <span className="text-[10px] font-bold text-violet-400 uppercase tracking-wider">Feature #2 • Sparks AI Chat</span>
                        <h3 className="text-lg font-bold text-foreground group-hover:text-violet-400 transition-colors">
                          Ask Doubts AI
                        </h3>
                        <p className="text-xs text-muted-foreground leading-relaxed mt-1">
                          Interactive AI chat grounded in your PDF notes with exact page citations & quick prompt chips.
                        </p>
                      </div>
                    </div>

                    <div className="pt-6 relative z-10">
                      <Button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenTool("doubt");
                        }}
                        className="flex h-9 w-full items-center justify-center rounded-lg border border-violet-500/30 bg-violet-500/5 px-3 text-center text-xs font-medium text-violet-700 transition-colors hover:bg-violet-500/15 dark:text-violet-300"
                      >
                        Launch Ask Doubts →
                      </Button>
                    </div>
                  </div>

                  {/* Card 3: Text to PDF Studio */}
                  <div
                    onClick={() => handleOpenTool("textToPdf")}
                    className="group relative cursor-pointer overflow-hidden rounded-3xl border border-emerald-500/30 bg-background/80 p-6 backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 hover:border-emerald-400 flex flex-col justify-between"
                  >

                    <div className="space-y-4 relative z-10">
                      <div className="dashboard-icon-tile text-emerald-500 dark:text-emerald-400">
                        <LauncherIcon name="text" className="h-5 w-5" />
                      </div>

                      <div>
                        <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider">Feature #3</span>
                        <h3 className="text-lg font-bold text-foreground group-hover:text-emerald-400 transition-colors">
                          Text to PDF Studio
                        </h3>
                        <p className="text-xs text-muted-foreground leading-relaxed mt-1">
                          Convert notes, text summaries, and unicode formulas into beautifully formatted, printable PDF documents.
                        </p>
                      </div>
                    </div>

                    <div className="pt-6 relative z-10">
                      <Button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenTool("textToPdf");
                        }}
                        className="flex h-9 w-full items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/5 px-3 text-center text-xs font-medium text-emerald-700 transition-colors hover:bg-emerald-500/15 dark:text-emerald-300"
                      >
                        Launch Text to PDF →
                      </Button>
                    </div>
                  </div>

                  {/* Card 4: AI Resume Maker */}
                  <div
                    onClick={() => handleOpenTool("resume")}
                    className="group relative cursor-pointer overflow-hidden rounded-3xl border border-amber-500/30 bg-background/80 p-6 backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 hover:border-amber-400 flex flex-col justify-between"
                  >

                    <div className="space-y-4 relative z-10">
                      <div className="dashboard-icon-tile text-amber-500 dark:text-amber-400">
                        <LauncherIcon name="resume" className="h-5 w-5" />
                      </div>

                      <div>
                        <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wider">Feature #4</span>
                        <h3 className="text-lg font-bold text-foreground group-hover:text-amber-400 transition-colors">
                          AI Resume Maker
                        </h3>
                        <p className="text-xs text-muted-foreground leading-relaxed mt-1">
                          Generate honest ATS resumes with editable previews, project links, work experience, and PDF downloads.
                        </p>
                      </div>
                    </div>

                    <div className="pt-6 relative z-10">
                      <Button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenTool("resume");
                        }}
                        className="flex h-9 w-full items-center justify-center rounded-lg border border-amber-500/30 bg-amber-500/5 px-3 text-center text-xs font-medium text-amber-700 transition-colors hover:bg-amber-500/15 dark:text-amber-300"
                      >
                        Launch Resume Maker →
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            </StaggerItem>

            {/* More Tools */}
            <StaggerItem>
              <div className="space-y-3 pt-4">
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                  <Rocket className="h-4 w-4 text-cyan-400" />
                  More Tools
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
                  {/* More Tool #1: Image to PDF & Format Converter */}
                  <div
                    onClick={() => handleOpenTool("imageConverter")}
                    className="group relative cursor-pointer overflow-hidden rounded-3xl border border-sky-500/30 bg-background/80 p-6 backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 hover:border-sky-400 flex flex-col justify-between"
                  >

                    <div className="space-y-4 relative z-10">
                      <div className="dashboard-icon-tile text-sky-500 dark:text-sky-400">
                        <LauncherIcon name="image" className="h-5 w-5" />
                      </div>

                      <div>
                        <span className="text-[10px] font-bold text-sky-400 uppercase tracking-wider">
                          Tool #1 • 100% Client-Side
                        </span>
                        <h3 className="text-lg font-bold text-foreground group-hover:text-sky-400 transition-colors">
                          Image to PDF &amp; Converter
                        </h3>
                        <p className="text-xs text-muted-foreground leading-relaxed mt-1">
                          Convert JPG, PNG, and WEBP locally with live preview or combine multiple photos into a PDF.
                        </p>
                      </div>
                    </div>

                    <div className="pt-6 relative z-10">
                      <Button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenTool("imageConverter");
                        }}
                        className="flex h-9 w-full items-center justify-center rounded-lg border border-sky-500/30 bg-sky-500/5 px-3 text-center text-xs font-medium text-sky-700 transition-colors hover:bg-sky-500/15 dark:text-sky-300"
                      >
                        Launch Image Converter →
                      </Button>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleOpenTool("imageCompressor")}
                    className="group relative flex flex-col justify-between overflow-hidden rounded-3xl border border-teal-500/30 bg-background/80 p-6 text-left backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 hover:border-teal-400"
                  >
                    <span className="relative flex flex-col items-start">
                      <span className="mb-4 dashboard-icon-tile text-teal-500 dark:text-teal-400">
                        <LauncherIcon name="compress" className="h-5 w-5" />
                      </span>
                      <span className="text-[10px] font-bold text-teal-400 uppercase tracking-wider">
                        Tool #2 • 100% Client-Side
                      </span>
                      <span className="text-lg font-bold text-foreground group-hover:text-teal-400">
                        Image Compressor
                      </span>
                      <span className="mt-1 text-xs text-muted-foreground leading-relaxed">
                        Fit a JPG, PNG, or WEBP under your KB limit. Compare the results and download a JPG or WEBP.
                      </span>
                    </span>
                    <span className="dashboard-action mt-6 flex h-9 w-full items-center justify-center rounded-lg border border-teal-500/30 bg-teal-500/5 px-3 text-center text-xs font-medium text-teal-700 transition-colors hover:bg-teal-500/15 dark:text-teal-300">
                      Launch Image Compressor →
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleOpenTool("passportPhoto")}
                    className="group relative flex flex-col justify-between overflow-hidden rounded-3xl border border-violet-500/30 bg-background/80 p-6 text-left backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 hover:border-violet-400"
                  >
                    <span className="relative flex flex-col items-start">
                      <span className="mb-4 dashboard-icon-tile text-violet-500 dark:text-violet-400">
                        <LauncherIcon name="passport" className="h-5 w-5" />
                      </span>
                      <span className="text-[10px] font-bold text-violet-400 uppercase tracking-wider">
                        Tool #3 • 100% Client-Side
                      </span>
                      <span className="text-lg font-bold text-foreground group-hover:text-violet-400">
                        Free Passport Photo Maker
                      </span>
                      <span className="mt-1 text-xs text-muted-foreground leading-relaxed">
                        Crop photos for Indian passports, PAN cards and exam forms. Print a 4×6 or A4 sheet.
                      </span>
                    </span>
                    <span className="dashboard-action mt-6 flex h-9 w-full items-center justify-center rounded-lg border border-violet-500/30 bg-violet-500/5 px-3 text-center text-xs font-medium text-violet-700 transition-colors hover:bg-violet-500/15 dark:text-violet-300">
                      Launch Photo Maker →
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleOpenTool("qrGenerator")}
                    className="group relative flex flex-col justify-between overflow-hidden rounded-3xl border border-indigo-500/30 bg-background/80 p-6 text-left backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 hover:border-indigo-400"
                  >
                    <span className="relative flex flex-col items-start">
                      <span className="mb-4 dashboard-icon-tile text-indigo-500 dark:text-indigo-400">
                        <LauncherIcon name="qr" className="h-5 w-5" />
                      </span>
                      <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-wider">
                        Tool #4 • 100% Client-Side
                      </span>
                      <span className="text-lg font-bold text-foreground group-hover:text-indigo-400">
                        Free QR Code Generator
                      </span>
                      <span className="mt-1 text-xs text-muted-foreground leading-relaxed">
                        Create QR codes for UPI, links, text and WhatsApp. Download PNG or SVG, or print a UPI card.
                      </span>
                    </span>
                    <span className="dashboard-action mt-6 flex h-9 w-full items-center justify-center rounded-lg border border-indigo-500/30 bg-indigo-500/5 px-3 text-center text-xs font-medium text-indigo-700 transition-colors hover:bg-indigo-500/15 dark:text-indigo-300">
                      Launch QR Generator →
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleOpenTool("examResizer")}
                    className="group flex flex-col justify-between rounded-3xl border border-amber-500/30 bg-background/80 p-6 text-left backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 hover:border-amber-400"
                  >
                    <span className="flex flex-col items-start">
                      <span className="mb-4 dashboard-icon-tile text-orange-500 dark:text-orange-400">
                        <LauncherIcon name="exam" className="h-5 w-5" />
                      </span>
                      <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wider">
                        Tool #5 • 100% Client-Side
                      </span>
                      <span className="text-lg font-bold text-foreground group-hover:text-amber-400">
                        Exam Form Photo &amp; Signature Resizer
                      </span>
                      <span className="mt-1 text-xs text-muted-foreground leading-relaxed">
                        Resize photos and signatures for SSC, UPSC, JEE Main, NEET UG or custom application limits.
                      </span>
                    </span>
                    <span className="dashboard-action mt-6 flex h-9 w-full items-center justify-center rounded-lg border border-orange-500/30 bg-orange-500/5 px-3 text-center text-xs font-medium text-orange-700 transition-colors hover:bg-orange-500/15 dark:text-orange-300">
                      Launch Exam Resizer →
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleOpenTool("browserPdf")}
                    className="group flex flex-col justify-between rounded-3xl border border-rose-500/30 bg-background/80 p-6 text-left backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 hover:border-rose-400"
                  >
                    <span className="flex flex-col items-start">
                      <span className="mb-4 dashboard-icon-tile text-rose-500 dark:text-rose-400">
                        <LauncherIcon name="notes" className="h-5 w-5" />
                      </span>
                      <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400 uppercase tracking-wider">
                        Tool #6 • 100% Client-Side
                      </span>
                      <span className="text-lg font-bold text-foreground group-hover:text-rose-500">
                        Text to PDF
                      </span>
                      <span className="mt-1 text-xs text-muted-foreground leading-relaxed">
                        Format notes with Markdown, Hindi, equations and code. Preview the A4 layout and save as PDF.
                      </span>
                    </span>
                    <span className="dashboard-action mt-6 flex h-9 w-full items-center justify-center rounded-lg border border-rose-500/30 bg-rose-500/5 px-3 text-center text-xs font-medium text-rose-700 transition-colors hover:bg-rose-500/15 dark:text-rose-300">
                      Launch Text to PDF →
                    </span>
                  </button>
                  {moreTools.map((id, index) => {
                    const pdf = id === "pdfKit";
                    return (
                      <button key={id} type="button" onClick={() => handleOpenTool(id)}
                        className={cn("group flex flex-col justify-between rounded-3xl border bg-background/80 p-6 text-left transition hover:-translate-y-1",
                          pdf ? "border-red-500/30 hover:border-red-400" : "border-blue-500/30 hover:border-blue-400")}>
                        <span className="flex flex-col items-start">
                          <span className={cn("mb-4 dashboard-icon-tile", pdf ? "text-red-500 dark:text-red-400" : "text-blue-500 dark:text-blue-400")}><LauncherIcon name={pdf ? "pdf" : "grades"} className="size-5" /></span>
                          <span className={cn("text-[10px] font-bold uppercase tracking-wider", pdf ? "text-red-400" : "text-blue-400")}>Tool #{7 + index} • 100% Client-Side</span>
                          <span className="text-lg font-bold text-foreground">{toolLinks[id].name}</span>
                          <span className="mt-1 text-xs leading-relaxed text-muted-foreground">{pdf ? "Merge, split, reorder and rotate pages or export them as JPG and PNG." : "Track semester grades, convert CGPA to a percentage and plan marks and attendance."}</span>
                        </span>
                        <span className={cn("dashboard-action mt-6 flex h-9 w-full items-center justify-center rounded-lg border px-3 text-center text-xs font-medium transition-colors", pdf ? "border-red-500/30 bg-red-500/5 text-red-700 group-hover:bg-red-500/15 dark:text-red-300" : "border-blue-500/30 bg-blue-500/5 text-blue-700 group-hover:bg-blue-500/15 dark:text-blue-300")}>
                          Launch {pdf ? "PDF Toolkit" : "Calculator"} →
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </StaggerItem>
          </StaggerContainer>
        ) : (
          /* DEDICATED FULL-SCREEN SUB-PAGE VIEW (React Portal overlaying entire screen including sidebar & topbar) */
          mounted && typeof window !== "undefined" ? (
            createPortal(
              <div
                onDragEnter={handlePortalDragEnter}
                onDragOver={handlePortalDragOver}
                onDragLeave={handlePortalDragLeave}
                onDrop={handlePortalDrop}
                className="study-tool-overlay fixed inset-0 z-[9999] h-screen w-screen overflow-y-auto bg-slate-950 text-slate-100 p-3.5 sm:p-6 flex flex-col justify-between animate-in fade-in zoom-in-95 duration-200"
              >
                {isPortalDragging && (
                  <div className="absolute inset-3 z-50 pointer-events-none rounded-3xl border-2 border-dashed border-cyan-400/80 bg-cyan-500/5 backdrop-blur-[2px] flex items-center justify-center animate-in fade-in duration-150">
                    <div className="flex items-center gap-2.5 rounded-full bg-slate-900/95 px-5 py-2.5 text-xs sm:text-sm font-bold text-cyan-300 border border-cyan-500/50 shadow-2xl shadow-cyan-500/20">
                      <UploadCloud className="h-5 w-5 text-cyan-400 animate-bounce" />
                      <span>Drop PDF file to add & index...</span>
                    </div>
                  </div>
                )}

                <div
                  className={cn(
                    "mx-auto flex w-full max-w-7xl flex-1 flex-col items-center space-y-4",
                    !usesPdfUpload(activeTool)
                      ? "h-auto min-h-full"
                      : "h-full"
                  )}
                >
                  <SubPageHeader
                    activeTool={activeTool}
                    document={document}
                    uploading={uploading}
                    quizCount={quizCount}
                    onCountChange={setQuizCount}
                    onBack={() => setViewMode("hub")}
                    onUpload={uploadPdf}
                    hasQuestions={questions.length > 0}
                    premiumStatus={premiumStatus}
                    onOpenUpgrade={openUpgradeModal}
                    onDownloadQuiz={async () => {
                      if (!questions || questions.length === 0) return;
                      toast.loading("Generating Quiz PDF...", { id: "quiz-pdf" });
                      try {
                        const res = await fetch("/api/study-search/quiz-to-pdf", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            documentTitle: document?.fileName || "Course Study Material",
                            questions,
                          }),
                        });
                        if (!res.ok) throw new Error("Failed to generate Quiz PDF");
                        const contentType = res.headers.get("content-type") || "";
                        const blob = await res.blob();
                        const downloadUrl = window.URL.createObjectURL(blob);
                        if (contentType.includes("text/html")) {
                          const win = window.open(downloadUrl, "_blank");
                          if (!win) {
                            toast.error("Pop-up blocked. Please allow pop-ups.", { id: "quiz-pdf" });
                          } else {
                            toast.success("Quiz PDF ready in print view!", { id: "quiz-pdf" });
                          }
                        } else {
                          const a = window.document.createElement("a");
                          a.href = downloadUrl;
                          a.download = `${(document?.fileName || "Quiz_Paper").replace(/[^a-zA-Z0-9_\-]/g, "_")}_Quiz_Exam_Paper.pdf`;
                          window.document.body.appendChild(a);
                          a.click();
                          a.remove();
                          window.URL.revokeObjectURL(downloadUrl);
                          toast.success("Quiz PDF downloaded!", { id: "quiz-pdf" });
                        }
                      } catch (err) {
                        toast.error(err instanceof Error ? err.message : "Failed to download Quiz PDF", { id: "quiz-pdf" });
                      }
                    }}
                    onSelectTool={(tool) => {
                      setActiveTool(tool);
                      setViewMode(tool);
                    }}
                  />

                  <div
                    className={cn(
                      "flex flex-1 flex-col items-center justify-between min-h-0 w-full",
                      !usesPdfUpload(activeTool)
                        ? "h-auto overflow-visible"
                        : "h-full overflow-hidden"
                    )}
                  >
                    {(activeTool === "doubt" || activeTool === "textToPdf") && (
                      <div className="flex shrink-0 items-center justify-center gap-3 py-2 text-xs text-orange-400">
                        {(activeTool === "doubt" ? remainingDoubts : remainingPdf) === Infinity
                          ? "Unlimited access"
                          : <>
                              {activeTool === "doubt" ? remainingDoubts + " free questions left" : remainingPdf + " free PDF generations left"}
                              <button type="button" className="font-semibold text-orange-400 underline underline-offset-4 hover:text-orange-300"
                                onClick={() => openUpgradeModal(activeTool === "doubt" ? "doubts" : "pdf")}>Unlock for ₹19</button>
                            </>}
                      </div>
                    )}
                    {activeTool === "quiz" ? (
                      <QuizPanel
                        document={document}
                        questions={questions}
                        generating={generatingQuiz}
                        uploading={uploading}
                        quizCount={quizCount}
                        onCountChange={setQuizCount}
                        onGenerate={generateQuiz}
                        onUpload={uploadPdf}
                      />
                    ) : activeTool === "doubt" ? (
                      <DoubtPanel
                        document={document}
                        messages={messages}
                        busy={asking || uploading}
                        remainingDoubts={remainingDoubts}
                        onAsk={askDoubt}
                        onUpload={uploadPdf}
                      />
                    ) : activeTool === "pdfKit" ? (
                      <PdfToolkit embedded />
                    ) : activeTool === "grades" ? (
                      <GradeCalculator embedded />
                    ) : activeTool === "browserPdf" ? (
                      <div className="dark w-full min-w-0">
                        <BrowserPdfEditor embedded />
                      </div>
                    ) : activeTool === "textToPdf" ? (
                      <TextToPdfPanel
                        busy={generatingPdf}
                        format={pdfFormat}
                        onFormatChange={setPdfFormat}
                        generated={generated}
                        onGenerate={generatePdf}
                        onSaveAsPdf={saveAsPdf}
                        onDownload={downloadPdf}
                      />
                    ) : activeTool === "resume" ? (
                      <ResumeMakerPanel
                        hasUnlockedResume={premiumStatus.hasUnlockedResume}
                        resumeGenerationsUsed={premiumStatus.resumeGenerationsUsed}
                        onOpenUpgrade={openUpgradeModal}
                        onGenerationSuccess={() => void fetchPremiumStatus()}
                      />
                    ) : activeTool === "examResizer" ? (
                      <ExamResizerStudio />
                    ) : activeTool === "qrGenerator" ? (
                      <QrGeneratorStudio />
                    ) : activeTool === "passportPhoto" ? (
                      <PassportPhotoStudio />
                    ) : activeTool === "imageCompressor" ? (
                      <ImageCompressorStudio className="dark" />
                    ) : (
                      <ImageConverterStudio className="dark" />
                    )}
                  </div>
                </div>
              </div>,
              window.document.body
            )
          ) : null
        )}

        <RazorpayModal
          status={premiumStatus}
          isOpen={isRazorpayModalOpen}
          initialPlan={razorpayInitialPlan}
          onClose={() => setIsRazorpayModalOpen(false)}
          onSuccess={() => {
            void fetchPremiumStatus();
          }}
        />
      </PageTransition>
    </div>
  );
}

export default StudySearchPage;
