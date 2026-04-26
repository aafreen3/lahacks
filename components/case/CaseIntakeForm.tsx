"use client";

// ──────────────────────────────────────────────────────────────────
// CaseIntakeForm — drop the chart JSON, denial JSON, paste a payer
// policy, submit. Or hit "Run flagship example" to preload the
// flagship demo case from disk via /api/flagship-payload.
//
// On successful POST /api/cases the parent gets the new case_id and
// can navigate to /cases/{id}.
// ──────────────────────────────────────────────────────────────────

import { useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Upload, Sparkles, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { api, ApiError } from "@/lib/api";
import type { InsuranceProvider } from "@/lib/types";
import { cn } from "@/lib/utils";

const INSURANCE_OPTIONS: InsuranceProvider[] = [
  "Aetna",
  "Aetna Better Health",
  "BCBS",
  "Cigna",
  "UnitedHealthcare",
  "Humana",
  "Kaiser",
  "Medicare",
  "Medicare Advantage",
];

interface CaseIntakeFormProps {
  onSubmitted: (caseId: string) => void;
}

export function CaseIntakeForm({ onSubmitted }: CaseIntakeFormProps) {
  const [chartJson, setChartJson] = useState("");
  const [denialJson, setDenialJson] = useState("");
  const [policyText, setPolicyText] = useState("");
  const [treatment, setTreatment] = useState("");
  const [payer, setPayer] = useState<string>("Aetna Better Health");
  const [submitting, setSubmitting] = useState(false);
  const [loadingFlagship, setLoadingFlagship] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function handleFile(
    e: React.ChangeEvent<HTMLInputElement>,
    setter: (s: string) => void,
  ) {
    const f = e.target.files?.[0];
    if (!f) return;
    const text = await f.text();
    setter(text);
  }

  async function loadFlagship() {
    setLoadingFlagship(true);
    setErr(null);
    try {
      const fp = await api.flagshipPayload();
      setChartJson(JSON.stringify(fp.chart, null, 2));
      setDenialJson(JSON.stringify(fp.denial, null, 2));
      setPolicyText(fp.policy_text);
      setTreatment(fp.treatment);
      setPayer(fp.payer);
    } catch (e) {
      const msg = e instanceof ApiError ? `${e.message} ${e.detail ?? ""}` : String(e);
      setErr(`Could not load flagship payload from API: ${msg}. Is the backend running on port 8000?`);
    } finally {
      setLoadingFlagship(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setSubmitting(true);
    try {
      const chart = JSON.parse(chartJson);
      const denial = JSON.parse(denialJson);
      const { case_id } = await api.createCase({
        chart,
        denial,
        policy_text: policyText,
        treatment: treatment || undefined,
        payer: payer || undefined,
      });
      onSubmitted(case_id);
    } catch (e) {
      if (e instanceof SyntaxError) {
        setErr(`JSON parse error: ${e.message}`);
      } else if (e instanceof ApiError) {
        setErr(`API error ${e.status}: ${e.detail ?? e.message}`);
      } else {
        setErr(String(e));
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Flagship shortcut */}
      <Card className="bg-brand-50 dark:bg-brand-800/20 border-brand-200 dark:border-brand-800/40">
        <CardContent className="px-5 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Sparkles className="h-5 w-5 text-brand-600 dark:text-brand-300" />
            <div>
              <div className="text-sm font-medium">Flagship demo case</div>
              <div className="text-xs text-[color:var(--fg-muted)]">
                54M with T2DM, semaglutide denied by Aetna Better Health. Pre-fills every field below.
              </div>
            </div>
          </div>
          <motion.div
            whileHover={{ y: -2, scale: 1.04 }}
            whileTap={{ y: 0, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 380, damping: 22 }}
          >
            <Button type="button" variant="secondary" onClick={loadFlagship} disabled={loadingFlagship}>
              {loadingFlagship ? "Loading…" : "Run flagship example"}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </motion.div>
        </CardContent>
      </Card>

      {/* Chart */}
      <Card>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between">
            <Label htmlFor="chart">Patient chart (FHIR-lite JSON)</Label>
            <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer text-[color:var(--fg-muted)] hover:text-[color:var(--fg)]">
              <Upload className="h-3 w-3" />
              Upload .json
              <input
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => handleFile(e, setChartJson)}
              />
            </label>
          </div>
          <Textarea
            id="chart"
            value={chartJson}
            onChange={(e) => setChartJson(e.target.value)}
            rows={6}
            placeholder='{"patient": {"name": "...", ...}, "problem_list": [...], ...}'
            required
          />
        </CardContent>
      </Card>

      {/* Denial */}
      <Card>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between">
            <Label htmlFor="denial">Denial letter (JSON)</Label>
            <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer text-[color:var(--fg-muted)] hover:text-[color:var(--fg)]">
              <Upload className="h-3 w-3" />
              Upload .json
              <input
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => handleFile(e, setDenialJson)}
              />
            </label>
          </div>
          <Textarea
            id="denial"
            value={denialJson}
            onChange={(e) => setDenialJson(e.target.value)}
            rows={5}
            placeholder='{"payer": "...", "denial_reason_text": "...", ...}'
            required
          />
        </CardContent>
      </Card>

      {/* Policy */}
      <Card>
        <CardContent className="space-y-3">
          <Label htmlFor="policy">Payer coverage policy (text or markdown)</Label>
          <Textarea
            id="policy"
            value={policyText}
            onChange={(e) => setPolicyText(e.target.value)}
            rows={6}
            placeholder="Paste the payer policy text here, or upload a .md/.txt file…"
            required
          />
          <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer text-[color:var(--fg-muted)] hover:text-[color:var(--fg)] self-start">
            <Upload className="h-3 w-3" />
            Upload .md or .txt
            <input
              type="file"
              accept=".md,.txt,text/plain,text/markdown"
              className="hidden"
              onChange={(e) => handleFile(e, setPolicyText)}
            />
          </label>
        </CardContent>
      </Card>

      {/* Metadata */}
      <Card>
        <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="treatment">Treatment requested</Label>
            <Input
              id="treatment"
              value={treatment}
              onChange={(e) => setTreatment(e.target.value)}
              placeholder="e.g. Semaglutide (Ozempic) 1.0 mg weekly"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="payer">Payer</Label>
            <Select id="payer" value={payer} onChange={(e) => setPayer(e.target.value)}>
              {INSURANCE_OPTIONS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </Select>
          </div>
        </CardContent>
      </Card>

      {err && (
        <div className={cn(
          "rounded-md border border-red-300 dark:border-red-700/60 bg-red-50 dark:bg-red-900/20",
          "px-4 py-3 text-sm text-red-700 dark:text-red-300 flex items-start gap-2",
        )}>
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{err}</span>
        </div>
      )}

      <div className="flex items-center justify-end gap-2">
        <motion.div
          whileHover={{ y: -2, scale: 1.03 }}
          whileTap={{ y: 0, scale: 0.97 }}
          transition={{ type: "spring", stiffness: 380, damping: 22 }}
        >
          <Button type="submit" size="lg" disabled={submitting}>
            {submitting ? "Submitting…" : "Run pipeline"}
            <ArrowRight className="h-4 w-4" />
          </Button>
        </motion.div>
      </div>
    </form>
  );
}
