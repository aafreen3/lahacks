import { policyReader } from "@/agents/policyReader";
import { clinicalExtractor } from "@/agents/clinicalExtractor";
import { literatureRetriever } from "@/agents/literatureRetriever";
import { letterDrafter } from "@/agents/letterDrafter";
import { verifier } from "@/agents/verifier";
import { PatientChart, AgentTraceStep } from "@/types";

export interface PipelineInput {
  chart: PatientChart;
  denialLetter: string;
  treatment: string;
  payerPolicy: string;
  payerName: string;
}

export interface PipelineOutput {
  letter: string;
  citations: any[];
  flagged: string[];
  approved: boolean;
  trace: AgentTraceStep[];
}

export async function runAppealPipeline(input: PipelineInput): Promise<PipelineOutput> {
  const trace: AgentTraceStep[] = [];

  const step = (agent: string, status: AgentTraceStep["status"], output: string) => {
    trace.push({ agent, status, output, timestamp: new Date().toISOString() });
  };

  step("PolicyReader", "running", "Reading payer policy...");
  const criteria = await policyReader(input.payerPolicy);
  step("PolicyReader", "done", `Extracted ${criteria.length} coverage criteria`);

  step("ClinicalExtractor", "running", "Matching chart to criteria...");
  const evidence = await clinicalExtractor(input.chart, criteria);
  step("ClinicalExtractor", "done", `Found evidence for ${Object.keys(evidence).length} criteria`);

  step("LiteratureRetriever", "running", "Pulling supporting studies...");
  const literature = await literatureRetriever(input.treatment, criteria);
  step("LiteratureRetriever", "done", `Retrieved ${literature.length} citations`);

  step("LetterDrafter", "running", "Drafting appeal letter...");
  const draft = await letterDrafter({ criteria, evidence, literature, denialLetter: input.denialLetter, treatment: input.treatment, payerName: input.payerName });
  step("LetterDrafter", "done", `Letter drafted (${draft.length} chars)`);

  step("Verifier", "running", "Verifying all claims...");
  const verified = await verifier(draft, { evidence, literature });
  step("Verifier", verified.approved ? "done" : "error", verified.approved ? "All claims verified" : `Flagged ${verified.flagged.length} unverifiable claims`);

  return { ...verified, trace };
}
