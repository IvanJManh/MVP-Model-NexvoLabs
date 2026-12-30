import { NextResponse } from "next/server";

function cleanEnv(val?: string): string {
  return (val || "").trim().replace(/^["']+|["']+$/g, "").trim();
}

export async function GET() {
  const apiKey = cleanEnv(process.env.VAPI_API_KEY);
  if (!apiKey) {
    return NextResponse.json({
      configured: false,
      calls: [],
      error: "VAPI_API_KEY is not configured in .env.local.",
    });
  }

  try {
    const res = await fetch("https://api.vapi.ai/call?limit=20", {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "User-Agent": "Mozilla/5.0",
      },
      cache: "no-store",
    });

    if (!res.ok) {
      const txt = await res.text();
      return NextResponse.json(
        { configured: true, calls: [], error: `Vapi API error ${res.status}: ${txt}` },
        { status: res.status }
      );
    }

    const rawCalls: any[] = await res.json();
    const calls = (Array.isArray(rawCalls) ? rawCalls : []).map((c) => {
      let durationSeconds = 0;
      if (c.startedAt && c.endedAt) {
        const s = new Date(c.startedAt).getTime();
        const e = new Date(c.endedAt).getTime();
        if (e > s) durationSeconds = Math.round((e - s) / 1000);
      }

      const toolCallsCount = Array.isArray(c.messages)
        ? c.messages.filter((m: any) => m.role === "tool_calls").length
        : 0;

      return {
        id: c.id,
        type: c.type || "webCall",
        status: c.status || "ended",
        endedReason: c.endedReason || "",
        startedAt: c.startedAt || c.createdAt || null,
        durationSeconds,
        transcript: c.transcript || "",
        recordingUrl: c.recordingUrl || null,
        customerPhone: c.customer?.number || null,
        toolCallsCount,
        cost: typeof c.cost === "number" ? c.cost : null,
      };
    });

    return NextResponse.json({ configured: true, calls });
  } catch (err: any) {
    return NextResponse.json(
      { configured: true, calls: [], error: err.message || "Failed to fetch calls." },
      { status: 500 }
    );
  }
}
