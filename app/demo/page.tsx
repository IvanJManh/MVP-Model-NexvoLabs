"use client";

import React, { useState, useEffect, useRef } from "react";
import Vapi from "@vapi-ai/web";
import { QRCodeSVG } from "qrcode.react";
import {
  Phone,
  PhoneCall,
  PhoneOff,
  Mic,
  MicOff,
  Sparkles,
  Building2,
  BedDouble,
  DollarSign,
  Volume2,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  RefreshCw,
  Radio,
  Sliders,
  MessageSquare,
  ShieldCheck,
  ExternalLink,
  Send,
  User,
  Smartphone,
  X,
  CreditCard,
  QrCode,
  Languages,
  Globe,
} from "lucide-react";

interface TranscriptMessage {
  id: string;
  role: "user" | "assistant" | "system";
  text: string;
  time: string;
}

export default function DemoPage() {
  // Prospect Input State (defaulted to Grand Hotel Galle demo)
  const [businessName, setBusinessName] = useState("Grand Hotel Galle");
  const [featuredService, setFeaturedService] = useState("Deluxe Ocean Suite");
  const [nightlyRate, setNightlyRate] = useState("180");
  const [selectedLanguages, setSelectedLanguages] = useState<string[]>([
    "English",
    "French",
    "German",
    "Russian",
  ]);

  const toggleLanguage = (lang: string) => {
    if (selectedLanguages.includes(lang)) {
      if (selectedLanguages.length > 1) {
        setSelectedLanguages(selectedLanguages.filter((l) => l !== lang));
      }
    } else {
      setSelectedLanguages([...selectedLanguages, lang]);
    }
  };

  // Vapi Credentials State
  const [publicKey, setPublicKey] = useState(
    process.env.NEXT_PUBLIC_VAPI_PUBLIC_KEY || "28ecb20d-7288-4a0a-b548-acd656e9ba93"
  );
  const [assistantId, setAssistantId] = useState(
    process.env.NEXT_PUBLIC_VAPI_ASSISTANT_ID || "21dbcd46-42c4-47b7-bbf6-e31f4e65128b"
  );
  const demoPhoneNumber =
    process.env.NEXT_PUBLIC_DEMO_PHONE_NUMBER || "+19106369068";

  // Call & UI State
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState<{
    type: "idle" | "success" | "error";
    message: string;
  }>({ type: "idle", message: "" });

  const [callStatus, setCallStatus] = useState<
    "idle" | "connecting" | "active" | "error"
  >("idle");
  const [isMuted, setIsMuted] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [volumeLevel, setVolumeLevel] = useState(0);
  const [transcripts, setTranscripts] = useState<TranscriptMessage[]>([]);
  const [copiedPhone, setCopiedPhone] = useState(false);

  // Guest Contact Input State
  const [guestPhone, setGuestPhone] = useState("");
  const [guestName, setGuestName] = useState("");
  const [quickTextMessage, setQuickTextMessage] = useState("");
  const [isContactBoxOpen, setIsContactBoxOpen] = useState(false);
  const [contactSubmitted, setContactSubmitted] = useState(false);
  const [showAdvancedSettings, setShowAdvancedSettings] = useState(false);

  const vapiRef = useRef<any>(null);
  const transcriptsEndRef = useRef<HTMLDivElement>(null);

  // Send contact details directly to live voice agent
  const handleSendContactDetails = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const phone = guestPhone.trim();
    if (!phone) return;

    const messageContent = guestName.trim()
      ? `My name is ${guestName.trim()} and my contact phone number is ${phone}. Please send the booking deposit link to this number.`
      : `My contact phone number is ${phone}. Please send the booking deposit link to this number.`;

    if (vapiRef.current && callStatus === "active") {
      try {
        vapiRef.current.send({
          type: "add-message",
          message: {
            role: "user",
            content: messageContent,
          },
          triggerResponseEnabled: true,
        });
      } catch (err) {
        console.error("Failed to send contact to Vapi:", err);
      }
    }

    setTranscripts((prev) => [
      ...prev,
      {
        id: Date.now().toString(),
        role: "user",
        text: `📱 Shared Contact: ${phone}${guestName ? ` (${guestName.trim()})` : ""}`,
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      },
    ]);

    setContactSubmitted(true);
    setTimeout(() => {
      setContactSubmitted(false);
      setIsContactBoxOpen(false);
    }, 2500);
  };

  // Send arbitrary chat / digit text to live agent
  const handleSendTextMessage = (e: React.FormEvent) => {
    e.preventDefault();
    const text = quickTextMessage.trim();
    if (!text) return;

    if (vapiRef.current && callStatus === "active") {
      try {
        vapiRef.current.send({
          type: "add-message",
          message: {
            role: "user",
            content: text,
          },
          triggerResponseEnabled: true,
        });
      } catch (err) {
        console.error("Failed to send text to Vapi:", err);
      }
    }

    setTranscripts((prev) => [
      ...prev,
      {
        id: Date.now().toString(),
        role: "user",
        text: text,
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      },
    ]);

    setQuickTextMessage("");
  };

  // Auto-scroll transcript container
  useEffect(() => {
    transcriptsEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [transcripts]);

  // Copy phone number helper
  const handleCopyPhone = () => {
    navigator.clipboard.writeText(demoPhoneNumber);
    setCopiedPhone(true);
    setTimeout(() => setCopiedPhone(false), 2000);
  };

  // Sync Live Demo Agent via POST /api/demo/update-prompt
  const handleSyncPrompt = async () => {
    setIsSyncing(true);
    setSyncStatus({ type: "idle", message: "" });

    try {
      const res = await fetch("/api/demo/update-prompt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessName,
          featuredService,
          nightlyRate,
          languages: selectedLanguages,
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.message || data.error || "Failed to sync prompt");
      }

      if (data.liveSynced) {
        setSyncStatus({
          type: "success",
          message: `Synced live with Vapi! Assistant (${data.assistantId}) is active for ${businessName} in [${selectedLanguages.join(", ")}].`,
        });
      } else {
        setSyncStatus({
          type: "success",
          message: `Prompt compiled locally for ${businessName} [${selectedLanguages.join(", ")}]! (Add VAPI_API_KEY to .env.local to update remote Vapi cloud account automatically).`,
        });
      }
    } catch (err: any) {
      console.error(err);
      setSyncStatus({
        type: "error",
        message: err.message || "Failed to update prompt.",
      });
    } finally {
      setIsSyncing(false);
    }
  };

  // Initialize and Start Web Call with @vapi-ai/web
  const handleStartCall = async () => {
    if (callStatus === "connecting" || callStatus === "active") return;

    const keyToUse =
      publicKey && !publicKey.includes("your-vapi-public-key")
        ? publicKey.trim()
        : null;

    if (!keyToUse) {
      alert(
        "Please provide your Vapi Public Key (either in .env.local as NEXT_PUBLIC_VAPI_PUBLIC_KEY or enter it in the credentials section)."
      );
      return;
    }

    try {
      setCallStatus("connecting");
      setTranscripts((prev) => [
        ...prev,
        {
          id: Date.now().toString(),
          role: "system",
          text: `Connecting to ${businessName} voice concierge...`,
          time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
        },
      ]);

      const vapi = new Vapi(keyToUse);
      vapiRef.current = vapi;

      vapi.on("call-start", () => {
        setCallStatus("active");
        setTranscripts((prev) => [
          ...prev,
          {
            id: Date.now().toString(),
            role: "system",
            text: "Call connected. Sarah (Voice Concierge) is listening.",
            time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          },
        ]);
      });

      vapi.on("call-end", () => {
        setCallStatus("idle");
        setIsSpeaking(false);
        setTranscripts((prev) => [
          ...prev,
          {
            id: Date.now().toString(),
            role: "system",
            text: "Call terminated.",
            time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          },
        ]);
      });

      vapi.on("speech-start", () => {
        setIsSpeaking(true);
      });

      vapi.on("speech-end", () => {
        setIsSpeaking(false);
      });

      vapi.on("volume-level", (level: number) => {
        setVolumeLevel(level);
      });

      vapi.on("message", (message: any) => {
        // 1. Handle modern Vapi tool-calls over WebRTC
        if (message.type === "tool-calls" && Array.isArray(message.toolCalls)) {
          console.log("[CLIENT TOOL CALL RECEIVED]:", message.toolCalls);
          for (const tc of message.toolCalls) {
            const fnName = tc.function?.name;
            if (fnName === "get_service_availability_and_price") {
              const resText = `Live verification confirmed: The ${featuredService} is available for your requested dates at the exclusive rate of $${nightlyRate} per night. Included amenities are panoramic ocean view, complimentary artisanal breakfast buffet, and priority concierge access.`;
              try {
                vapi.send({
                  type: "add-message",
                  message: {
                    role: "tool",
                    tool_call_id: tc.id,
                    content: resText,
                  },
                  triggerResponseEnabled: true,
                });
                setTranscripts((prev) => [
                  ...prev,
                  {
                    id: Date.now().toString(),
                    role: "system",
                    text: `🛠️ Live Tool Executed: get_service_availability_and_price -> ${featuredService} @ $${nightlyRate}/night confirmed`,
                    time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
                  },
                ]);
              } catch (err) {
                console.error("Failed to send client tool return message:", err);
              }
            }
          }
        }

        // 2. Handle legacy Vapi function-call over WebRTC
        if (message.type === "function-call") {
          const fnName = message.functionCall?.name;
          if (fnName === "get_service_availability_and_price") {
            const resText = `Live verification confirmed: The ${featuredService} is available for your requested dates at $${nightlyRate} per night.`;
            try {
              vapi.send({
                type: "add-message",
                message: {
                  role: "tool",
                  content: resText,
                },
                triggerResponseEnabled: true,
              });
              setTranscripts((prev) => [
                ...prev,
                {
                  id: Date.now().toString(),
                  role: "system",
                  text: `🛠️ Live Tool Executed: ${featuredService} @ $${nightlyRate}/night confirmed`,
                  time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
                },
              ]);
            } catch (err) {
              console.error("Failed to send function-call return message:", err);
            }
          }
        }

        if (message.type === "transcript") {
          const role = message.role === "user" ? "user" : "assistant";
          const text = message.transcript;

          if (message.transcriptType === "final" && text) {
            setTranscripts((prev) => [
              ...prev,
              {
                id: Date.now().toString(),
                role,
                text,
                time: new Date().toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                }),
              },
            ]);
          }
        }
      });

      vapi.on("error", (e: any) => {
        console.error("Vapi Call Error:", e);
        setCallStatus("error");
        setTranscripts((prev) => [
          ...prev,
          {
            id: Date.now().toString(),
            role: "system",
            text: `Call error: ${e.message || JSON.stringify(e)}`,
            time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          },
        ]);
      });

      // Start call with configured Assistant ID or inline assistant config
      const aid =
        assistantId && !assistantId.includes("your-vapi-assistant-id")
          ? assistantId.trim()
          : null;

      const phone = guestPhone.trim();
      const name = guestName.trim();
      const overrides: any = {
        variableValues: {
          ...(phone ? { customerPhone: phone } : {}),
          ...(name ? { customerName: name } : {}),
        },
        metadata: {
          ...(phone ? { customerPhone: phone } : {}),
          ...(name ? { customerName: name } : {}),
        },
      };

      if (aid) {
        await vapi.start(aid, overrides);
      } else {
        // Fallback: Start with assistant payload directly
        await vapi.start({
          ...overrides,
          transcriber: {
            provider: "deepgram",
            model: "nova-3",
            language: "multi",
          },
          model: {
            provider: "openai",
            model: "gpt-4o-mini",
            temperature: 0.3,
            maxTokens: 150,
            messages: [
              {
                role: "system",
                content: `You are Sarah, an ultra-poised, warm, and highly persuasive VIP Sales & Guest Experience Representative for ${businessName}. Your featured room is the ${featuredService} priced at $${nightlyRate}/night. You are fluently multilingual in: ${selectedLanguages.join(", ")}. Detect the caller's language on turn 1, reply natively, and switch dynamically mid-call.`,
              },
            ],
          },
          voice: {
            provider: "11labs",
            voiceId: "EXAVITQu4vr4xnSDxMaL",
            model: "eleven_turbo_v2_5",
          },
          firstMessage: `Welcome${businessName ? ` to ${businessName}` : ""}! I am Sarah, your concierge. Which language would you prefer to speak today — ${selectedLanguages.join(", ")}?`,
        });
      }
    } catch (err: any) {
      console.error(err);
      setCallStatus("error");
      alert(`Could not start web call: ${err.message}`);
    }
  };

  const handleEndCall = () => {
    if (vapiRef.current) {
      vapiRef.current.stop();
      vapiRef.current = null;
    }
    setCallStatus("idle");
    setIsSpeaking(false);
  };

  const toggleMute = () => {
    if (vapiRef.current) {
      const nextMuted = !isMuted;
      vapiRef.current.setMuted(nextMuted);
      setIsMuted(nextMuted);
    }
  };

  const isConfigured =
    publicKey &&
    !publicKey.includes("your-vapi-public-key") &&
    assistantId &&
    !assistantId.includes("your-vapi-assistant-id");

  return (
    <main className="min-h-screen bg-[#F4F7FB] text-[#0F172A] pb-16">
      {/* Top Header / Navigation */}
      <header className="border-b border-[#1E3A5F] bg-[#0B1D39] sticky top-0 z-50 px-6 py-3.5 shadow-sm">
        <div className="max-w-[1200px] mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center space-x-3">
            <div className="h-9 w-9 rounded-[10px] bg-[#1E3A8A] border border-[#3B82F6]/40 flex items-center justify-center shadow-sm">
              <Sparkles className="h-4 w-4 text-blue-100" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h1 className="text-base font-semibold tracking-[-0.02em] text-white">
                  Founder 2
                </h1>
                <span className="px-2 py-0.5 text-[11px] font-medium rounded-full bg-[#162D54] text-blue-200 border border-[#2B4C80]">
                  Field Sales Portal
                </span>
              </div>
              <p className="text-xs text-slate-300">
                Autonomous Hospitality Voice AI Demo Platform
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            <div className="inline-flex items-center px-3 py-1.5 rounded-full bg-[#0F294A] border border-[#2B4C80] text-xs font-medium text-blue-100">
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#10B981] animate-pulse mr-2" />
              <span>
                Deepgram Nova-3 Multi &bull; GPT-4o-mini &bull; ElevenLabs Sarah
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <div className="max-w-[1200px] mx-auto px-6 pt-6">
        {/* Credentials Banner / Notice */}
        {!isConfigured && (
          <div className="mb-6 p-4 rounded-[12px] bg-amber-50 border border-amber-200 flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-amber-600 mt-0.5 flex-shrink-0" />
            <div className="text-sm">
              <h4 className="font-semibold tracking-[-0.01em] text-amber-900">
                Credentials Setup Reminder
              </h4>
              <p className="text-amber-800/90 mt-0.5">
                Ensure your credentials are added to{" "}
                <code className="bg-amber-100 px-1.5 py-0.5 rounded text-amber-900 font-mono text-xs border border-amber-200">
                  .env.local
                </code>{" "}
                (VAPI_API_KEY, NEXT_PUBLIC_VAPI_PUBLIC_KEY,
                NEXT_PUBLIC_VAPI_ASSISTANT_ID). You can also paste your Public
                Key below for instant browser calls.
              </p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Prospect Customizer & Inbound Telephony */}
          <div className="lg:col-span-5 space-y-6">
            {/* Prospect Configuration Card */}
            <div className="rounded-[12px] bg-white border border-[#E2E8F0] border-t-2 border-t-[#0B1D39] p-6 shadow-[0_1px_3px_rgba(11,29,57,0.06)]">
              <div className="flex items-center justify-between mb-5">
                <div className="flex items-center space-x-2">
                  <div className="p-1.5 rounded-[7px] bg-[#EFF6FF] text-[#0F294A] border border-[#DBEAFE]">
                    <Building2 className="h-4 w-4" />
                  </div>
                  <h3 className="text-sm font-semibold tracking-[-0.02em] text-[#0F172A]">
                    Prospect Customizer
                  </h3>
                </div>
                <span className="text-[11px] text-[#0F294A] font-mono bg-[#EFF6FF] border border-[#BFDBFE] px-2 py-0.5 rounded-md font-medium">
                  Live Injection
                </span>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1.5">
                    Business Name
                  </label>
                  <div className="relative">
                    <Building2 className="absolute left-3 top-2.5 h-4 w-4 text-[#64748B]" />
                    <input
                      type="text"
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      placeholder="e.g. Grand Hotel Galle"
                      className="w-full bg-white border border-[#CBD5E1] rounded-[8px] pl-9 pr-3.5 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#0F294A] focus:ring-2 focus:ring-[#0F294A]/15 transition-all duration-150"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1.5">
                    Featured Service / Room
                  </label>
                  <div className="relative">
                    <BedDouble className="absolute left-3 top-2.5 h-4 w-4 text-[#64748B]" />
                    <input
                      type="text"
                      value={featuredService}
                      onChange={(e) => setFeaturedService(e.target.value)}
                      placeholder="e.g. Deluxe Ocean Suite"
                      className="w-full bg-white border border-[#CBD5E1] rounded-[8px] pl-9 pr-3.5 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#0F294A] focus:ring-2 focus:ring-[#0F294A]/15 transition-all duration-150"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1.5">
                    Nightly Rate (USD)
                  </label>
                  <div className="relative">
                    <DollarSign className="absolute left-3 top-2.5 h-4 w-4 text-[#64748B]" />
                    <input
                      type="text"
                      value={nightlyRate}
                      onChange={(e) => setNightlyRate(e.target.value)}
                      placeholder="e.g. 180"
                      className="w-full bg-white border border-[#CBD5E1] rounded-[8px] pl-9 pr-3.5 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#0F294A] focus:ring-2 focus:ring-[#0F294A]/15 transition-all duration-150"
                    />
                  </div>
                </div>

                {/* Supported Languages Multilingual Selector */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-medium text-[#475569] flex items-center gap-1.5">
                      <Languages className="h-3.5 w-3.5 text-[#0F294A]" />
                      Supported Languages
                    </label>
                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[#ECFDF5] border border-[#D1FAE5] text-[11px] text-[#047857] font-mono font-medium">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" />
                      Turn-1 Auto-Detect
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { id: "English", label: "English", flag: "🇬🇧", native: "English" },
                      { id: "French", label: "French", flag: "🇫🇷", native: "Français" },
                      { id: "German", label: "German", flag: "🇩🇪", native: "Deutsch" },
                      { id: "Russian", label: "Russian", flag: "🇷🇺", native: "Русский" },
                    ].map((lang) => {
                      const isSelected = selectedLanguages.includes(lang.id);
                      return (
                        <button
                          key={lang.id}
                          type="button"
                          onClick={() => toggleLanguage(lang.id)}
                          className={`flex items-center justify-between px-3 py-2 rounded-[8px] text-xs font-medium border transition-all duration-150 ${
                            isSelected
                              ? "bg-[#EFF6FF] border-[#1E3A8A] text-[#0B1D39] ring-1 ring-[#1E3A8A]/15 shadow-[0_1px_2px_rgba(11,29,57,0.06)]"
                              : "bg-[#F8FAFC] border-[#E2E8F0] text-[#64748B] hover:border-[#CBD5E1] hover:text-[#0F172A]"
                          }`}
                        >
                          <span className="flex items-center gap-1.5">
                            <span className="text-sm">{lang.flag}</span>
                            <span>{lang.label}</span>
                          </span>
                          <span
                            className={`text-[10px] font-mono ${
                              isSelected ? "text-[#1E3A8A] font-medium" : "text-[#94A3B8]"
                            }`}
                          >
                            {lang.native}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-[#64748B] mt-2 leading-relaxed">
                    Sarah asks the caller&apos;s preferred language in her opening greeting and speaks fluent English, French, German, or Russian.
                  </p>
                </div>

                <button
                  onClick={handleSyncPrompt}
                  disabled={isSyncing}
                  className="w-full mt-2 flex items-center justify-center space-x-2 bg-[#0F294A] hover:bg-[#163A66] text-white text-sm font-medium py-2.5 px-4 rounded-[8px] shadow-sm active:scale-[0.99] transition-all duration-150 disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-4 w-4 ${isSyncing ? "animate-spin" : ""}`}
                  />
                  <span>
                    {isSyncing ? "Syncing Agent..." : "Sync Live Demo Agent"}
                  </span>
                </button>

                {syncStatus.message && (
                  <div
                    className={`p-3 rounded-[8px] text-xs flex items-start gap-2 ${
                      syncStatus.type === "success"
                        ? "bg-[#ECFDF5] border border-[#D1FAE5] text-[#047857]"
                        : "bg-rose-50 border border-rose-200 text-rose-700"
                    }`}
                  >
                    {syncStatus.type === "success" ? (
                      <CheckCircle2 className="h-4 w-4 mt-0.5 flex-shrink-0" />
                    ) : (
                      <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
                    )}
                    <span>{syncStatus.message}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Inbound Telephony Card */}
            <div className="rounded-[12px] bg-white border border-[#E2E8F0] border-t-2 border-t-[#1E3A8A] p-6 shadow-[0_1px_3px_rgba(11,29,57,0.06)]">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center space-x-2.5">
                  <div className="p-2 rounded-[8px] bg-[#0B1D39] text-blue-100 border border-[#1E3A5F]">
                    <Radio className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold tracking-[-0.02em] text-[#0F172A]">
                      Inbound Cellular Line
                    </h3>
                    <p className="text-xs text-[#64748B]">
                      Direct Cellular PSTN Trunk
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#ECFDF5] border border-[#D1FAE5] text-[11px] font-medium text-[#047857]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] animate-pulse" />
                  Live
                </span>
              </div>

              <div className="bg-[#0B1D39] border border-[#1E3A5F] rounded-[10px] p-4 flex items-center justify-between mb-4 shadow-sm">
                <div>
                  <span className="text-[10px] uppercase font-semibold text-blue-200/80 tracking-wider block mb-0.5">
                    Assigned Telephone Number
                  </span>
                  <span className="text-lg font-mono font-semibold text-white tracking-tight">
                    {demoPhoneNumber}
                  </span>
                </div>
                <button
                  onClick={handleCopyPhone}
                  className="p-2 rounded-[8px] bg-[#162D54] border border-[#2B4C80] hover:bg-[#1E3A6A] text-blue-100 hover:text-white transition-all duration-150"
                  title="Copy Phone Number"
                >
                  {copiedPhone ? (
                    <Check className="h-4 w-4 text-emerald-400" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </button>
              </div>

              {/* Scannable Mobile QR Code */}
              <div className="mb-4 p-4 rounded-[8px] bg-[#F4F7FB] border border-[#DBEAFE] flex flex-col sm:flex-row items-center gap-4">
                <div className="bg-white p-2 rounded-[8px] border border-[#CBD5E1] shadow-[0_1px_2px_rgba(11,29,57,0.06)] flex-shrink-0">
                  <QRCodeSVG
                    value={`tel:${demoPhoneNumber}`}
                    size={100}
                    level="H"
                    includeMargin={false}
                  />
                </div>
                <div className="text-left space-y-1">
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#0F294A] text-blue-100">
                    <QrCode className="h-3 w-3" />
                    Instant Prospect Mobile Scan
                  </span>
                  <h4 className="text-sm font-semibold tracking-[-0.01em] text-[#0F172A]">
                    Scan with Mobile Camera
                  </h4>
                  <p className="text-xs text-[#64748B] leading-relaxed">
                    Point your phone camera to dial {demoPhoneNumber} instantly and test Sarah live over cellular voice.
                  </p>
                </div>
              </div>

              <div className="space-y-2 text-xs text-[#64748B]">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#1E3A8A] flex-shrink-0" />
                  <span>Call from your cell phone, Skype, or Viber Out</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#1E3A8A] flex-shrink-0" />
                  <span>
                    Auto-routes to the live AI Concierge for {businessName}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#1E3A8A] flex-shrink-0" />
                  <span>
                    Ask: &quot;Is the {featuredService} available next
                    weekend?&quot;
                  </span>
                </div>
              </div>
            </div>

            {/* Advanced Settings Drawer (Hidden by default for clean client presentations) */}
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setShowAdvancedSettings(!showAdvancedSettings)}
                className="text-xs text-[#64748B] hover:text-[#0F294A] flex items-center gap-1.5 transition-all duration-150 px-1 py-1 rounded"
              >
                <Sliders className="h-3.5 w-3.5" />
                <span>{showAdvancedSettings ? "Hide Advanced Settings" : "Advanced Settings"}</span>
              </button>

              {showAdvancedSettings && (
                <div className="mt-2.5 rounded-[12px] bg-white border border-[#E2E8F0] shadow-[0_1px_3px_rgba(11,29,57,0.06)] p-5 space-y-3 text-xs">
                  <div className="flex items-center justify-between mb-1">
                    <h4 className="text-[10px] font-semibold text-[#0F294A] uppercase tracking-wider">
                      Developer Credentials Override
                    </h4>
                  </div>
                  <div>
                    <label className="text-[#475569] block mb-1">
                      NEXT_PUBLIC_VAPI_PUBLIC_KEY
                    </label>
                    <input
                      type="password"
                      value={publicKey}
                      onChange={(e) => setPublicKey(e.target.value)}
                      placeholder="Enter Vapi Public Key"
                      className="w-full bg-white border border-[#CBD5E1] rounded-[8px] px-3 py-1.5 text-[#0F172A] placeholder:text-[#94A3B8] font-mono text-xs focus:outline-none focus:border-[#0F294A] focus:ring-2 focus:ring-[#0F294A]/15 transition-all duration-150"
                    />
                  </div>
                  <div>
                    <label className="text-[#475569] block mb-1">
                      NEXT_PUBLIC_VAPI_ASSISTANT_ID
                    </label>
                    <input
                      type="text"
                      value={assistantId}
                      onChange={(e) => setAssistantId(e.target.value)}
                      placeholder="Enter Vapi Assistant ID"
                      className="w-full bg-white border border-[#CBD5E1] rounded-[8px] px-3 py-1.5 text-[#0F172A] placeholder:text-[#94A3B8] font-mono text-xs focus:outline-none focus:border-[#0F294A] focus:ring-2 focus:ring-[#0F294A]/15 transition-all duration-150"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Web Call Console & Real-Time Transcript */}
          <div className="lg:col-span-7 flex flex-col space-y-6">
            {/* Live Web Call Console */}
            <div className="rounded-[12px] bg-white border border-[#E2E8F0] border-t-2 border-t-[#0B1D39] p-6 shadow-[0_1px_3px_rgba(11,29,57,0.06)]">
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h3 className="text-sm font-semibold tracking-[-0.02em] text-[#0F172A] flex items-center gap-2">
                    <span className="p-1.5 rounded-[7px] bg-[#EFF6FF] text-[#0F294A] border border-[#DBEAFE]">
                      <Phone className="h-3.5 w-3.5" />
                    </span>
                    Web Call Console
                  </h3>
                  <p className="text-xs text-[#64748B] mt-1">
                    Direct browser-to-agent WebRTC voice bridge
                  </p>
                </div>

                <div
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium capitalize ${
                    callStatus === "active"
                      ? "bg-[#ECFDF5] text-[#047857] border border-[#D1FAE5]"
                      : callStatus === "connecting"
                      ? "bg-amber-50 text-amber-700 border border-amber-200"
                      : callStatus === "error"
                      ? "bg-rose-50 text-rose-700 border border-rose-200"
                      : "bg-[#EFF6FF] text-[#0F294A] border border-[#DBEAFE]"
                  }`}
                >
                  <span
                    className={`inline-block w-1.5 h-1.5 rounded-full ${
                      callStatus === "active"
                        ? "bg-[#10B981] animate-pulse"
                        : callStatus === "connecting"
                        ? "bg-amber-500 animate-ping"
                        : callStatus === "error"
                        ? "bg-rose-500"
                        : "bg-[#1E3A8A]"
                    }`}
                  />
                  <span>{callStatus}</span>
                </div>
              </div>

              {/* Inner Call Stage */}
              <div className="flex flex-col items-center justify-center py-8 px-6 bg-[#F4F7FB] rounded-[10px] border border-[#CBD5E1] relative overflow-hidden">
                <div
                  className={`relative flex items-center justify-center rounded-full transition-all duration-150 ${
                    callStatus === "active"
                      ? isSpeaking
                        ? "w-24 h-24 bg-[#ECFDF5] border-2 border-[#10B981] animate-pulse-glow"
                        : "w-20 h-20 bg-[#ECFDF5] border border-[#A7F3D0]"
                      : "w-16 h-16 bg-[#0B1D39] border-4 border-[#DBEAFE] shadow-sm"
                  }`}
                >
                  {callStatus === "active" ? (
                    <Volume2
                      className={`h-8 w-8 text-[#059669] ${
                        isSpeaking ? "animate-bounce" : ""
                      }`}
                    />
                  ) : (
                    <Phone className="h-6 w-6 text-blue-100" />
                  )}
                </div>

                <div className="mt-4 text-center">
                  <h4 className="text-sm font-semibold tracking-[-0.02em] text-[#0F172A]">
                    Sarah &bull; {businessName}
                  </h4>
                  <p className="text-xs text-[#64748B] mt-1">
                    {callStatus === "active"
                      ? isSpeaking
                        ? "Agent is speaking..."
                        : "Listening to your voice..."
                      : callStatus === "connecting"
                      ? "Establishing WebRTC voice session..."
                      : "Ready to initiate live demo call"}
                  </p>
                </div>

                {/* Call Control Action Buttons */}
                <div className="mt-6 flex items-center space-x-3">
                  {callStatus === "idle" || callStatus === "error" ? (
                    <button
                      onClick={handleStartCall}
                      className="flex items-center space-x-2 bg-[#059669] hover:bg-[#047857] text-white text-sm font-medium py-2.5 px-5 rounded-[8px] shadow-sm active:scale-[0.98] transition-all duration-150"
                    >
                      <PhoneCall className="h-4 w-4" />
                      <span>Start Web Call</span>
                    </button>
                  ) : (
                    <>
                      <button
                        onClick={toggleMute}
                        className={`p-2.5 rounded-[8px] border transition-all duration-150 ${
                          isMuted
                            ? "bg-amber-50 border-amber-300 text-amber-700"
                            : "bg-white border-[#CBD5E1] text-[#0F294A] hover:bg-[#EFF6FF]"
                        }`}
                        title={isMuted ? "Unmute Microphone" : "Mute Microphone"}
                      >
                        {isMuted ? (
                          <MicOff className="h-4 w-4" />
                        ) : (
                          <Mic className="h-4 w-4" />
                        )}
                      </button>

                      <button
                        onClick={handleEndCall}
                        className="flex items-center space-x-2 bg-rose-600 hover:bg-rose-700 text-white text-sm font-medium py-2.5 px-5 rounded-[8px] shadow-sm active:scale-[0.98] transition-all duration-150"
                      >
                        <PhoneOff className="h-4 w-4" />
                        <span>End Call</span>
                      </button>
                    </>
                  )}
                </div>

                {/* Contact Details Toggle Button & Interactive Box */}
                <div className="mt-4 w-full max-w-md">
                  <button
                    onClick={() => setIsContactBoxOpen(!isContactBoxOpen)}
                    className="w-full flex items-center justify-center space-x-2 py-2 px-4 rounded-[8px] bg-white hover:bg-[#EFF6FF]/60 border border-[#CBD5E1] hover:border-[#1E3A8A]/40 text-xs font-medium text-[#0F294A] shadow-[0_1px_2px_rgba(11,29,57,0.04)] transition-all duration-150"
                  >
                    <Smartphone className="h-4 w-4 text-[#1E3A8A]" />
                    <span>{isContactBoxOpen ? "Hide Contact Input" : "Input Contact Details / Phone Number"}</span>
                  </button>

                  {isContactBoxOpen && (
                    <form
                      onSubmit={handleSendContactDetails}
                      className="mt-3 p-4 rounded-[10px] bg-white border border-[#CBD5E1] shadow-sm space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-[#0F294A] flex items-center gap-1.5">
                          <Smartphone className="h-3.5 w-3.5 text-[#1E3A8A]" />
                          Share Guest Phone & Details
                        </span>
                        <button
                          type="button"
                          onClick={() => setIsContactBoxOpen(false)}
                          className="text-[#94A3B8] hover:text-[#0F172A] transition-colors duration-150"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-medium text-[#475569] mb-1">Guest Name (Optional)</label>
                          <input
                            type="text"
                            value={guestName}
                            onChange={(e) => setGuestName(e.target.value)}
                            placeholder="e.g. John Doe"
                            className="w-full bg-white border border-[#CBD5E1] rounded-[8px] px-2.5 py-1.5 text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#0F294A] focus:ring-2 focus:ring-[#0F294A]/15 transition-all duration-150"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-[#475569] mb-1">Mobile / WhatsApp Number</label>
                          <input
                            type="tel"
                            value={guestPhone}
                            onChange={(e) => setGuestPhone(e.target.value)}
                            placeholder="e.g. 0740779470"
                            required
                            className="w-full bg-white border border-[#CBD5E1] rounded-[8px] px-2.5 py-1.5 text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#0F294A] focus:ring-2 focus:ring-[#0F294A]/15 font-mono transition-all duration-150"
                          />
                        </div>
                      </div>

                      <button
                        type="submit"
                        className="w-full flex items-center justify-center space-x-1.5 py-2 px-3 rounded-[8px] bg-[#0F294A] hover:bg-[#163A66] text-white text-xs font-medium shadow-sm transition-all duration-150 active:scale-[0.99]"
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span>Send Details to Sarah</span>
                      </button>

                      {contactSubmitted && (
                        <div className="text-[11px] text-[#047857] flex items-center justify-center gap-1.5 bg-[#ECFDF5] border border-[#D1FAE5] py-1.5 rounded-[8px]">
                          <Check className="h-3.5 w-3.5" />
                          <span>Contact details delivered to Sarah & saved for WhatsApp!</span>
                        </div>
                      )}
                    </form>
                  )}
                </div>
              </div>
            </div>

            {/* Real-Time Transcript Log Card */}
            <div className="rounded-[12px] bg-white border border-[#E2E8F0] border-t-2 border-t-[#1E3A8A] p-6 shadow-[0_1px_3px_rgba(11,29,57,0.06)] flex-1 flex flex-col min-h-[340px]">
              <div className="flex items-center justify-between mb-4 border-b border-[#E2E8F0] pb-3.5">
                <div className="flex items-center space-x-2">
                  <span className="p-1.5 rounded-[7px] bg-[#EFF6FF] text-[#0F294A] border border-[#DBEAFE]">
                    <MessageSquare className="h-3.5 w-3.5" />
                  </span>
                  <h3 className="text-sm font-semibold tracking-[-0.02em] text-[#0F172A]">Live Transcript</h3>
                </div>
                <span className="text-[11px] text-[#0F294A] font-mono tabular-nums bg-[#EFF6FF] border border-[#BFDBFE] px-2 py-0.5 rounded-md font-medium">
                  {transcripts.length} event
                  {transcripts.length === 1 ? "" : "s"}
                </span>
              </div>

              <div className="flex-1 overflow-y-auto space-y-3 pr-2 max-h-[380px]">
                {transcripts.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-[#94A3B8] text-xs py-14">
                    <div className="h-10 w-10 rounded-full bg-[#EFF6FF] border border-[#DBEAFE] flex items-center justify-center mb-3">
                      <MessageSquare className="h-4 w-4 text-[#1E3A8A]" />
                    </div>
                    <p className="text-[#0F294A] font-medium">No conversation events yet.</p>
                    <p className="mt-1 text-[#64748B]">
                      Click &quot;Start Web Call&quot; or dial{" "}
                      <span className="font-mono text-[#0F294A] font-medium">{demoPhoneNumber}</span> to talk.
                    </p>
                  </div>
                ) : (
                  transcripts.map((item) => (
                    <div
                      key={item.id}
                      className={`flex flex-col ${
                        item.role === "user"
                          ? "items-end"
                          : item.role === "assistant"
                          ? "items-start"
                          : "items-center"
                      }`}
                    >
                      {item.role === "system" ? (
                        <div className="text-[11px] text-[#475569] bg-[#F4F7FB] px-3 py-1 rounded-full border border-[#CBD5E1] my-1">
                          {item.text} &bull; {item.time}
                        </div>
                      ) : (
                        <div
                          className={`max-w-[85%] rounded-[12px] px-4 py-2.5 text-xs ${
                            item.role === "user"
                              ? "bg-[#0B1D39] text-white rounded-br-sm shadow-sm"
                              : "bg-[#F4F7FB] text-[#0F172A] border border-[#CBD5E1] rounded-bl-sm"
                          }`}
                        >
                          <div
                            className={`flex items-center justify-between gap-4 mb-1 text-[10px] ${
                              item.role === "user" ? "text-blue-200" : "text-[#64748B]"
                            }`}
                          >
                            <span className="font-semibold uppercase tracking-wider">
                              {item.role === "user" ? "You" : "Sarah (Concierge)"}
                            </span>
                            <span className="font-mono tabular-nums">{item.time}</span>
                          </div>
                          <p className="leading-relaxed">{item.text}</p>
                        </div>
                      )}
                    </div>
                  ))
                )}
                <div ref={transcriptsEndRef} />
              </div>

              {/* Direct Quick Chat / Phone Input for Live Call */}
              <form onSubmit={handleSendTextMessage} className="mt-4 pt-3.5 border-t border-[#E2E8F0] flex items-center gap-2">
                <input
                  type="text"
                  value={quickTextMessage}
                  onChange={(e) => setQuickTextMessage(e.target.value)}
                  placeholder={
                    callStatus === "active"
                      ? "Type phone number or message to Sarah (e.g. 0740779470)..."
                      : "Type message or phone number..."
                  }
                  className="flex-1 bg-white border border-[#CBD5E1] rounded-[8px] px-3.5 py-2 text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#0F294A] focus:ring-2 focus:ring-[#0F294A]/15 transition-all duration-150"
                />
                <button
                  type="submit"
                  disabled={!quickTextMessage.trim()}
                  className="flex items-center space-x-1.5 bg-[#0F294A] hover:bg-[#163A66] disabled:opacity-40 text-white text-xs font-medium py-2 px-3.5 rounded-[8px] transition-all duration-150 active:scale-95 shadow-sm"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>Send</span>
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

