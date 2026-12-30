import { NextRequest, NextResponse } from "next/server";
import { supabaseRest, getSupabaseConfig } from "@/lib/supabase-rest";

export async function GET() {
  const configured = Boolean(getSupabaseConfig());
  if (!configured) {
    return NextResponse.json({
      configured: false,
      notice:
        "Supabase credentials (NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY) are not set in .env.local. Add them to manage live inventory and blocked dates.",
      services: [],
      bookings: [],
      blockedDates: [],
    });
  }

  const [servicesRes, bookingsRes, blockedRes] = await Promise.all([
    supabaseRest<any[]>("services?select=*&order=service_name.asc"),
    supabaseRest<any[]>("bookings?select=*&order=created_at.desc&limit=100"),
    supabaseRest<any[]>("blocked_dates?select=*&order=blocked_date.asc"),
  ]);

  return NextResponse.json({
    configured: true,
    services: servicesRes.ok && Array.isArray(servicesRes.data) ? servicesRes.data : [],
    bookings: bookingsRes.ok && Array.isArray(bookingsRes.data) ? bookingsRes.data : [],
    blockedDates: blockedRes.ok && Array.isArray(blockedRes.data) ? blockedRes.data : [],
    errors: [servicesRes.error, bookingsRes.error].filter(Boolean),
  });
}

export async function PATCH(req: NextRequest) {
  if (!getSupabaseConfig()) {
    return NextResponse.json(
      { error: "Supabase is not configured in .env.local." },
      { status: 503 }
    );
  }

  const body = await req.json().catch(() => ({}));
  const { serviceId, price_usd, units_available, is_available } = body;

  if (!serviceId) {
    return NextResponse.json({ error: "serviceId is required." }, { status: 400 });
  }

  const updates: Record<string, any> = {};
  if (price_usd !== undefined) updates.price_usd = Number(price_usd);
  if (units_available !== undefined) updates.units_available = Number(units_available);
  if (is_available !== undefined) updates.is_available = Boolean(is_available);

  let res = await supabaseRest<any[]>(
    `services?id=eq.${encodeURIComponent(serviceId)}`,
    {
      method: "PATCH",
      body: updates,
      prefer: "return=representation",
    }
  );

  // If units_available column does not exist in Founder 1's schema yet, retry without units_available
  if (!res.ok && res.error?.includes("units_available") && "units_available" in updates) {
    const { units_available: _omitted, ...fallbackUpdates } = updates;
    res = await supabaseRest<any[]>(
      `services?id=eq.${encodeURIComponent(serviceId)}`,
      {
        method: "PATCH",
        body: fallbackUpdates,
        prefer: "return=representation",
      }
    );
  }

  if (!res.ok) {
    return NextResponse.json({ error: res.error || "Failed to update service." }, { status: 500 });
  }

  return NextResponse.json({ success: true, service: res.data?.[0] || null });
}

export async function POST(req: NextRequest) {
  if (!getSupabaseConfig()) {
    return NextResponse.json(
      { error: "Supabase is not configured in .env.local." },
      { status: 503 }
    );
  }

  const body = await req.json().catch(() => ({}));
  const { action, date, serviceId } = body;

  if (!date || typeof date !== "string") {
    return NextResponse.json({ error: "date (YYYY-MM-DD) is required." }, { status: 400 });
  }

  if (action === "unblock") {
    const filter = serviceId
      ? `blocked_dates?blocked_date=eq.${encodeURIComponent(date)}&service_id=eq.${encodeURIComponent(serviceId)}`
      : `blocked_dates?blocked_date=eq.${encodeURIComponent(date)}`;
    const res = await supabaseRest(filter, { method: "DELETE" });
    if (!res.ok) {
      return NextResponse.json({ error: res.error || "Failed to unblock date." }, { status: 500 });
    }
    return NextResponse.json({ success: true, blocked: false, date });
  }

  const res = await supabaseRest<any[]>("blocked_dates", {
    method: "POST",
    body: {
      blocked_date: date,
      ...(serviceId ? { service_id: serviceId } : {}),
    },
    prefer: "return=representation",
  });

  if (!res.ok) {
    return NextResponse.json({ error: res.error || "Failed to block date." }, { status: 500 });
  }

  return NextResponse.json({ success: true, blocked: true, date, record: res.data?.[0] || null });
}
