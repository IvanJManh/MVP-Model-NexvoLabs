import { NextRequest, NextResponse } from "next/server";
import { supabaseRest, getSupabaseConfig } from "@/lib/supabase-rest";

function cleanEnv(val?: string): string {
  return (val || "").trim().replace(/^["']+|["']+$/g, "").trim();
}

export async function GET() {
  const apiKey = cleanEnv(process.env.VAPI_API_KEY);
  const assistantId = cleanEnv(process.env.NEXT_PUBLIC_VAPI_ASSISTANT_ID);
  const monthlyAllowanceMinutes = Number(process.env.MONTHLY_VAPI_MINUTES_LIMIT || 300);

  if (!apiKey || !assistantId) {
    return NextResponse.json({
      configured: false,
      assistantId: assistantId || null,
      isLive: true,
      minutesUsed: 0,
      monthlyAllowanceMinutes,
      totalCalls: 0,
    });
  }

  const headers = {
    Authorization: `Bearer ${apiKey}`,
    "User-Agent": "Mozilla/5.0",
  };

  let assistantData: any = null;
  let calls: any[] = [];
  let vapiError: string | null = null;

  try {
    const [aRes, cRes] = await Promise.all([
      fetch(`https://api.vapi.ai/assistant/${assistantId}`, { headers, cache: "no-store" }),
      fetch(`https://api.vapi.ai/call?limit=50`, { headers, cache: "no-store" }),
    ]);

    if (aRes.ok) {
      assistantData = await aRes.json();
    } else {
      vapiError = `Vapi assistant check returned ${aRes.status}`;
    }

    if (cRes.ok) {
      const parsed = await cRes.json();
      calls = Array.isArray(parsed) ? parsed : [];
    }
  } catch (err: any) {
    vapiError = err.message || "Failed to contact Vapi API";
  }

  let totalSeconds = 0;
  for (const c of calls) {
    if (c.startedAt && c.endedAt) {
      const s = new Date(c.startedAt).getTime();
      const e = new Date(c.endedAt).getTime();
      if (e > s) totalSeconds += (e - s) / 1000;
    }
  }

  const firstMsg = String(assistantData?.firstMessage || "");
  const isPausedByFirstMsg = firstMsg.toLowerCase().includes("currently unavailable") || firstMsg.toLowerCase().includes("paused");

  let isLive = !isPausedByFirstMsg;
  if (getSupabaseConfig()) {
    const hostRes = await supabaseRest<any[]>(
      `hosts?vapi_assistant_id=eq.${encodeURIComponent(assistantId)}&select=id,is_active`
    );
    if (hostRes.ok && hostRes.data?.[0] && typeof hostRes.data[0].is_active === "boolean") {
      isLive = hostRes.data[0].is_active;
    }
  }

  return NextResponse.json({
    configured: true,
    assistantId,
    assistantName: assistantData?.name || "AI Receptionist",
    isLive,
    minutesUsed: Math.round((totalSeconds / 60) * 10) / 10,
    monthlyAllowanceMinutes,
    totalCalls: calls.length,
    vapiError,
  });
}

export async function PATCH(req: NextRequest) {
  const apiKey = cleanEnv(process.env.VAPI_API_KEY);
  const assistantId = cleanEnv(process.env.NEXT_PUBLIC_VAPI_ASSISTANT_ID);
  const body = await req.json().catch(() => ({}));
  const nextLive = Boolean(body.isLive);

  if (getSupabaseConfig() && assistantId) {
    await supabaseRest(`hosts?vapi_assistant_id=eq.${encodeURIComponent(assistantId)}`, {
      method: "PATCH",
      body: { is_active: nextLive },
    });
  }

  if (!apiKey || !assistantId) {
    return NextResponse.json({ success: true, isLive: nextLive, localOnly: true });
  }

  const firstMessage = nextLive
    ? "Welcome! I am Sarah, your concierge. Which language would you prefer to speak today — English, French, German, or Russian?"
    : "Thank you for calling. Our AI concierge is currently paused; please send us a WhatsApp message and our team will assist you shortly.";

  const res = await fetch(`https://api.vapi.ai/assistant/${assistantId}`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "User-Agent": "Mozilla/5.0",
    },
    body: JSON.stringify({ firstMessage }),
  });

  if (!res.ok) {
    const err = await res.text();
    return NextResponse.json({ error: `Vapi returned ${res.status}: ${err}` }, { status: 500 });
  }

  return NextResponse.json({ success: true, isLive: nextLive });
}
