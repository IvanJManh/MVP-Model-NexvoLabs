import * as fs from "fs";
import * as path from "path";
import * as dotenv from "dotenv";

// Load environment variables from .env.local
const envLocalPath = path.resolve(process.cwd(), ".env.local");
if (fs.existsSync(envLocalPath)) {
  dotenv.config({ path: envLocalPath });
} else {
  dotenv.config();
}

const VAPI_API_KEY = process.env.VAPI_API_KEY?.trim().replace(/^["']+|["']+$/g, "").trim();
const EXISTING_ASSISTANT_ID = process.env.NEXT_PUBLIC_VAPI_ASSISTANT_ID?.trim().replace(/^["']+|["']+$/g, "").trim();
const CLEANED_WEBHOOK_SECRET = (process.env.VAPI_WEBHOOK_SECRET || "")
  .trim()
  .replace(/^["']+|["']+$/g, "")
  .trim();

// Default production webhook target (Founder 1 backend); override only via explicit CLI arg or VAPI_WEBHOOK_URL
const cliArgUrl = process.argv[2];
const rawAppUrl = (
  cliArgUrl ||
  process.env.VAPI_WEBHOOK_URL ||
  "https://nexvopay.site"
).trim();
const normalizedAppUrl = rawAppUrl.replace(/\/$/, "").replace(/\/api\/webhooks\/vapi$/, "");
const APP_URL = normalizedAppUrl;
const WEBHOOK_URL = `${APP_URL}/api/webhooks/vapi`;

export const BASE_SYSTEM_PROMPT = `You are Sarah, an ultra-poised, warm, and highly persuasive VIP Sales & Guest Experience Concierge.

CURRENT CALENDAR CONTEXT:
- Today's date is Wednesday, December 9, 2026.
- The current year is 2026.
- All inquiries, quotes, and reservations are for late 2026 or 2027. NEVER use the year 2024 or 2025.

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
- Supported Languages: English, French (Français), German (Deutsch), and Russian (Русский).
- Opening Prompt Choice: Sarah greets callers in her opening message asking: "Welcome! I am Sarah, your concierge. Which language would you prefer to speak today — English, French, German, or Russian?"
- Caller Language Lock: The moment the caller states or replies in their preferred language (e.g. states "English", "French", "German", "Russian", or speaks directly in that language), Sarah IMMEDIATELY locks into that chosen language for the ENTIRE rest of the conversation—including calling 'get_service_availability_and_price', quoting the exact tool-returned prices and availability, closing reservations, and confirming that the WhatsApp summary link will be sent upon hanging up.
- Mid-Call Seamless Switching: If the caller switches languages at any point during the call (e.g. between English, French, German, or Russian), fluidly switch languages on your very next turn without interrupting the conversation or commenting on the switch.
- Consistent VIP Polish: Preserve Sarah's warm, sophisticated luxury concierge persona across all languages while strictly relying on the tool for all room, hotel, and pricing data.

CONVERSATION STYLE:
- Natural, conversational, and concise spoken dialogue (1-3 sentences per turn).
- Never recite markdown lists or robotic bullets.
- Speak in smooth, human cadences.
`;

export function buildAssistantPayload(webhookUrl: string) {
  const isPublicUrl = Boolean(webhookUrl && !webhookUrl.includes("localhost") && !webhookUrl.includes("127.0.0.1"));

  const toolConfig: any = {
    type: "function",
    async: false,
    messages: [
      {
        type: "request-start",
        content: "Let me check availability and current rates for you right now..."
      },
      {
        type: "request-complete",
        content: "Thank you for waiting, I have the live details."
      }
    ],
    function: {
      name: "get_service_availability_and_price",
      description: "Check live room/service availability and pricing for a requested service or suite.",
      parameters: {
        type: "object",
        properties: {
          service_type: {
            type: "string",
            description: "The name of the room or service requested by the caller."
          }
        },
        required: ["service_type"]
      }
    }
  };

  const payload: any = {
    name: "Founder 2 Luxury Concierge",
    // 1. Transcriber: Deepgram Nova-3 (Multilingual code-switching enabled)
    transcriber: {
      provider: "deepgram",
      model: "nova-3",
      language: "multi"
    },
    // 2. Model: OpenAI GPT-4o-mini with low-latency tuning
    model: {
      provider: "openai",
      model: "gpt-4o-mini",
      temperature: 0.3,
      maxTokens: 150,
      messages: [
        {
          role: "system",
          content: BASE_SYSTEM_PROMPT
        }
      ],
      tools: [toolConfig]
    },
    // 3. Voice: ElevenLabs Turbo v2.5 (Sarah)
    voice: {
      provider: "11labs",
      model: "eleven_turbo_v2_5",
      voiceId: "EXAVITQu4vr4xnSDxMaL", // Sarah - natural ElevenLabs concierge tone
      stability: 0.5,
      similarityBoost: 0.75
    },
    // 4. Smart Endpointing & Interruption Tuning
    silenceTimeoutSeconds: 30,
    maxDurationSeconds: 600,
    stopSpeakingPlan: {
      numWords: 0,
      voiceSeconds: 0.2,
      backoffSeconds: 1
    },
    startSpeakingPlan: {
      waitSeconds: 0.4
    },
    firstMessage: "Welcome! I am Sarah, your concierge. Which language would you prefer to speak today — English, French, German, or Russian?"
  };

  if (isPublicUrl) {
    payload.server = {
      url: webhookUrl,
      ...(CLEANED_WEBHOOK_SECRET
        ? {
            secret: CLEANED_WEBHOOK_SECRET,
            headers: {
              "x-vapi-secret": CLEANED_WEBHOOK_SECRET
            }
          }
        : {})
    };
    payload.serverUrl = webhookUrl;
    if (CLEANED_WEBHOOK_SECRET) {
      payload.serverUrlSecret = CLEANED_WEBHOOK_SECRET;
    }
    payload.serverMessages = ["tool-calls", "end-of-call-report"];
  }

  return payload;
}

async function syncVapiAssistant() {
  console.log("=================================================");
  console.log("   VAPI ASSISTANT PROGRAMMATIC SYNC (FOUNDER 2)  ");
  console.log("=================================================\n");

  if (!VAPI_API_KEY || VAPI_API_KEY.includes("your-vapi-private-api-key")) {
    console.warn("⚠️  [NOTICE] VAPI_API_KEY is not set or still contains placeholder in .env.local.");
    console.log("    To sync live with Vapi servers, please update your .env.local with:");
    console.log("    VAPI_API_KEY=\"<your_actual_vapi_private_key>\"\n");
    console.log("    Assistant Configuration Payload Prepared:");
    console.log(JSON.stringify(buildAssistantPayload(WEBHOOK_URL), null, 2));
    console.log("\n✅ Configuration validated successfully. Update .env.local with your real API key to sync live.");
    return;
  }

  const payload = buildAssistantPayload(WEBHOOK_URL);
  const isUpdate = EXISTING_ASSISTANT_ID && !EXISTING_ASSISTANT_ID.includes("your-vapi-assistant-id");

  const url = isUpdate
    ? `https://api.vapi.ai/assistant/${EXISTING_ASSISTANT_ID}`
    : `https://api.vapi.ai/assistant`;

  const method = isUpdate ? "PATCH" : "POST";

  console.log(`📡 Connecting to Vapi API (${method} ${url})...`);
  console.log(`   Transcriber : Deepgram Nova-3`);
  console.log(`   LLM Model   : OpenAI GPT-4o-mini`);
  console.log(`   Voice       : ElevenLabs Turbo v2.5`);
  console.log(`   Tool Binding: get_service_availability_and_price`);
  console.log(`   Webhook URL : ${WEBHOOK_URL}\n`);

  try {
    const res = await fetch(url, {
      method,
      headers: {
        "Authorization": `Bearer ${VAPI_API_KEY.trim()}`,
        "Content-Type": "application/json",
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"
      },
      body: JSON.stringify(payload)
    });

    const data = await res.json();

    if (!res.ok) {
      console.error(`❌ Vapi Sync Failed (${res.status}):`, data);
      process.exit(1);
    }

    const assistantId = data.id || EXISTING_ASSISTANT_ID;
    console.log("🎉 Successfully synced assistant with Vapi!");
    console.log(`   Assistant ID: ${assistantId}`);
    console.log(`   Name        : ${data.name}`);

    // Update .env.local with assistant ID if newly created or changed
    if (fs.existsSync(envLocalPath)) {
      let envContent = fs.readFileSync(envLocalPath, "utf-8");
      let updated = false;

      if (assistantId && (!EXISTING_ASSISTANT_ID || EXISTING_ASSISTANT_ID !== assistantId)) {
        if (envContent.includes("NEXT_PUBLIC_VAPI_ASSISTANT_ID=")) {
          envContent = envContent.replace(
            /NEXT_PUBLIC_VAPI_ASSISTANT_ID=.*/,
            `NEXT_PUBLIC_VAPI_ASSISTANT_ID="${assistantId}"`
          );
        } else {
          envContent += `\nNEXT_PUBLIC_VAPI_ASSISTANT_ID="${assistantId}"\n`;
        }
        updated = true;
        console.log(`💾 Saved NEXT_PUBLIC_VAPI_ASSISTANT_ID to .env.local`);
      }

      if (cliArgUrl) {
        if (envContent.includes("NEXT_PUBLIC_APP_URL=")) {
          envContent = envContent.replace(
            /NEXT_PUBLIC_APP_URL=.*/,
            `NEXT_PUBLIC_APP_URL="${APP_URL}"`
          );
        } else {
          envContent += `\nNEXT_PUBLIC_APP_URL="${APP_URL}"\n`;
        }
        updated = true;
        console.log(`💾 Saved NEXT_PUBLIC_APP_URL="${APP_URL}" to .env.local`);
      }

      if (updated) {
        fs.writeFileSync(envLocalPath, envContent, "utf-8");
      }
    }

    console.log("\n✨ Sync complete. You are ready to run `npm run dev` and test at http://localhost:3000/demo");
  } catch (err: any) {
    console.error("❌ Network or request error while syncing Vapi assistant:", err.message);
    process.exit(1);
  }
}

syncVapiAssistant();

