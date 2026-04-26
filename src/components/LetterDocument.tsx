"use client";

import { motion } from "framer-motion";
import { Pencil, Download, Send } from "lucide-react";
import { cn } from "@/lib/cn";
import type { LetterResult } from "@/types/pipeline";

interface LetterDocumentProps {
  letter: LetterResult | null;
  flaggedSourceIds?: string[];
}

function CitationPill({
  sourceId,
  flagged,
}: {
  sourceId: string;
  flagged: boolean;
}) {
  return (
    <span
      title={`Source ${sourceId}`}
      className={cn(
        "inline-block px-1.5 py-px rounded text-[11px] font-medium mx-0.5 align-baseline cursor-help",
        flagged
          ? "bg-red/15 text-red ring-1 ring-red/40"
          : "bg-blue/15 text-blue",
      )}
    >
      {sourceId}
    </span>
  );
}

// Parse a single line: handles **bold** and [source-id] citation pills.
function parseInline(
  text: string,
  flaggedIds: Set<string>,
): React.ReactNode[] {
  const regex = /\*\*(.+?)\*\*|\[([a-z0-9-]+(?:,\s*[a-z0-9-]+)*)\]/g;
  const out: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      out.push(text.slice(lastIndex, match.index));
    }
    if (match[1] != null) {
      out.push(<strong key={key++}>{match[1]}</strong>);
    } else if (match[2] != null) {
      const ids = match[2].split(/,\s*/);
      ids.forEach((id, i) => {
        out.push(
          <CitationPill key={key++} sourceId={id} flagged={flaggedIds.has(id)} />,
        );
        if (i < ids.length - 1)
          out.push(
            <span key={key++} className="text-fg-subtle">
              {" "}
            </span>,
          );
      });
    }
    lastIndex = regex.lastIndex;
  }
  if (lastIndex < text.length) out.push(text.slice(lastIndex));
  return out;
}

export function LetterDocument({
  letter,
  flaggedSourceIds = [],
}: LetterDocumentProps) {
  if (!letter) return null;

  const flaggedSet = new Set(flaggedSourceIds);
  const paragraphs = letter.body.split(/\n\n+/);

  return (
    <motion.section
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 240, damping: 28, delay: 0.1 }}
      className="rounded-lg border border-line bg-chrome/60 overflow-hidden"
    >
      {/* Header bar */}
      <div className="flex items-center justify-between h-9 px-4 border-b border-line bg-chrome/40">
        <span className="text-[13px] font-semibold text-fg tracking-tight">
          Appeal letter
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled
            className="flex items-center gap-1 h-6 px-2 rounded text-[11px] text-fg-subtle hover:text-fg-muted hover:bg-white/5 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Pencil className="w-3 h-3" />
            Edit
          </button>
          <button
            type="button"
            disabled
            className="flex items-center gap-1 h-6 px-2 rounded text-[11px] text-fg-subtle hover:text-fg-muted hover:bg-white/5 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Download className="w-3 h-3" />
            Download
          </button>
          <button
            type="button"
            disabled
            className="flex items-center gap-1 h-6 px-2 rounded text-[11px] text-fg-subtle hover:text-fg-muted hover:bg-white/5 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Send className="w-3 h-3" />
            Send
          </button>
        </div>
      </div>

      {/* Document body */}
      <article className="px-10 py-8 text-[14px] leading-relaxed text-fg whitespace-pre-line space-y-4">
        {paragraphs.map((p, i) => (
          <p key={i} className="whitespace-pre-line">
            {parseInline(p, flaggedSet)}
          </p>
        ))}
      </article>
    </motion.section>
  );
}
