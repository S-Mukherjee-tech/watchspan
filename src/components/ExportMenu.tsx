import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  Copy,
  Download,
  FileCode2,
  FileJson,
  FileSpreadsheet,
  Printer,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { PlaylistAnalysis, PlaylistVideo } from '../types/playlist';
import {
  buildCsvReport,
  buildJsonReport,
  buildMarkdownReport,
  buildPlainTextSummary,
  slugifyFilename,
  triggerFileDownload,
} from '../utils/format';

interface ExportMenuProps {
  analysis: PlaylistAnalysis;
  selectedVideos: PlaylistVideo[];
  speed: number;
  onNotify: (message: string) => void;
}

const SPRING = { type: 'spring' as const, stiffness: 460, damping: 34, mass: 0.85 };

export function ExportMenu({ analysis, selectedVideos, speed, onNotify }: ExportMenuProps) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const baseName = slugifyFilename(analysis.title);

  const handleCsv = () => {
    triggerFileDownload(
      buildCsvReport(analysis, selectedVideos, speed),
      `${baseName}.csv`,
      'text/csv;charset=utf-8;'
    );
    setOpen(false);
    onNotify('Downloaded CSV spreadsheet');
  };

  const handleJson = () => {
    triggerFileDownload(
      buildJsonReport(analysis, selectedVideos, speed),
      `${baseName}.json`,
      'application/json;charset=utf-8;'
    );
    setOpen(false);
    onNotify('Downloaded JSON data');
  };

  const handleMarkdown = () => {
    triggerFileDownload(
      buildMarkdownReport(analysis, selectedVideos, speed),
      `${baseName}.md`,
      'text/markdown;charset=utf-8;'
    );
    setOpen(false);
    onNotify('Downloaded Markdown report');
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(buildPlainTextSummary(analysis, selectedVideos, speed));
      setCopied(true);
      onNotify('Copied summary to clipboard');
      setTimeout(() => setCopied(false), 1800);
      setOpen(false);
    } catch {
      onNotify('Clipboard access was blocked by the browser');
    }
  };

  const handlePrint = () => {
    setOpen(false);
    setTimeout(() => window.print(), 120);
  };

  return (
    <div ref={ref} className="no-print relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="accent-button inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium whitespace-nowrap shrink-0"
      >
        <Download className="h-4 w-4" />
        Export
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.95 }}
            transition={SPRING}
            role="menu"
            className="liquid-panel-strong absolute left-0 top-[calc(100%+10px)] z-50 w-[248px] max-w-[calc(100vw-2.5rem)] origin-top-left rounded-[22px] p-2 sm:left-auto sm:right-0 sm:origin-top-right"
          >
            <ExportItem
              icon={FileSpreadsheet}
              title="Download CSV"
              subtitle="Excel & Google Sheets"
              onClick={handleCsv}
            />
            <ExportItem
              icon={FileJson}
              title="Download JSON"
              subtitle="Structured analytics data"
              onClick={handleJson}
            />
            <ExportItem
              icon={FileCode2}
              title="Download Markdown"
              subtitle="Notion & GitHub table"
              onClick={handleMarkdown}
            />
            <div className="my-1.5 h-px bg-slate-900/[0.07] dark:bg-white/[0.08]" />
            <ExportItem
              icon={copied ? Check : Copy}
              title="Copy summary"
              subtitle="Plain-text speed breakdown"
              onClick={handleCopy}
            />
            <ExportItem
              icon={Printer}
              title="Print / Save PDF"
              subtitle="Clean printable report"
              onClick={handlePrint}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ExportItem({
  icon: Icon,
  title,
  subtitle,
  onClick,
}: {
  icon: typeof Download;
  title: string;
  subtitle: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors hover:bg-slate-900/[0.055] dark:hover:bg-white/[0.09]"
    >
      <Icon className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" />
      <span className="min-w-0">
        <span className="block text-sm font-medium text-slate-900 dark:text-slate-100">
          {title}
        </span>
        <span className="block text-xs text-slate-500 dark:text-slate-400">{subtitle}</span>
      </span>
    </button>
  );
}
