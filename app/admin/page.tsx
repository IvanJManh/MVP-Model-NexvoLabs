"use client";

import React, { useEffect, useState, useMemo, useCallback } from "react";
import Link from "next/link";
import {
  Activity,
  Phone,
  Calendar as CalendarIcon,
  BedDouble,
  Save,
  RefreshCw,
  Sun,
  Moon,
  Power,
  Volume2,
  FileText,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  X,
  Clock,
} from "lucide-react";

interface ServiceItem {
  id: string;
  service_name: string;
  price_usd: number;
  units_available?: number;
  is_available: boolean;
}

interface BookingItem {
  id: string;
  service_id: string;
  status: string;
  check_in_date?: string | null;
  created_at?: string;
}

interface BlockedDateItem {
  id?: string;
  blocked_date: string;
  service_id?: string | null;
}

interface CallLogItem {
  id: string;
  type: string;
  status: string;
  endedReason: string;
  startedAt: string | null;
  durationSeconds: number;
  transcript: string;
  recordingUrl: string | null;
  customerPhone: string | null;
  toolCallsCount: number;
  cost: number | null;
}

type DayState = "available" | "pending" | "confirmed" | "blocked";

export default function AdminPortalPage() {
  const [isDark, setIsDark] = useState(false);

  // Assistant & usage state
  const [isLive, setIsLive] = useState(true);
  const [togglingAi, setTogglingAi] = useState(false);
  const [minutesUsed, setMinutesUsed] = useState(0);
  const [monthlyAllowance, setMonthlyAllowance] = useState(300);
  const [assistantName, setAssistantName] = useState("AI Receptionist");

  // Inventory & calendar state
  const [supabaseConfigured, setSupabaseConfigured] = useState(true);
  const [supabaseNotice, setSupabaseNotice] = useState<string | null>(null);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [blockedDates, setBlockedDates] = useState<BlockedDateItem[]>([]);
  const [editingDrafts, setEditingDrafts] = useState<
    Record<string, { price_usd: string; units_available: string; is_available: boolean }>
  >({});
  const [savingServiceId, setSavingServiceId] = useState<string | null>(null);
  const [saveFeedback, setSaveFeedback] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  // Calendar month cursor
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [togglingDate, setTogglingDate] = useState<string | null>(null);

  // Call logs & transcript viewer
  const [calls, setCalls] = useState<CallLogItem[]>([]);
  const [callsError, setCallsError] = useState<string | null>(null);
  const [loadingCalls, setLoadingCalls] = useState(true);
  const [selectedCall, setSelectedCall] = useState<CallLogItem | null>(null);

  const loadAllData = useCallback(async () => {
    setLoadingCalls(true);
    try {
      const [aRes, invRes, cRes] = await Promise.all([
        fetch("/api/admin/assistant", { cache: "no-store" }),
        fetch("/api/admin/inventory", { cache: "no-store" }),
        fetch("/api/admin/calls", { cache: "no-store" }),
      ]);

      const aData = await aRes.json();
      setIsLive(Boolean(aData.isLive));
      setMinutesUsed(Number(aData.minutesUsed || 0));
      setMonthlyAllowance(Number(aData.monthlyAllowanceMinutes || 300));
      if (aData.assistantName) setAssistantName(aData.assistantName);

      const invData = await invRes.json();
      setSupabaseConfigured(Boolean(invData.configured));
      setSupabaseNotice(invData.notice || null);
      const svcList: ServiceItem[] = Array.isArray(invData.services) ? invData.services : [];
      setServices(svcList);
      setBookings(Array.isArray(invData.bookings) ? invData.bookings : []);
      setBlockedDates(Array.isArray(invData.blockedDates) ? invData.blockedDates : []);

      const drafts: Record<
        string,
        { price_usd: string; units_available: string; is_available: boolean }
      > = {};
      for (const s of svcList) {
        drafts[s.id] = {
          price_usd: String(s.price_usd ?? 0),
          units_available: String(s.units_available ?? 1),
          is_available: Boolean(s.is_available),
        };
      }
      setEditingDrafts(drafts);

      const cData = await cRes.json();
      setCalls(Array.isArray(cData.calls) ? cData.calls : []);
      setCallsError(cData.error || null);
    } finally {
      setLoadingCalls(false);
    }
  }, []);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  const handleToggleAi = async () => {
    setTogglingAi(true);
    try {
      const next = !isLive;
      const res = await fetch("/api/admin/assistant", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isLive: next }),
      });
      if (res.ok) {
        setIsLive(next);
      }
    } finally {
      setTogglingAi(false);
    }
  };

  const handleSaveService = async (serviceId: string) => {
    const draft = editingDrafts[serviceId];
    if (!draft) return;
    setSavingServiceId(serviceId);
    setSaveFeedback(null);
    try {
      const res = await fetch("/api/admin/inventory", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceId,
          price_usd: Number(draft.price_usd),
          units_available: Number(draft.units_available),
          is_available: draft.is_available,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Update failed");
      setSaveFeedback({ type: "ok", msg: "Saved to Supabase. Sarah will quote the updated value on the next call." });
      await loadAllData();
    } catch (err: any) {
      setSaveFeedback({ type: "err", msg: err.message || "Failed to save room rate." });
    } finally {
      setSavingServiceId(null);
    }
  };

  const handleToggleBlockDate = async (dateStr: string, currentlyBlocked: boolean) => {
    if (!supabaseConfigured) return;
    setTogglingDate(dateStr);
    try {
      const res = await fetch("/api/admin/inventory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: currentlyBlocked ? "unblock" : "block",
          date: dateStr,
        }),
      });
      if (res.ok) {
        if (currentlyBlocked) {
          setBlockedDates((prev) => prev.filter((b) => b.blocked_date !== dateStr));
        } else {
          setBlockedDates((prev) => [...prev, { blocked_date: dateStr }]);
        }
      }
    } finally {
      setTogglingDate(null);
    }
  };

  // Calendar grid computation
  const calendarDays = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstDayOfWeek = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const blockedSet = new Set(blockedDates.map((b) => b.blocked_date));
    const dateStatusMap = new Map<string, "pending" | "confirmed">();

    for (const b of bookings) {
      const rawDate = b.check_in_date || (b.created_at ? b.created_at.slice(0, 10) : null);
      if (!rawDate) continue;
      if (b.status === "paid" || b.status === "confirmed") {
        dateStatusMap.set(rawDate, "confirmed");
      } else if (b.status === "pending" && dateStatusMap.get(rawDate) !== "confirmed") {
        dateStatusMap.set(rawDate, "pending");
      }
    }

    const cells: Array<{ day: number | null; dateStr: string | null; state: DayState }> = [];
    for (let i = 0; i < firstDayOfWeek; i++) {
      cells.push({ day: null, dateStr: null, state: "available" });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      let state: DayState = "available";
      if (blockedSet.has(dateStr)) {
        state = "blocked";
      } else if (dateStatusMap.get(dateStr) === "confirmed") {
        state = "confirmed";
      } else if (dateStatusMap.get(dateStr) === "pending") {
        state = "pending";
      }
      cells.push({ day: d, dateStr, state });
    }
    return cells;
  }, [calendarMonth, blockedDates, bookings]);

  const usagePercent = Math.min(100, Math.round((minutesUsed / Math.max(1, monthlyAllowance)) * 100));

  const rootCls = isDark ? "bg-[#090D16] text-slate-100" : "bg-[#F4F7FB] text-[#0F172A]";
  const cardCls = isDark
    ? "bg-[#0F172A] border border-slate-800 shadow-lg"
    : "bg-white border border-[#E2E8F0] shadow-[0_1px_3px_rgba(11,29,57,0.06)]";
  const subCls = isDark ? "bg-slate-900/70 border border-slate-800" : "bg-[#F8FAFC] border border-[#E2E8F0]";
  const inputCls = isDark
    ? "bg-slate-950 border border-slate-700 text-slate-100"
    : "bg-white border border-[#CBD5E1] text-[#0F172A]";
  const mutedText = isDark ? "text-slate-400" : "text-[#64748B]";

  const dayStateStyles: Record<DayState, string> = {
    available: isDark
      ? "bg-emerald-950/60 border-emerald-700/70 text-emerald-300 hover:bg-emerald-900/60"
      : "bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-emerald-100",
    pending: isDark
      ? "bg-amber-950/60 border-amber-700/70 text-amber-300 hover:bg-amber-900/60"
      : "bg-amber-50 border-amber-300 text-amber-800 hover:bg-amber-100",
    confirmed: isDark
      ? "bg-rose-950/60 border-rose-700/70 text-rose-300 hover:bg-rose-900/60"
      : "bg-[#FFF1F2] border-[#FDA4AF] text-[#BE123C] hover:bg-[#FFE4E6]",
    blocked: isDark
      ? "bg-slate-800 border-slate-600 text-slate-300 hover:bg-slate-700"
      : "bg-slate-200 border-slate-400 text-slate-700 hover:bg-slate-300",
  };

  return (
    <main className={`min-h-screen overflow-x-hidden transition-colors duration-150 ${rootCls} pb-16`}>
      {/* Top Bar */}
      <header
        className={`border-b px-4 sm:px-6 py-3.5 sticky top-0 z-40 ${
          isDark ? "bg-[#0B1120] border-slate-800" : "bg-[#0B1D39] border-[#1E3A5F]"
        }`}
      >
        <div className="max-w-[1200px] mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-9 w-9 rounded-[10px] bg-[#1E3A8A] border border-blue-400/30 flex items-center justify-center flex-shrink-0">
              <Activity className="h-4 w-4 text-blue-100" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-sm sm:text-base font-semibold tracking-[-0.02em] text-white truncate">
                  Admin Operations Portal
                </h1>
                <span className="px-2 py-0.5 text-[11px] font-medium rounded-full bg-[#162D54] text-blue-200 border border-[#2B4C80]">
                  {assistantName}
                </span>
              </div>
              <p className="text-[11px] text-slate-300 truncate">
                Live inventory, availability calendar &amp; Vapi call logs
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Minute-Usage Bar */}
            <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-lg bg-[#0F294A] border border-[#2B4C80] text-xs text-blue-100">
              <Clock className="h-3.5 w-3.5 text-blue-300 flex-shrink-0" />
              <div className="w-24 sm:w-28">
                <div className="flex justify-between text-[10px] font-mono mb-0.5">
                  <span>{minutesUsed}m</span>
                  <span className="text-blue-300">/ {monthlyAllowance}m</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      usagePercent > 85 ? "bg-rose-500" : "bg-emerald-400"
                    }`}
                    style={{ width: `${usagePercent}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Live / Pause AI Switch */}
            <button
              type="button"
              onClick={handleToggleAi}
              disabled={togglingAi}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                isLive
                  ? "bg-emerald-600/20 border-emerald-400/50 text-emerald-200 hover:bg-emerald-600/30"
                  : "bg-amber-600/20 border-amber-400/50 text-amber-200 hover:bg-amber-600/30"
              }`}
            >
              <Power className="h-3.5 w-3.5" />
              <span>{isLive ? "AI Live" : "AI Paused"}</span>
            </button>

            <Link
              href="/demo"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#162D54] border border-[#2B4C80] text-xs text-blue-100 hover:text-white transition-colors"
            >
              <span>/demo</span>
              <ExternalLink className="h-3 w-3" />
            </Link>

            <button
              type="button"
              onClick={() => setIsDark(!isDark)}
              aria-label="Toggle color theme"
              className="p-2 rounded-lg bg-[#0F294A] border border-[#2B4C80] text-blue-100 hover:text-white transition-colors"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-6 space-y-6">
        {!supabaseConfigured && supabaseNotice && (
          <div className="p-4 rounded-[12px] bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
              {supabaseNotice}
            </p>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Room Pricing & Inventory */}
          <section className={`lg:col-span-5 rounded-[12px] p-5 sm:p-6 border-t-2 border-t-[#0B1D39] ${cardCls}`}>
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <BedDouble className="h-4 w-4 text-[#1E3A8A] dark:text-blue-400" />
                <h2 className="text-sm font-semibold tracking-[-0.02em]">
                  Room Rates &amp; Inventory
                </h2>
              </div>
              <button
                type="button"
                onClick={loadAllData}
                className={`p-1.5 rounded-lg border text-xs ${subCls}`}
                title="Refresh"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingCalls ? "animate-spin" : ""}`} />
              </button>
            </div>

            {saveFeedback && (
              <div
                className={`mb-4 p-3 rounded-lg text-xs flex items-start gap-2 ${
                  saveFeedback.type === "ok"
                    ? "bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200"
                    : "bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200"
                }`}
              >
                {saveFeedback.type === "ok" ? (
                  <CheckCircle2 className="h-4 w-4 flex-shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" />
                )}
                <span>{saveFeedback.msg}</span>
              </div>
            )}

            {services.length === 0 ? (
              <div className={`rounded-[10px] p-6 text-center text-xs ${subCls} ${mutedText}`}>
                No rooms or services found in Supabase yet. Once `services` rows exist, you can edit nightly USD rates and unit counts here.
              </div>
            ) : (
              <div className="space-y-3">
                {services.map((svc) => {
                  const draft = editingDrafts[svc.id] || {
                    price_usd: String(svc.price_usd),
                    units_available: String(svc.units_available ?? 1),
                    is_available: svc.is_available,
                  };
                  return (
                    <div key={svc.id} className={`rounded-[10px] p-4 space-y-3 ${subCls}`}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold">{svc.service_name}</span>
                        <label className="inline-flex items-center gap-1.5 text-[11px] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={draft.is_available}
                            onChange={(e) =>
                              setEditingDrafts((prev) => ({
                                ...prev,
                                [svc.id]: { ...draft, is_available: e.target.checked },
                              }))
                            }
                            className="rounded border-slate-300"
                          />
                          <span>Available</span>
                        </label>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className={`block text-[10px] mb-1 ${mutedText}`}>Price (USD)</label>
                          <input
                            type="number"
                            min="0"
                            step="1"
                            value={draft.price_usd}
                            onChange={(e) =>
                              setEditingDrafts((prev) => ({
                                ...prev,
                                [svc.id]: { ...draft, price_usd: e.target.value },
                              }))
                            }
                            className={`w-full rounded-lg px-2.5 py-1.5 text-xs font-mono ${inputCls}`}
                          />
                        </div>
                        <div>
                          <label className={`block text-[10px] mb-1 ${mutedText}`}>Units</label>
                          <input
                            type="number"
                            min="0"
                            step="1"
                            value={draft.units_available}
                            onChange={(e) =>
                              setEditingDrafts((prev) => ({
                                ...prev,
                                [svc.id]: { ...draft, units_available: e.target.value },
                              }))
                            }
                            className={`w-full rounded-lg px-2.5 py-1.5 text-xs font-mono ${inputCls}`}
                          />
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleSaveService(svc.id)}
                        disabled={savingServiceId === svc.id}
                        className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#0F294A] hover:bg-[#163A66] text-white text-xs font-medium transition-colors disabled:opacity-50"
                      >
                        <Save className="h-3.5 w-3.5" />
                        <span>{savingServiceId === svc.id ? "Saving..." : "Save to Supabase"}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Right: Live Availability Calendar */}
          <section className={`lg:col-span-7 rounded-[12px] p-5 sm:p-6 border-t-2 border-t-[#1E3A8A] ${cardCls}`}>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2">
                <CalendarIcon className="h-4 w-4 text-[#1E3A8A] dark:text-blue-400" />
                <h2 className="text-sm font-semibold tracking-[-0.02em]">
                  Availability Calendar
                </h2>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setCalendarMonth(
                      new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1)
                    )
                  }
                  className={`p-1.5 rounded-lg border ${subCls}`}
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="text-xs font-mono font-semibold min-w-[115px] text-center">
                  {calendarMonth.toLocaleDateString("en-US", { month: "short", year: "numeric" })}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setCalendarMonth(
                      new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1)
                    )
                  }
                  className={`p-1.5 rounded-lg border ${subCls}`}
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* 4-State Legend */}
            <div className="flex flex-wrap items-center gap-3 mb-4 text-[11px]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" /> Available
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-amber-500" /> Pending Payment Hold
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#FB7185]" /> Confirmed / Filled
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-slate-500" /> Blocked (click date)
              </span>
            </div>

            <div className="grid grid-cols-7 gap-1.5 text-center text-[10px] font-mono mb-1.5">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                <div key={d} className={mutedText}>
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {calendarDays.map((cell, idx) =>
                cell.day === null ? (
                  <div key={`empty-${idx}`} className="h-10 sm:h-11" />
                ) : (
                  <button
                    key={cell.dateStr}
                    type="button"
                    disabled={!supabaseConfigured || togglingDate === cell.dateStr}
                    onClick={() =>
                      cell.dateStr &&
                      handleToggleBlockDate(cell.dateStr, cell.state === "blocked")
                    }
                    className={`h-10 sm:h-11 rounded-lg border text-xs font-mono font-medium transition-all flex items-center justify-center ${
                      dayStateStyles[cell.state]
                    } disabled:opacity-70`}
                    title={`${cell.dateStr} (${cell.state})`}
                  >
                    {cell.day}
                  </button>
                )
              )}
            </div>
          </section>
        </div>

        {/* Call Logs, Transcripts & Audio Playback */}
        <section className={`rounded-[12px] p-5 sm:p-6 border-t-2 border-t-[#0B1D39] ${cardCls}`}>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <Phone className="h-4 w-4 text-[#059669]" />
              <h2 className="text-sm font-semibold tracking-[-0.02em]">
                Recent Vapi Calls, Transcripts &amp; Audio
              </h2>
            </div>
            <span className={`text-xs font-mono ${mutedText}`}>{calls.length} calls</span>
          </div>

          {callsError && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-200">
              {callsError}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-6 space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
              {calls.length === 0 ? (
                <div className={`rounded-[10px] p-6 text-center text-xs ${subCls} ${mutedText}`}>
                  {loadingCalls ? "Loading call logs..." : "No calls recorded yet."}
                </div>
              ) : (
                calls.map((c) => {
                  const active = selectedCall?.id === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedCall(c)}
                      className={`w-full text-left p-3.5 rounded-[10px] border transition-all ${
                        active
                          ? "border-[#1E3A8A] bg-[#EFF6FF]/70 dark:bg-blue-950/30 dark:border-blue-500"
                          : subCls
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                        <span className="text-xs font-mono font-semibold truncate">
                          {c.customerPhone || c.type}
                        </span>
                        <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                          {c.durationSeconds}s &bull; {c.toolCallsCount} tool
                        </span>
                      </div>
                      <div className={`flex flex-wrap items-center justify-between gap-2 text-[11px] ${mutedText}`}>
                        <span>{c.endedReason || c.status}</span>
                        <span className="font-mono">
                          {c.startedAt ? new Date(c.startedAt).toLocaleString() : "—"}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Transcript & Audio Playback Panel */}
            <div className={`lg:col-span-6 rounded-[10px] p-4 flex flex-col min-h-[260px] ${subCls}`}>
              {!selectedCall ? (
                <div className={`flex-1 flex flex-col items-center justify-center text-xs py-10 ${mutedText}`}>
                  <FileText className="h-6 w-6 mb-2 opacity-50" />
                  <p>Select a call to inspect transcript &amp; recording.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-xs font-semibold truncate">
                        Call {selectedCall.id.slice(0, 12)}...
                      </h3>
                      <p className={`text-[11px] ${mutedText}`}>
                        {selectedCall.type} &bull; {selectedCall.durationSeconds}s
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedCall(null)}
                      className={`p-1 rounded ${mutedText}`}
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  {selectedCall.recordingUrl ? (
                    <div className="space-y-1.5">
                      <span className={`text-[11px] font-medium flex items-center gap-1.5 ${mutedText}`}>
                        <Volume2 className="h-3.5 w-3.5" /> Audio Recording
                      </span>
                      <audio controls className="w-full h-9" src={selectedCall.recordingUrl} />
                    </div>
                  ) : (
                    <p className={`text-[11px] italic ${mutedText}`}>No audio recording URL on this call.</p>
                  )}

                  <div>
                    <span className={`text-[11px] font-medium block mb-1.5 ${mutedText}`}>
                      Transcript
                    </span>
                    <pre
                      className={`text-xs whitespace-pre-wrap break-words font-sans leading-relaxed max-h-56 overflow-y-auto p-3 rounded-lg border ${
                        isDark ? "bg-slate-950 border-slate-800 text-slate-200" : "bg-white border-[#E2E8F0] text-[#0F172A]"
                      }`}
                    >
                      {selectedCall.transcript || "(No spoken transcript recorded)"}
                    </pre>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
