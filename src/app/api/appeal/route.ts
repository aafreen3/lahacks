import { NextRequest, NextResponse } from "next/server";
import { runAppealPipeline } from "@/lib/orchestrator";
import { testChart, testDenial } from "@/lib/fixtures";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));

    const result = await runAppealPipeline({
      chart: body.chart || testChart,
      denialLetter: body.denialLetter || testDenial.denialLetter,
      treatment: body.treatment || testDenial.treatment,
      payerPolicy: body.payerPolicy || testDenial.payerPolicy,
      payerName: body.payerName || testDenial.payerName,
    });

    return NextResponse.json(result);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
