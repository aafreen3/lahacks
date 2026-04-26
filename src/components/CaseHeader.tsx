import type { CaseSummary } from "@/types/pipeline";

interface CaseHeaderProps {
  case_: CaseSummary | null;
}

export function CaseHeader({ case_ }: CaseHeaderProps) {
  if (!case_) {
    return (
      <header className="px-8 py-6 border-b border-line">
        <p className="text-sm text-fg-muted">
          Pick a case from the sidebar to begin.
        </p>
      </header>
    );
  }

  return (
    <header className="px-8 py-5 border-b border-line flex items-baseline justify-between gap-6">
      <div className="min-w-0">
        <h1 className="text-lg font-semibold tracking-tight text-fg truncate">
          {case_.slug} case
        </h1>
        <p className="text-sm text-fg-muted mt-0.5 truncate">
          {case_.patient.name}, {case_.patient.age}
          {case_.patient.sex}
        </p>
      </div>
      <div className="text-right text-sm text-fg-muted shrink-0">
        <div className="text-fg">{case_.treatment}</div>
        <div className="mt-0.5">{case_.payer}</div>
      </div>
    </header>
  );
}
