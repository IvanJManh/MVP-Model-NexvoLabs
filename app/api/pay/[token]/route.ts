import { NextRequest, NextResponse } from "next/server";
import { supabaseRest, getSupabaseConfig } from "@/lib/supabase-rest";

export interface CheckoutBookingPayload {
  id: string;
  bookingRef: string;
  propertyName: string;
  propertyWhatsapp: string;
  guestName: string;
  guestPhone: string;
  serviceName: string;
  nightlyRateUsd: number;
  nights: number;
  totalUsd: number;
  depositUsd: number;
  exchangeRateLkr: number;
  checkInDate: string | null;
  checkOutDate: string | null;
  status: "pending" | "paid" | "expired" | "declined" | "cancelled";
  expiresAt: string | null;
  paidAt: string | null;
  paymentReference: string | null;
}

const DEFAULT_EXCHANGE_RATE_LKR = 295;

function digitsOnlyPhone(raw?: string | null): string {
  const cleaned = (raw || "").replace(/[^\d]/g, "");
  if (cleaned.startsWith("0") && cleaned.length === 10) {
    return "94" + cleaned.slice(1);
  }
  return cleaned;
}

function tryDecodeBase64Token(token: string): Partial<CheckoutBookingPayload> | null {
  try {
    if (!token || token.length < 16 || /^[0-9a-f-]{36}$/i.test(token)) return null;
    const normalized = token.replace(/-/g, "+").replace(/_/g, "/");
    const json = Buffer.from(normalized, "base64").toString("utf-8");
    const parsed = JSON.parse(json);
    if (parsed && typeof parsed === "object" && (parsed.id || parsed.bookingRef || parsed.serviceName)) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

async function resolveBookingFromSupabase(token: string): Promise<CheckoutBookingPayload | null> {
  if (!getSupabaseConfig()) return null;

  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(token);
  const query = isUuid
    ? `bookings?id=eq.${encodeURIComponent(token)}&select=*`
    : `bookings?payment_token=eq.${encodeURIComponent(token)}&select=*`;

  const res = await supabaseRest<any[]>(query);
  if (!res.ok || !res.data || res.data.length === 0) return null;

  const b = res.data[0];

  const [serviceRes, hostRes] = await Promise.all([
    b.service_id
      ? supabaseRest<any[]>(`services?id=eq.${encodeURIComponent(b.service_id)}&select=*`)
      : Promise.resolve({ ok: false, data: null }),
    b.host_id
      ? supabaseRest<any[]>(`hosts?id=eq.${encodeURIComponent(b.host_id)}&select=*`)
      : Promise.resolve({ ok: false, data: null }),
  ]);

  const service = serviceRes.ok && serviceRes.data?.[0] ? serviceRes.data[0] : null;
  const host = hostRes.ok && hostRes.data?.[0] ? hostRes.data[0] : null;

  const nightly = Number(b.nightly_rate_usd ?? service?.price_usd ?? 0);
  const nights = Math.max(1, Number(b.nights ?? 1));
  const totalUsd = Number(b.total_usd ?? nightly * nights);
  const depositUsd = Number(b.deposit_usd ?? Math.round(totalUsd * 0.2 * 100) / 100);

  const rawExpires = b.expires_at ?? (b.created_at ? new Date(new Date(b.created_at).getTime() + 30 * 60000).toISOString() : null);
  let status: CheckoutBookingPayload["status"] = (b.status || "pending") as CheckoutBookingPayload["status"];
  if (status === "pending" && rawExpires && new Date(rawExpires).getTime() < Date.now()) {
    status = "expired";
  }

  const fallbackWa = digitsOnlyPhone(process.env.DEMO_WHATSAPP_RECIPIENT);
  const propWa = digitsOnlyPhone(host?.whatsapp_number || host?.phone_number) || fallbackWa;

  return {
    id: b.id,
    bookingRef: b.booking_ref || `NX-${String(b.id).slice(0, 8).toUpperCase()}`,
    propertyName: host?.business_name || "",
    propertyWhatsapp: propWa,
    guestName: b.customer_name || "",
    guestPhone: b.customer_phone || "",
    serviceName: service?.service_name || b.service_name || "",
    nightlyRateUsd: nightly,
    nights,
    totalUsd,
    depositUsd,
    exchangeRateLkr: Number(process.env.USD_TO_LKR_RATE || DEFAULT_EXCHANGE_RATE_LKR),
    checkInDate: b.check_in_date || null,
    checkOutDate: b.check_out_date || null,
    status,
    expiresAt: rawExpires,
    paidAt: b.paid_at || null,
    paymentReference: b.payment_reference || null,
  };
}

export async function GET(
  req: NextRequest,
  context: { params: { token: string } }
) {
  const token = decodeURIComponent(context.params.token || "").trim();
  if (!token) {
    return NextResponse.json({ error: "Missing checkout token." }, { status: 400 });
  }

  let booking = await resolveBookingFromSupabase(token);

  if (!booking) {
    const decoded = tryDecodeBase64Token(token);
    if (decoded && decoded.serviceName) {
      const nightly = Number(decoded.nightlyRateUsd ?? 0);
      const nights = Math.max(1, Number(decoded.nights ?? 1));
      const totalUsd = Number(decoded.totalUsd ?? nightly * nights);
      const depositUsd = Number(decoded.depositUsd ?? Math.round(totalUsd * 0.2 * 100) / 100);
      const fallbackWa = digitsOnlyPhone(process.env.DEMO_WHATSAPP_RECIPIENT);
      booking = {
        id: decoded.id || token.slice(0, 12),
        bookingRef: decoded.bookingRef || `NX-${String(decoded.id || token).slice(0, 8).toUpperCase()}`,
        propertyName: decoded.propertyName || "",
        propertyWhatsapp: digitsOnlyPhone(decoded.propertyWhatsapp) || fallbackWa,
        guestName: decoded.guestName || "",
        guestPhone: decoded.guestPhone || "",
        serviceName: decoded.serviceName,
        nightlyRateUsd: nightly,
        nights,
        totalUsd,
        depositUsd,
        exchangeRateLkr: Number(decoded.exchangeRateLkr || DEFAULT_EXCHANGE_RATE_LKR),
        checkInDate: decoded.checkInDate || null,
        checkOutDate: decoded.checkOutDate || null,
        status: (decoded.status as CheckoutBookingPayload["status"]) || "pending",
        expiresAt: decoded.expiresAt || null,
        paidAt: decoded.paidAt || null,
        paymentReference: decoded.paymentReference || null,
      };
    }
  }

  if (!booking) {
    return NextResponse.json(
      { error: "Reservation not found or link is invalid." },
      { status: 404 }
    );
  }

  // Optional QA query override (?state=expired|declined|paid)
  const qaState = req.nextUrl.searchParams.get("state");
  if (qaState === "expired" || qaState === "declined" || qaState === "paid") {
    booking.status = qaState;
    if (qaState === "paid" && !booking.paidAt) {
      booking.paidAt = new Date().toISOString();
      booking.paymentReference = booking.paymentReference || `PAY-${booking.bookingRef}`;
    }
  }

  return NextResponse.json({ booking });
}

export async function POST(
  req: NextRequest,
  context: { params: { token: string } }
) {
  const token = decodeURIComponent(context.params.token || "").trim();
  const body = await req.json().catch(() => ({}));
  const action = body?.action as string;

  if (action === "extend_hold") {
    const nextExpiry = new Date(Date.now() + 15 * 60 * 1000).toISOString();
    if (getSupabaseConfig()) {
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(token);
      const filter = isUuid ? `id=eq.${encodeURIComponent(token)}` : `payment_token=eq.${encodeURIComponent(token)}`;
      await supabaseRest(`bookings?${filter}`, {
        method: "PATCH",
        body: { status: "pending", expires_at: nextExpiry },
      });
    }
    return NextResponse.json({
      success: true,
      status: "pending",
      expiresAt: nextExpiry,
    });
  }

  if (action === "initiate_payment") {
    const { currency, method } = body;
    const baseCheckout = (process.env.NEXT_PUBLIC_APP_URL || "https://nexvopay.site").replace(/\/$/, "");
    return NextResponse.json({
      success: true,
      currency: currency === "LKR" ? "LKR" : "USD",
      method: method || (currency === "LKR" ? "payhere" : "stripe"),
      redirectUrl: `${baseCheckout}/checkout?booking_id=${encodeURIComponent(token)}`,
    });
  }

  return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
}
