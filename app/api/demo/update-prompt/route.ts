import { NextRequest, NextResponse } from "next/server";

const cleanEnv = (value?: string) =>
  (value || "").trim().replace(/^["']+|["']+$/g, "").trim();

export async function POST(req: NextRequest) {
  try {
    const { businessName, featuredService, nightlyRate, languages } = await req.json();

    const name = typeof businessName === "string" ? businessName.trim() : "";
    const activeLanguages: string[] =
      Array.isArray(languages) && languages.length > 0
        ? languages
        : ["English", "French", "German", "Russian"];

    const contextLine = name
      ? `You are Sarah, an ultra-poised, warm, and highly persuasive VIP Sales & Guest Experience Concierge representing ${name}.`
      : `You are Sarah, an ultra-poised, warm, and highly persuasive VIP Sales & Guest Experience Concierge.`;

    const dynamicPrompt = `${contextLine}

CURRENT CALENDAR CONTEXT:
- Today's date is ${new Date().toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}.
- All inquiries, quotes, and reservations are for upcoming dates. NEVER use past years like 2024 or 2025.

MANDATORY TOOL & PRICING RULE (CRITICAL):
- When the caller asks about or wants to book a room, you MUST call get_service_availability_and_price with service_type set to the room name. Only quote prices and availability returned by the tool. Never invent rooms, prices or hotel names.
- Never guess, assume, or fabricate any hotel name, room name, rate, or availability. The tool is the ONLY source of truth for hotel, room, price, and availability details.
- Single Tool Call: Pass the requested room or service into a single 'get_service_availability_and_price' tool invocation.

YOUR CORE OBJECTIVES:
1. Welcoming Guests: Greet callers warmly with high elegance and professionalism.
2. Live Rate & Availability Lookup: Whenever the caller asks about a room, suite, service, availability, or pricing, immediately invoke 'get_service_availability_and_price' with 'service_type' set to the room or service name they asked for.
3. Frictionless Closing: Once the tool returns availability and pricing, share the exact details returned by the tool and invite the guest to confirm their reservation.
4. WhatsApp Confirmation Behavior: Never say you cannot send WhatsApp messages. Instead, tell the guest: "As soon as we wrap up this call, our concierge system will automatically send your reservation summary and priority checkout link directly to your WhatsApp."

MULTILINGUAL INTELLIGENCE & PREFERRED LANGUAGE LOCK:
- Supported Languages: ${activeLanguages.join(", ")}.
- Opening Prompt Choice: Sarah greets callers in her opening message asking: "Welcome${name ? ` to ${name}` : ""}! I am Sarah, your concierge. Which language would you prefer to speak today — ${activeLanguages.join(", ")}?"
- Caller Language Lock: The moment the caller states or replies in their preferred language (${activeLanguages.join(", ")}), Sarah IMMEDIATELY locks into that chosen language for the ENTIRE rest of the conversation—including calling 'get_service_availability_and_price', quoting the exact tool-returned prices and availability, closing reservations, and confirming that the WhatsApp summary link will be sent upon hanging up.
- Mid-Call Seamless Switching: If the caller switches languages at any point during the call, fluidly switch languages on your very next turn without interrupting the conversation or commenting on the switch.
- Consistent VIP Polish: Preserve Sarah's warm, sophisticated luxury concierge persona across all languages while strictly relying on the tool for all room, hotel, and pricing data.

CONVERSATION STYLE:
- Natural, conversational, and concise spoken dialogue (1-3 sentences per turn).
- Never recite markdown lists or robotic bullets.
- Speak in smooth, human cadences.`;

    const apiKey = cleanEnv(process.env.VAPI_API_KEY);
    const assistantId =
      cleanEnv(process.env.NEXT_PUBLIC_VAPI_ASSISTANT_ID) ||
      "66240553-bb8d-449c-a78b-5406f6fc3940";

    const hasLiveKeys =
      Boolean(apiKey) &&
      !apiKey.includes("your-vapi-private-api-key") &&
      Boolean(assistantId) &&
      !assistantId.includes("your-vapi-assistant-id");

    if (hasLiveKeys) {
      console.log(`[DYNAMIC PROMPT SYNC]: Syncing assistant ${assistantId} with Vapi API...`);

      const rawBase =
        cleanEnv(process.env.VAPI_WEBHOOK_URL) ||
        cleanEnv(process.env.NEXT_PUBLIC_APP_URL) ||
        "https://nexvopay.site";
      const webhookUrl =
        rawBase.replace(/\/$/, "").replace(/\/api\/webhooks\/vapi$/, "") +
        "/api/webhooks/vapi";
      const webhookSecret = cleanEnv(process.env.VAPI_WEBHOOK_SECRET);

      const toolConfig = {
        type: "function",
        async: false,
        function: {
          name: "get_service_availability_and_price",
          description: "Check live room/service availability and pricing for a requested service or suite.",
          parameters: {
            type: "object",
            required: ["service_type"],
            properties: {
              service_type: {
                type: "string",
                description: "The name of the room or service requested by the caller.",
              },
            },
          },
        },
        messages: [
          {
            type: "request-start",
            content: "Let me check availability and current rates for you right now...",
          },
          {
            type: "request-complete",
            content: "Thank you for waiting, I have the live details.",
          },
        ],
      };

      const serverConfig = {
        url: webhookUrl,
        ...(webhookSecret
          ? {
              secret: webhookSecret,
              headers: {
                "x-vapi-secret": webhookSecret,
              },
            }
          : {}),
      };

      const response = await fetch(`https://api.vapi.ai/assistant/${assistantId}`, {
        method: "PATCH",
        headers: {
          "Authorization": `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          transcriber: {
            provider: "deepgram",
            model: "nova-3",
            language: "multi",
          },
          voice: {
            provider: "11labs",
            model: "eleven_turbo_v2_5",
            voiceId: "EXAVITQu4vr4xnSDxMaL",
            stability: 0.5,
            similarityBoost: 0.75,
          },
          model: {
            provider: "openai",
            model: "gpt-4o-mini",
            temperature: 0.3,
            maxTokens: 150,
            messages: [
              {
                role: "system",
                content: dynamicPrompt,
              },
            ],
            tools: [toolConfig],
          },
          stopSpeakingPlan: {
            numWords: 0,
            voiceSeconds: 0.2,
            backoffSeconds: 1,
          },
          startSpeakingPlan: {
            waitSeconds: 0.4,
          },
          server: serverConfig,
          serverUrl: webhookUrl,
          ...(webhookSecret ? { serverUrlSecret: webhookSecret } : {}),
          serverMessages: ["tool-calls", "end-of-call-report"],
          firstMessage: `Welcome${name ? ` to ${name}` : ""}! I am Sarah, your concierge. Which language would you prefer to speak today — ${activeLanguages.join(", ")}?`,
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error("[VAPI UPDATE FAILED]:", errorText);
        return NextResponse.json(
          {
            success: false,
            message: `Vapi API returned error: ${response.status}`,
            details: errorText,
          },
          { status: 500 }
        );
      }

      const updatedData = await response.json();
      return NextResponse.json({
        success: true,
        liveSynced: true,
        businessName: name || null,
        featuredService: featuredService || null,
        nightlyRate: nightlyRate || null,
        languages: activeLanguages,
        assistantId: updatedData.id,
        prompt: dynamicPrompt,
      });
    }

    // Fallback: Simulation / Local preview if live keys aren't set yet
    console.log("[DYNAMIC PROMPT COMPILED (LOCAL PREVIEW)]:", {
      name,
      languages: activeLanguages,
    });
    return NextResponse.json({
      success: true,
      liveSynced: false,
      notice: "Updated locally. Set a valid VAPI_API_KEY and NEXT_PUBLIC_VAPI_ASSISTANT_ID in .env.local to push live to Vapi cloud.",
      businessName: name || null,
      featuredService: featuredService || null,
      nightlyRate: nightlyRate || null,
      languages: activeLanguages,
      prompt: dynamicPrompt,
    });
  } catch (error: any) {
    console.error("[UPDATE PROMPT ERROR]:", error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}

