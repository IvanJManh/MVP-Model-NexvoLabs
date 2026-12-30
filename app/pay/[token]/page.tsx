"use client";

import React, { useEffect, useState, useMemo } from "react";
import { useParams, useSearchParams } from "next/navigation";
import {
  ShieldCheck,
  Clock,
  CreditCard,
  Smartphone,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  MessageCircle,
  Globe,
  Sun,
  Moon,
  QrCode,
  Wallet,
  Lock,
  Receipt,
  Calendar,
  BedDouble,
  User,
} from "lucide-react";
import type { CheckoutBookingPayload } from "@/app/api/pay/[token]/route";

type LangCode = "EN" | "FR" | "DE" | "RU";
type CurrencyCode = "USD" | "LKR";
type UsdMethod = "stripe" | "apple_pay";
type LkrMethod = "payhere" | "lankaqr" | "wallets";

const TRANSLATIONS: Record<
  LangCode,
  {
    secureCheckout: string;
    reservationRef: string;
    holdExpiresIn: string;
    staySummary: string;
    guest: string;
    roomOrService: string;
    dates: string;
    nights: string;
    nightlyRate: string;
    totalStay: string;
    depositDue: string;
    currencyLabel: string;
    exchangeNote: (rate: number) => string;
    paymentMethod: string;
    stripeLabel: string;
    stripeDesc: string;
    applePayLabel: string;
    applePayDesc: string;
    payhereLabel: string;
    payhereDesc: string;
    lankaqrLabel: string;
    lankaqrDesc: string;
    walletsLabel: string;
    walletsDesc: string;
    payButton: (amountStr: string) => string;
    processing: string;
    expiredTitle: string;
    expiredDesc: string;
    extendHold: string;
    extending: string;
    declinedTitle: string;
    declinedDesc: string;
    retryPayment: string;
    receiptTitle: string;
    receiptSubtitle: string;
    paymentRef: string;
    paidOn: string;
    amountPaid: string;
    whatsappHelp: string;
    whatsappReceipt: string;
    notFoundTitle: string;
    notFoundDesc: string;
    loading: string;
    poweredBy: string;
  }
> = {
  EN: {
    secureCheckout: "Secure Reservation Deposit",
    reservationRef: "Booking Reference",
    holdExpiresIn: "Room hold expires in",
    staySummary: "Reservation Summary",
    guest: "Guest",
    roomOrService: "Suite / Service",
    dates: "Stay Dates",
    nights: "Nights",
    nightlyRate: "Nightly Rate",
    totalStay: "Total Stay Value",
    depositDue: "Deposit Due Now (20%)",
    currencyLabel: "Payment Currency",
    exchangeNote: (rate) => `Indicative conversion rate: 1 USD = ${rate.toLocaleString()} LKR`,
    paymentMethod: "Select Payment Method",
    stripeLabel: "Credit / Debit Card (Stripe)",
    stripeDesc: "Visa, Mastercard, Amex — instant confirmation",
    applePayLabel: "Apple Pay / Google Pay",
    applePayDesc: "1-tap express wallet checkout",
    payhereLabel: "PayHere Sri Lanka",
    payhereDesc: "Local & international cards in LKR",
    lankaqrLabel: "LankaQR",
    lankaqrDesc: "Scan with any Sri Lankan banking app",
    walletsLabel: "Mobile Wallets (FriMi / Genie / eZ Cash)",
    walletsDesc: "Direct local digital wallet settlement",
    payButton: (amt) => `Pay Deposit ${amt}`,
    processing: "Redirecting to secure payment...",
    expiredTitle: "Reservation Hold Expired",
    expiredDesc:
      "Your temporary room hold has expired. Extend the hold for 15 minutes or message our concierge on WhatsApp to reconfirm availability.",
    extendHold: "Extend Hold (15 min)",
    extending: "Extending hold...",
    declinedTitle: "Card Payment Declined",
    declinedDesc:
      "Your card issuer declined the authorization. Please retry with another card or switch to LKR (PayHere / LankaQR).",
    retryPayment: "Retry Payment",
    receiptTitle: "Reservation Confirmed & Paid",
    receiptSubtitle: "Read-only payment receipt for your confirmed stay.",
    paymentRef: "Payment Reference",
    paidOn: "Paid On",
    amountPaid: "Deposit Paid",
    whatsappHelp: "Message Concierge on WhatsApp",
    whatsappReceipt: "Request Copy on WhatsApp",
    notFoundTitle: "Reservation Link Unavailable",
    notFoundDesc:
      "This checkout link could not be matched to an active reservation. Please verify the link or contact the property directly.",
    loading: "Loading reservation details...",
    poweredBy: "Encrypted 256-bit TLS Checkout",
  },
  FR: {
    secureCheckout: "Acompte de Réservation Sécurisé",
    reservationRef: "Référence de réservation",
    holdExpiresIn: "Option valable pendant",
    staySummary: "Détails du séjour",
    guest: "Client",
    roomOrService: "Suite / Service",
    dates: "Dates du séjour",
    nights: "Nuits",
    nightlyRate: "Tarif par nuit",
    totalStay: "Montant total du séjour",
    depositDue: "Acompte à régler (20 %)",
    currencyLabel: "Devise de paiement",
    exchangeNote: (rate) => `Taux de conversion indicatif : 1 USD = ${rate.toLocaleString()} LKR`,
    paymentMethod: "Choisir le mode de paiement",
    stripeLabel: "Carte bancaire (Stripe)",
    stripeDesc: "Visa, Mastercard, Amex — confirmation immédiate",
    applePayLabel: "Apple Pay / Google Pay",
    applePayDesc: "Paiement express en un clic",
    payhereLabel: "PayHere Sri Lanka",
    payhereDesc: "Cartes locales et internationales en LKR",
    lankaqrLabel: "LankaQR",
    lankaqrDesc: "Scanner avec toute application bancaire sri-lankaise",
    walletsLabel: "Portefeuilles mobiles (FriMi / Genie / eZ Cash)",
    walletsDesc: "Règlement direct par portefeuille numérique local",
    payButton: (amt) => `Payer l'acompte ${amt}`,
    processing: "Redirection vers le paiement sécurisé...",
    expiredTitle: "Option de réservation expirée",
    expiredDesc:
      "Votre blocage temporaire a expiré. Prolongez l'option de 15 minutes ou contactez notre concierge sur WhatsApp.",
    extendHold: "Prolonger l'option (15 min)",
    extending: "Prolongation...",
    declinedTitle: "Paiement par carte refusé",
    declinedDesc:
      "Votre banque a refusé l'autorisation. Veuillez réessayer avec une autre carte ou passer en LKR (PayHere / LankaQR).",
    retryPayment: "Réessayer le paiement",
    receiptTitle: "Réservation confirmée et payée",
    receiptSubtitle: "Reçu de paiement en lecture seule pour votre séjour.",
    paymentRef: "Référence de paiement",
    paidOn: "Payé le",
    amountPaid: "Acompte réglé",
    whatsappHelp: "Contacter le concierge sur WhatsApp",
    whatsappReceipt: "Recevoir une copie sur WhatsApp",
    notFoundTitle: "Lien de réservation introuvable",
    notFoundDesc:
      "Ce lien de paiement ne correspond à aucune réservation active. Veuillez vérifier l'URL ou contacter l'établissement.",
    loading: "Chargement des détails de la réservation...",
    poweredBy: "Paiement chiffré TLS 256 bits",
  },
  DE: {
    secureCheckout: "Sichere Reservierungsanzahlung",
    reservationRef: "Buchungsreferenz",
    holdExpiresIn: "Reservierung gültig für",
    staySummary: "Buchungsübersicht",
    guest: "Gast",
    roomOrService: "Suite / Leistung",
    dates: "Reisedaten",
    nights: "Nächte",
    nightlyRate: "Preis pro Nacht",
    totalStay: "Gesamtbetrag",
    depositDue: "Fällige Anzahlung (20 %)",
    currencyLabel: "Zahlungswährung",
    exchangeNote: (rate) => `Richtkurs: 1 USD = ${rate.toLocaleString()} LKR`,
    paymentMethod: "Zahlungsmethode wählen",
    stripeLabel: "Kredit- / Debitkarte (Stripe)",
    stripeDesc: "Visa, Mastercard, Amex — sofortige Bestätigung",
    applePayLabel: "Apple Pay / Google Pay",
    applePayDesc: "Express-Checkout mit einem Klick",
    payhereLabel: "PayHere Sri Lanka",
    payhereDesc: "Lokale & internationale Karten in LKR",
    lankaqrLabel: "LankaQR",
    lankaqrDesc: "Mit jeder sri-lankischen Banking-App scannen",
    walletsLabel: "Mobile Wallets (FriMi / Genie / eZ Cash)",
    walletsDesc: "Direkte Zahlung per lokalem Digital-Wallet",
    payButton: (amt) => `Anzahlung ${amt} zahlen`,
    processing: "Weiterleitung zur sicheren Zahlung...",
    expiredTitle: "Reservierungsoption abgelaufen",
    expiredDesc:
      "Ihre vorübergehende Zimmerreservierung ist abgelaufen. Verlängern Sie die Option um 15 Minuten oder schreiben Sie uns auf WhatsApp.",
    extendHold: "Option verlängern (15 Min.)",
    extending: "Wird verlängert...",
    declinedTitle: "Kartenzahlung abgelehnt",
    declinedDesc:
      "Ihre Bank hat die Zahlung abgelehnt. Bitte versuchen Sie eine andere Karte oder wechseln Sie zu LKR (PayHere / LankaQR).",
    retryPayment: "Zahlung wiederholen",
    receiptTitle: "Buchung bestätigt & bezahlt",
    receiptSubtitle: "Schreibgeschützter Zahlungsbeleg für Ihren Aufenthalt.",
    paymentRef: "Zahlungsreferenz",
    paidOn: "Bezahlt am",
    amountPaid: "Gezahlte Anzahlung",
    whatsappHelp: "Concierge auf WhatsApp schreiben",
    whatsappReceipt: "Beleg per WhatsApp anfordern",
    notFoundTitle: "Buchungslink nicht gefunden",
    notFoundDesc:
      "Dieser Zahlungslink konnte keiner aktiven Buchung zugeordnet werden. Bitte prüfen Sie den Link.",
    loading: "Buchungsdetails werden geladen...",
    poweredBy: "256-Bit TLS-verschlüsselter Checkout",
  },
  RU: {
    secureCheckout: "Безопасная оплата депозита",
    reservationRef: "Номер бронирования",
    holdExpiresIn: "Бронь удерживается ещё",
    staySummary: "Детали бронирования",
    guest: "Гость",
    roomOrService: "Номер / Услуга",
    dates: "Даты проживания",
    nights: "Ночей",
    nightlyRate: "Тариф за ночь",
    totalStay: "Общая стоимость",
    depositDue: "Депозит к оплате (20%)",
    currencyLabel: "Валюта оплаты",
    exchangeNote: (rate) => `Ориентировочный курс: 1 USD = ${rate.toLocaleString()} LKR`,
    paymentMethod: "Выберите способ оплаты",
    stripeLabel: "Банковская карта (Stripe)",
    stripeDesc: "Visa, Mastercard, Amex — мгновенное подтверждение",
    applePayLabel: "Apple Pay / Google Pay",
    applePayDesc: "Быстрая оплата в один клик",
    payhereLabel: "PayHere Шри-Ланка",
    payhereDesc: "Местные и международные карты в LKR",
    lankaqrLabel: "LankaQR",
    lankaqrDesc: "Оплата по QR через любое банковское приложение Шри-Ланки",
    walletsLabel: "Мобильные кошельки (FriMi / Genie / eZ Cash)",
    walletsDesc: "Прямая оплата через местный электронный кошелёк",
    payButton: (amt) => `Оплатить депозит ${amt}`,
    processing: "Переход к защищённой оплате...",
    expiredTitle: "Срок удержания брони истёк",
    expiredDesc:
      "Временная бронь номера истекла. Продлите удержание на 15 минут или свяжитесь с консьержем в WhatsApp.",
    extendHold: "Продлить бронь (15 мин)",
    extending: "Продление...",
    declinedTitle: "Карта отклонена",
    declinedDesc:
      "Банк отклонил транзакцию. Попробуйте другую карту или переключитесь на оплату в LKR (PayHere / LankaQR).",
    retryPayment: "Повторить оплату",
    receiptTitle: "Бронирование подтверждено и оплачено",
    receiptSubtitle: "Квитанция об оплате (только для чтения).",
    paymentRef: "Номер платежа",
    paidOn: "Дата оплаты",
    amountPaid: "Оплаченный депозит",
    whatsappHelp: "Написать консьержу в WhatsApp",
    whatsappReceipt: "Запросить копию в WhatsApp",
    notFoundTitle: "Ссылка на оплату недоступна",
    notFoundDesc:
      "Не удалось найти активное бронирование по этой ссылке. Проверьте ссылку или свяжитесь с отелем.",
    loading: "Загрузка данных бронирования...",
    poweredBy: "Защищено 256-битным шифрованием TLS",
  },
};

export default function TokenCheckoutPage() {
  const params = useParams<{ token: string }>();
  const searchParams = useSearchParams();
  const token = params?.token || "";

  const [booking, setBooking] = useState<CheckoutBookingPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFoundError, setNotFoundError] = useState<string | null>(null);

  const [lang, setLang] = useState<LangCode>("EN");
  const [currency, setCurrency] = useState<CurrencyCode>("USD");
  const [usdMethod, setUsdMethod] = useState<UsdMethod>("stripe");
  const [lkrMethod, setLkrMethod] = useState<LkrMethod>("payhere");
  const [isDark, setIsDark] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isExtending, setIsExtending] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);

  const t = TRANSLATIONS[lang];

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setNotFoundError(null);
      try {
        const qaState = searchParams.get("state");
        const query = qaState ? `?state=${encodeURIComponent(qaState)}` : "";
        const res = await fetch(`/api/pay/${encodeURIComponent(token)}${query}`, {
          cache: "no-store",
        });
        const data = await res.json();
        if (!res.ok || !data.booking) {
          throw new Error(data.error || "Booking not found");
        }
        if (active) {
          setBooking(data.booking);
        }
      } catch (err: any) {
        if (active) {
          setNotFoundError(err.message || "Reservation not found.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    if (token) load();
    return () => {
      active = false;
    };
  }, [token, searchParams]);

  // Live countdown timer for pending hold
  useEffect(() => {
    if (!booking?.expiresAt || booking.status !== "pending") {
      setSecondsLeft(null);
      return;
    }
    const updateTimer = () => {
      const diff = Math.max(
        0,
        Math.floor((new Date(booking.expiresAt!).getTime() - Date.now()) / 1000)
      );
      setSecondsLeft(diff);
      if (diff === 0 && booking.status === "pending") {
        setBooking((prev) => (prev ? { ...prev, status: "expired" } : prev));
      }
    };
    updateTimer();
    const id = setInterval(updateTimer, 1000);
    return () => clearInterval(id);
  }, [booking?.expiresAt, booking?.status]);

  const formattedCountdown = useMemo(() => {
    if (secondsLeft === null) return null;
    const m = Math.floor(secondsLeft / 60);
    const s = secondsLeft % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }, [secondsLeft]);

  const depositFormatted = useMemo(() => {
    if (!booking) return "";
    if (currency === "USD") {
      return `$${booking.depositUsd.toFixed(2)}`;
    }
    const lkr = Math.round(booking.depositUsd * booking.exchangeRateLkr);
    return `LKR ${lkr.toLocaleString()}`;
  }, [booking, currency]);

  const waHref = useMemo(() => {
    if (!booking?.propertyWhatsapp) return null;
    const digits = booking.propertyWhatsapp.replace(/[^\d]/g, "");
    if (!digits) return null;
    const msg = `Hello ${booking.propertyName || "Concierge"}, I am inquiring about booking reference ${booking.bookingRef} (${booking.serviceName}).`;
    return `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`;
  }, [booking]);

  const handleExtendHold = async () => {
    if (!booking) return;
    setIsExtending(true);
    try {
      const res = await fetch(`/api/pay/${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "extend_hold" }),
      });
      const data = await res.json();
      if (res.ok && data.expiresAt) {
        setBooking({ ...booking, status: "pending", expiresAt: data.expiresAt });
      }
    } finally {
      setIsExtending(false);
    }
  };

  const handleRetryPayment = () => {
    if (!booking) return;
    setBooking({ ...booking, status: "pending" });
  };

  const handlePaySubmit = async () => {
    if (!booking) return;
    setIsSubmitting(true);
    try {
      const method = currency === "USD" ? usdMethod : lkrMethod;
      const res = await fetch(`/api/pay/${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "initiate_payment", currency, method }),
      });
      const data = await res.json();
      if (data.redirectUrl) {
        window.location.href = data.redirectUrl;
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const surfaceBg = isDark ? "bg-[#090D16] text-slate-100" : "bg-[#F4F7FB] text-[#0F172A]";
  const cardCls = isDark
    ? "bg-[#0F172A] border border-slate-800 shadow-lg"
    : "bg-white border border-[#E2E8F0] shadow-[0_1px_3px_rgba(11,29,57,0.06)]";
  const subCardCls = isDark
    ? "bg-slate-900/70 border border-slate-800"
    : "bg-[#F8FAFC] border border-[#E2E8F0]";
  const mutedText = isDark ? "text-slate-400" : "text-[#64748B]";

  return (
    <main className={`min-h-screen transition-colors duration-150 ${surfaceBg} pb-16`}>
      {/* Top Bar */}
      <header
        className={`border-b px-4 sm:px-6 py-3.5 ${
          isDark ? "bg-[#0B1120] border-slate-800" : "bg-[#0B1D39] border-[#1E3A5F]"
        }`}
      >
        <div className="max-w-3xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-8 w-8 rounded-lg bg-[#1E3A8A] border border-blue-400/30 flex items-center justify-center flex-shrink-0">
              <ShieldCheck className="h-4 w-4 text-blue-100" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm font-semibold tracking-[-0.02em] text-white truncate">
                {booking?.propertyName || t.secureCheckout}
              </h1>
              <p className="text-[11px] text-blue-200/80 truncate">{t.poweredBy}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* 4-Language Switcher */}
            <div className="inline-flex items-center rounded-lg bg-[#0F294A] border border-[#2B4C80] p-0.5">
              <Globe className="h-3.5 w-3.5 text-blue-200 mx-1.5 hidden sm:block" />
              {(["EN", "FR", "DE", "RU"] as LangCode[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang(code)}
                  className={`px-2 py-1 text-[11px] font-mono font-medium rounded-md transition-all ${
                    lang === code
                      ? "bg-white text-[#0B1D39]"
                      : "text-blue-200 hover:text-white"
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>

            {/* Light / Dark Toggle */}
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

      <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-6 space-y-5">
        {loading ? (
          <div className={`rounded-[12px] p-10 text-center ${cardCls}`}>
            <RefreshCw className="h-6 w-6 animate-spin mx-auto text-[#1E3A8A] mb-3" />
            <p className={`text-sm ${mutedText}`}>{t.loading}</p>
          </div>
        ) : notFoundError || !booking ? (
          <div className={`rounded-[12px] p-8 text-center space-y-4 ${cardCls}`}>
            <div className="h-12 w-12 rounded-full bg-rose-500/10 border border-rose-500/20 flex items-center justify-center mx-auto">
              <AlertTriangle className="h-6 w-6 text-rose-500" />
            </div>
            <div>
              <h2 className="text-base font-semibold tracking-[-0.02em]">{t.notFoundTitle}</h2>
              <p className={`text-xs mt-1.5 max-w-md mx-auto leading-relaxed ${mutedText}`}>
                {notFoundError || t.notFoundDesc}
              </p>
            </div>
          </div>
        ) : (
          <>
            {/* Declined Card Retry Banner */}
            {booking.status === "declined" && (
              <div className="rounded-[12px] p-4 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="h-5 w-5 text-rose-600 dark:text-rose-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-xs font-semibold text-rose-900 dark:text-rose-200">
                      {t.declinedTitle}
                    </h3>
                    <p className="text-xs text-rose-700 dark:text-rose-300 mt-0.5">
                      {t.declinedDesc}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleRetryPayment}
                  className="px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium flex-shrink-0 transition-colors"
                >
                  {t.retryPayment}
                </button>
              </div>
            )}

            {/* Read-Only Receipt Screen when Paid */}
            {booking.status === "paid" ? (
              <div className={`rounded-[12px] p-6 space-y-5 border-t-2 border-t-[#059669] ${cardCls}`}>
                <div className="flex items-start gap-3">
                  <div className="h-10 w-10 rounded-full bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center flex-shrink-0">
                    <Receipt className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                  </div>
                  <div>
                    <h2 className="text-base font-semibold tracking-[-0.02em]">{t.receiptTitle}</h2>
                    <p className={`text-xs mt-0.5 ${mutedText}`}>{t.receiptSubtitle}</p>
                  </div>
                </div>

                <div className={`rounded-[10px] p-4 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs ${subCardCls}`}>
                  <div>
                    <span className={`block text-[11px] ${mutedText}`}>{t.reservationRef}</span>
                    <span className="font-mono font-semibold">{booking.bookingRef}</span>
                  </div>
                  <div>
                    <span className={`block text-[11px] ${mutedText}`}>{t.paymentRef}</span>
                    <span className="font-mono font-semibold">
                      {booking.paymentReference || `PAY-${booking.bookingRef}`}
                    </span>
                  </div>
                  <div>
                    <span className={`block text-[11px] ${mutedText}`}>{t.roomOrService}</span>
                    <span className="font-medium">{booking.serviceName}</span>
                  </div>
                  <div>
                    <span className={`block text-[11px] ${mutedText}`}>{t.amountPaid}</span>
                    <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                      ${booking.depositUsd.toFixed(2)} USD
                    </span>
                  </div>
                  {booking.paidAt && (
                    <div className="sm:col-span-2">
                      <span className={`block text-[11px] ${mutedText}`}>{t.paidOn}</span>
                      <span className="font-mono">
                        {new Date(booking.paidAt).toLocaleString()}
                      </span>
                    </div>
                  )}
                </div>

                {waHref && (
                  <a
                    href={waHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-medium transition-colors"
                  >
                    <MessageCircle className="h-4 w-4" />
                    <span>{t.whatsappReceipt}</span>
                  </a>
                )}
              </div>
            ) : booking.status === "expired" ? (
              /* Expired Hold Screen */
              <div className={`rounded-[12px] p-6 space-y-5 border-t-2 border-t-amber-500 ${cardCls}`}>
                <div className="flex items-start gap-3">
                  <div className="h-10 w-10 rounded-full bg-amber-500/10 border border-amber-500/30 flex items-center justify-center flex-shrink-0">
                    <Clock className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                  </div>
                  <div>
                    <h2 className="text-base font-semibold tracking-[-0.02em]">{t.expiredTitle}</h2>
                    <p className={`text-xs mt-1 leading-relaxed ${mutedText}`}>{t.expiredDesc}</p>
                  </div>
                </div>

                <div className={`rounded-[10px] p-4 flex flex-wrap items-center justify-between gap-3 text-xs ${subCardCls}`}>
                  <div>
                    <span className={`block text-[11px] ${mutedText}`}>{t.reservationRef}</span>
                    <span className="font-mono font-semibold">{booking.bookingRef}</span>
                  </div>
                  <div>
                    <span className={`block text-[11px] ${mutedText}`}>{t.roomOrService}</span>
                    <span className="font-medium">{booking.serviceName}</span>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  <button
                    type="button"
                    onClick={handleExtendHold}
                    disabled={isExtending}
                    className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#0F294A] hover:bg-[#163A66] text-white text-xs font-medium transition-colors disabled:opacity-50"
                  >
                    <RefreshCw className={`h-4 w-4 ${isExtending ? "animate-spin" : ""}`} />
                    <span>{isExtending ? t.extending : t.extendHold}</span>
                  </button>

                  {waHref && (
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-medium transition-colors"
                    >
                      <MessageCircle className="h-4 w-4" />
                      <span>{t.whatsappHelp}</span>
                    </a>
                  )}
                </div>
              </div>
            ) : (
              /* Active Pending Checkout Flow */
              <>
                {/* Hold Countdown & Ref Bar */}
                <div className={`rounded-[12px] p-4 flex flex-wrap items-center justify-between gap-3 ${cardCls}`}>
                  <div className="flex items-center gap-2 text-xs">
                    <span className={mutedText}>{t.reservationRef}:</span>
                    <span className="font-mono font-semibold px-2 py-0.5 rounded bg-[#EFF6FF] dark:bg-slate-800 text-[#0F294A] dark:text-blue-300">
                      {booking.bookingRef}
                    </span>
                  </div>
                  {formattedCountdown && (
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs font-mono">
                      <Clock className="h-3.5 w-3.5" />
                      <span>
                        {t.holdExpiresIn} {formattedCountdown}
                      </span>
                    </div>
                  )}
                </div>

                {/* Reservation Summary Card */}
                <div className={`rounded-[12px] p-6 space-y-4 border-t-2 border-t-[#0B1D39] ${cardCls}`}>
                  <h2 className="text-sm font-semibold tracking-[-0.02em]">{t.staySummary}</h2>

                  <div className={`rounded-[10px] p-4 space-y-2.5 text-xs ${subCardCls}`}>
                    {booking.guestName && (
                      <div className="flex items-center justify-between gap-4">
                        <span className={`inline-flex items-center gap-1.5 ${mutedText}`}>
                          <User className="h-3.5 w-3.5" /> {t.guest}
                        </span>
                        <span className="font-medium">{booking.guestName}</span>
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-4">
                      <span className={`inline-flex items-center gap-1.5 ${mutedText}`}>
                        <BedDouble className="h-3.5 w-3.5" /> {t.roomOrService}
                      </span>
                      <span className="font-medium">{booking.serviceName}</span>
                    </div>
                    {(booking.checkInDate || booking.checkOutDate) && (
                      <div className="flex items-center justify-between gap-4">
                        <span className={`inline-flex items-center gap-1.5 ${mutedText}`}>
                          <Calendar className="h-3.5 w-3.5" /> {t.dates}
                        </span>
                        <span className="font-mono">
                          {booking.checkInDate || "—"} → {booking.checkOutDate || "—"}
                        </span>
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-4">
                      <span className={mutedText}>{t.nightlyRate}</span>
                      <span className="font-mono">
                        ${booking.nightlyRateUsd.toFixed(2)} × {booking.nights} {t.nights}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <span className={mutedText}>{t.totalStay}</span>
                      <span className="font-mono">${booking.totalUsd.toFixed(2)} USD</span>
                    </div>
                    <div className="pt-2 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between gap-4 text-sm font-semibold">
                      <span>{t.depositDue}</span>
                      <span className="font-mono text-[#059669] dark:text-emerald-400">
                        {depositFormatted}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Currency & Payment Methods Card */}
                <div className={`rounded-[12px] p-6 space-y-5 border-t-2 border-t-[#1E3A8A] ${cardCls}`}>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold tracking-[-0.02em]">{t.currencyLabel}</h3>
                      <p className={`text-[11px] mt-0.5 ${mutedText}`}>
                        {t.exchangeNote(booking.exchangeRateLkr)}
                      </p>
                    </div>

                    <div className="inline-flex rounded-lg p-1 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                      {(["USD", "LKR"] as CurrencyCode[]).map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setCurrency(c)}
                          className={`px-3.5 py-1.5 rounded-md text-xs font-mono font-semibold transition-all ${
                            currency === c
                              ? "bg-[#0B1D39] text-white shadow-sm"
                              : `${mutedText} hover:text-[#0F172A] dark:hover:text-white`
                          }`}
                        >
                          {c === "USD" ? "USD ($)" : "LKR (Rs.)"}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <p className={`text-xs font-medium ${mutedText}`}>{t.paymentMethod}</p>

                    {currency === "USD" ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <button
                          type="button"
                          onClick={() => setUsdMethod("stripe")}
                          className={`text-left p-3.5 rounded-[10px] border transition-all ${
                            usdMethod === "stripe"
                              ? "border-[#1E3A8A] bg-[#EFF6FF]/70 dark:bg-blue-950/30 dark:border-blue-500 ring-1 ring-[#1E3A8A]/20"
                              : `${subCardCls}`
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-xs font-semibold flex items-center gap-1.5">
                              <CreditCard className="h-4 w-4 text-[#1E3A8A] dark:text-blue-400" />
                              {t.stripeLabel}
                            </span>
                            {usdMethod === "stripe" && (
                              <CheckCircle2 className="h-4 w-4 text-[#1E3A8A] dark:text-blue-400" />
                            )}
                          </div>
                          <p className={`text-[11px] ${mutedText}`}>{t.stripeDesc}</p>
                        </button>

                        <button
                          type="button"
                          onClick={() => setUsdMethod("apple_pay")}
                          className={`text-left p-3.5 rounded-[10px] border transition-all ${
                            usdMethod === "apple_pay"
                              ? "border-[#1E3A8A] bg-[#EFF6FF]/70 dark:bg-blue-950/30 dark:border-blue-500 ring-1 ring-[#1E3A8A]/20"
                              : `${subCardCls}`
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-xs font-semibold flex items-center gap-1.5">
                              <Smartphone className="h-4 w-4 text-[#1E3A8A] dark:text-blue-400" />
                              {t.applePayLabel}
                            </span>
                            {usdMethod === "apple_pay" && (
                              <CheckCircle2 className="h-4 w-4 text-[#1E3A8A] dark:text-blue-400" />
                            )}
                          </div>
                          <p className={`text-[11px] ${mutedText}`}>{t.applePayDesc}</p>
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {[
                          { id: "payhere" as LkrMethod, label: t.payhereLabel, desc: t.payhereDesc, icon: CreditCard },
                          { id: "lankaqr" as LkrMethod, label: t.lankaqrLabel, desc: t.lankaqrDesc, icon: QrCode },
                          { id: "wallets" as LkrMethod, label: t.walletsLabel, desc: t.walletsDesc, icon: Wallet },
                        ].map((m) => {
                          const Icon = m.icon;
                          const selected = lkrMethod === m.id;
                          return (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => setLkrMethod(m.id)}
                              className={`text-left p-3.5 rounded-[10px] border transition-all ${
                                selected
                                  ? "border-[#1E3A8A] bg-[#EFF6FF]/70 dark:bg-blue-950/30 dark:border-blue-500 ring-1 ring-[#1E3A8A]/20"
                                  : `${subCardCls}`
                              }`}
                            >
                              <div className="flex items-center justify-between mb-1 gap-2">
                                <span className="text-xs font-semibold flex items-center gap-1.5">
                                  <Icon className="h-4 w-4 text-[#1E3A8A] dark:text-blue-400 flex-shrink-0" />
                                  <span>{m.label}</span>
                                </span>
                                {selected && (
                                  <CheckCircle2 className="h-4 w-4 text-[#1E3A8A] dark:text-blue-400 flex-shrink-0" />
                                )}
                              </div>
                              <p className={`text-[11px] ${mutedText}`}>{m.desc}</p>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="space-y-2.5 pt-1">
                    <button
                      type="button"
                      onClick={handlePaySubmit}
                      disabled={isSubmitting}
                      className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-sm font-semibold shadow-sm transition-all disabled:opacity-50"
                    >
                      <Lock className="h-4 w-4" />
                      <span>{isSubmitting ? t.processing : t.payButton(depositFormatted)}</span>
                    </button>

                    {waHref && (
                      <a
                        href={waHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg border text-xs font-medium transition-colors ${
                          isDark
                            ? "border-slate-700 text-slate-200 hover:bg-slate-800"
                            : "border-[#CBD5E1] text-[#0F294A] hover:bg-[#F8FAFC]"
                        }`}
                      >
                        <MessageCircle className="h-4 w-4 text-[#059669]" />
                        <span>{t.whatsappHelp}</span>
                      </a>
                    )}
                  </div>
                </div>
              </>
            )}
          </>
        )}
      </div>
    </main>
  );
}
