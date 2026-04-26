// Proxy from Next.js to the Python FastAPI orchestrator bridge.
// Set PYTHON_API_URL in .env.local to override the default.

const PYTHON_API_URL =
  process.env.PYTHON_API_URL ?? "http://localhost:8000/appeal";

export async function POST(req: Request) {
  let body: unknown = null;
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  let upstream: Response;
  try {
    upstream = await fetch(PYTHON_API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body ?? {}),
      // Orchestrator can take 30-90s; keep the door open.
      signal: AbortSignal.timeout(180_000),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return Response.json(
      {
        error:
          "Could not reach the Python orchestrator bridge. Is `uvicorn scripts.api_server:app --port 8000` running? " +
          message,
      },
      { status: 502 },
    );
  }

  if (!upstream.ok) {
    const text = await upstream.text();
    return Response.json(
      { error: `Orchestrator returned ${upstream.status}: ${text}` },
      { status: 502 },
    );
  }

  const data = await upstream.json();
  return Response.json(data);
}
