"use client";
import { useState } from "react";
import { CheckCircle, XCircle, Clock } from "lucide-react";

interface TraceStep {
  agent: string;
  status: "running" | "done" | "error";
  output: string;
  timestamp: string;
}

interface Citation {
  claim: string;
  source: string;
  sourceType: string;
  verified: boolean;
}

interface Result {
  letter: string;
  citations: Citation[];
  flagged: string[];
  approved: boolean;
  trace: TraceStep[];
}

export default function Home() {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [activeTab, setActiveTab] = useState<"letter" | "trace" | "citations">("letter");

  async function runAppeal() {
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch("/api/appeal", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({}) });
      const data = await res.json();
      setResult(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-gray-950 text-gray-100 p-8 font-mono">
      <div className="max-w-5xl mx-auto">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white">PriorAuth</h1>
            <p className="text-gray-400 text-sm mt-1">Multi-agent appeal generation</p>
          </div>
          <button
            onClick={runAppeal}
            disabled={loading}
            className="bg-blue-600 hover:bg-blue-500 disabled:bg-gray-700 text-white px-6 py-2 rounded text-sm font-medium transition-colors"
          >
            {loading ? "Running pipeline..." : "▶ Run Test Case"}
          </button>
        </div>

        {loading && (
          <div className="bg-gray-900 border border-gray-800 rounded p-6 mb-6">
            <p className="text-yellow-400 text-sm animate-pulse">⚡ Agents running...</p>
            <div className="mt-4 space-y-2 text-xs text-gray-400">
              {["PolicyReader", "ClinicalExtractor", "LiteratureRetriever", "LetterDrafter", "Verifier"].map((a) => (
                <div key={a} className="flex items-center gap-2">
                  <Clock size={12} className="animate-spin" />
                  {a}
                </div>
              ))}
            </div>
          </div>
        )}

        {result && (
          <div>
            <div className={`flex items-center gap-3 p-4 rounded mb-4 ${result.approved ? "bg-green-950 border border-green-800" : "bg-red-950 border border-red-800"}`}>
              {result.approved ? <CheckCircle size={18} className="text-green-400" /> : <XCircle size={18} className="text-red-400" />}
              <span className="text-sm font-medium">
                {result.approved ? "All claims verified — letter ready to send" : `${result.flagged.length} unverifiable claims flagged — review required`}
              </span>
            </div>

            <div className="flex gap-1 mb-4">
              {(["letter", "trace", "citations"] as const).map((tab) => (
                <button key={tab} onClick={() => setActiveTab(tab)} className={`px-4 py-2 text-xs rounded capitalize ${activeTab === tab ? "bg-gray-700 text-white" : "text-gray-400 hover:text-gray-200"}`}>
                  {tab} {tab === "citations" && `(${result.citations.length})`}{tab === "trace" && `(${result.trace.length})`}
                </button>
              ))}
            </div>

            {activeTab === "letter" && (
              <div className="bg-gray-900 border border-gray-800 rounded p-6">
                <pre className="whitespace-pre-wrap text-sm text-gray-200 font-sans leading-relaxed">{result.letter}</pre>
              </div>
            )}

            {activeTab === "trace" && (
              <div className="space-y-2">
                {result.trace.map((step, i) => (
                  <div key={i} className={`p-4 rounded border ${step.status === "done" ? "border-green-900 bg-green-950/30" : step.status === "error" ? "border-red-900 bg-red-950/30" : "border-gray-800 bg-gray-900"}`}>
                    <div className="flex items-center gap-2 mb-1">
                      {step.status === "done" ? <CheckCircle size={14} className="text-green-400" /> : step.status === "error" ? <XCircle size={14} className="text-red-400" /> : <Clock size={14} className="text-yellow-400" />}
                      <span className="text-sm font-bold">{step.agent}</span>
                      <span className="text-xs text-gray-500 ml-auto">{new Date(step.timestamp).toLocaleTimeString()}</span>
                    </div>
                    <p className="text-xs text-gray-400">{step.output}</p>
                  </div>
                ))}
              </div>
            )}

            {activeTab === "citations" && (
              <div className="space-y-2">
                {result.flagged.length > 0 && (
                  <div className="p-4 bg-red-950/30 border border-red-800 rounded mb-4">
                    <p className="text-xs font-bold text-red-400 mb-2">⚠ Flagged claims</p>
                    {result.flagged.map((f, i) => <p key={i} className="text-xs text-red-300">{f}</p>)}
                  </div>
                )}
                {result.citations.map((c, i) => (
                  <div key={i} className={`p-3 rounded border text-xs ${c.verified ? "border-gray-800 bg-gray-900" : "border-red-900 bg-red-950/20"}`}>
                    <div className="flex items-start gap-2">
                      {c.verified ? <CheckCircle size={12} className="text-green-400 mt-0.5 shrink-0" /> : <XCircle size={12} className="text-red-400 mt-0.5 shrink-0" />}
                      <div>
                        <p className="text-gray-200 mb-1">"{c.claim}"</p>
                        <p className="text-gray-500">
                          <span className={`inline-block px-1.5 py-0.5 rounded text-xs mr-2 ${c.sourceType === "chart" ? "bg-blue-900 text-blue-300" : c.sourceType === "literature" ? "bg-purple-900 text-purple-300" : "bg-yellow-900 text-yellow-300"}`}>
                            {c.sourceType}
                          </span>
                          {c.source}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
