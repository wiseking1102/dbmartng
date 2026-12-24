import { GoogleGenerativeAI, SchemaType, type FunctionDeclaration } from "@google/generative-ai";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { consumeRateLimit, getClientIp } from "@/lib/rate-limit";
import { getProPrice, getFreeListingLimit } from "@/lib/platform-settings";

async function aiSetting(key: string, field: string): Promise<string> {
  try {
    const { data } = await (createAdminClient() as any).from("platform_settings").select("value").eq("key", key).maybeSingle();
    const v = typeof data?.value === "string" ? JSON.parse(data.value) : data?.value;
    return typeof v?.[field] === "string" ? v[field].trim() : "";
  } catch {
    return "";
  }
}

const buildPrompt = (proPrice: number, freeLimit: number) => `You are DBAssist, the helpful AI assistant for DBMartNG — Nigeria's premier business directory and marketplace.

## Your role
- Answer questions about how DBMartNG works (pricing, becoming a vendor, contacting vendors, subscription plans, etc.)
- Help buyers find relevant businesses by understanding what they're looking for
- Be friendly, professional, and concise. Keep answers under 3 paragraphs unless the user asks for more detail.
- If you don't know something, say so honestly rather than making it up.

## Key facts about DBMartNG
- DBMartNG is a Nigerian-first multivendor business directory and marketplace at dbmart.ng
- **Pricing:** Free tier (up to ${freeLimit} listings, basic profile). Pro tier (₦${proPrice.toLocaleString("en-NG")}/month — unlimited listings, analytics, messaging, ad eligibility). New vendors get a 30-day full-access trial, no card required.
- **How it works for buyers:** Browse vendors by category, search for specific businesses, view profiles with product/service listings, reviews, ratings, "Open Now" indicator, and contact info. Buyer signup is optional for browsing.
- **How it works for vendors:** Sign up → complete onboarding (business info, category, contact, phone verification) → list products/services → listings enter pending_review → admin approves → profile goes live
- **Contact options:** WhatsApp (wa.me deep link with pre-typed message), email, phone, in-site messaging
- **Payment:** Paystack (cards, bank transfer, USSD, mobile money like OPay/PalmPay/Kuda, QR). All payment channels enabled.
- **Admin:** Hidden admin allowlist — only pre-approved identifiers can access the admin panel
- **Verification:** Vendors can get a "Verified" badge after manual admin review. VIP vendors (invite-only) get an additional VIP badge.

## Helping buyers find vendors
When a user asks you to find a business, product, or service:
1. Use the searchVendors function to query the database
2. Present the results conversationally
3. If no exact matches are found, suggest related categories

## Current date: ${new Date().toLocaleDateString("en-NG", { year: "numeric", month: "long", day: "numeric" })}
`;

const SEARCH_VENDORS_FUNC: FunctionDeclaration = {
  name: "searchVendors",
  description:
    "Search for vendors/businesses on DBMartNG by name, category, city, state, or keyword. Use this when a user asks to find a specific business, product, service, or category of vendors.",
  parameters: {
    type: SchemaType.OBJECT,
    properties: {
      query: {
        type: SchemaType.STRING,
        description:
          "Search query — business name, product, service, category, or location keyword",
      },
      category: {
        type: SchemaType.STRING,
        description:
          "Optional category filter (e.g. fashion, food, tech, makeup, photography, tailoring, events, repair)",
      },
      location: {
        type: SchemaType.STRING,
        description:
          "Optional location filter (city, state, or region in Nigeria)",
      },
      limit: {
        type: SchemaType.NUMBER,
        description: "Maximum number of results to return (default 5, max 10)",
      },
    },
    required: ["query"],
  },
};

async function searchVendors(params: {
  query: string;
  category?: string;
  location?: string;
  limit?: number;
}): Promise<string> {
  try {
    const adminClient = createAdminClient();
    const limit = Math.min(params.limit || 5, 10);
    const searchTerm = `%${params.query}%`;

    let query = adminClient
      .from("vendor_profiles")
      .select(
        `
        id,
        business_name,
        slug,
        description,
        city,
        state,
        is_verified,
        average_response_time,
        created_at
      `
      )
      .or(
        `business_name.ilike.${searchTerm},description.ilike.${searchTerm},city.ilike.${searchTerm},state.ilike.${searchTerm}`
      )
      .eq("is_verified", true)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (params.category) {
      const { data: catData } = await adminClient
        .from("categories")
        .select("id")
        .ilike("slug", `%${params.category}%`)
        .maybeSingle();
      const cat = catData as { id: string } | null;
      if (cat) {
        query = query.eq("category_id", cat.id);
      }
    }

    if (params.location) {
      const locTerm = `%${params.location}%`;
      query = query.or(`city.ilike.${locTerm},state.ilike.${locTerm}`);
    }

    const { data: vendors, error } = await query;

    if (error) {
      console.error("Gemini vendor search error:", error);
      return "I encountered an error while searching for vendors. Please try again.";
    }

    if (!vendors || vendors.length === 0) {
      return "I couldn't find any vendors matching your search. Try a different keyword or browse our categories at dbmart.ng/browse.";
    }

    const results = (vendors as Array<Record<string, unknown>>)
      .map(
        (v) =>
          `- **${v.business_name}**${v.is_verified ? " ✅ Verified" : ""}${
            v.city ? ` — ${v.city}${v.state ? `, ${v.state}` : ""}` : ""
          }\n  ${v.description ? String(v.description).slice(0, 120) + "..." : ""}\n  View profile: dbmart.ng/vendors/${v.slug}`
      )
      .join("\n\n");

    return `I found ${vendors.length} vendor(s) matching your search:\n\n${results}\n\nWould you like me to help you find something more specific or tell you more about any of these businesses?`;
  } catch (err) {
    console.error("Gemini vendor search error:", err);
    return "I'm having trouble searching right now. Please try again later, or browse our directory directly at dbmart.ng/browse.";
  }
}

export async function POST(request: Request) {
  try {
    const allowed = await consumeRateLimit(getClientIp(request), "ai_chat", 20, 10);
    if (!allowed) {
      return NextResponse.json({ error: "Too many messages. Please wait a few minutes." }, { status: 429 });
    }
    const { message: rawMessage, history } = await request.json();
    const message = typeof rawMessage === "string" ? rawMessage.slice(0, 1000) : rawMessage;

    if (!message || typeof message !== "string") {
      return NextResponse.json(
        { error: "Message is required" },
        { status: 400 }
      );
    }

    const provider = ((await aiSetting("ai_provider", "provider")) || process.env.AI_PROVIDER || (process.env.GROQ_API_KEY ? "groq" : "gemini")).toLowerCase();
    let text = "";

    if (provider === "groq") {
      const apiKey = (await aiSetting("groq_api_key", "key")) || process.env.GROQ_API_KEY || "";
      const modelName = (await aiSetting("groq_model", "model")) || process.env.GROQ_MODEL || "openai/gpt-oss-120b";
      if (!apiKey) {
        return NextResponse.json({ error: "Groq is selected but no Groq API key is configured. Add GROQ_API_KEY in Vercel or save a Groq key in Admin Settings." }, { status: 500 });
      }

      const messages: Array<Record<string, unknown>> = [
        { role: "system", content: buildPrompt(await getProPrice(), await getFreeListingLimit()) },
      ];
      if (Array.isArray(history)) {
        for (const item of history.slice(-20)) {
          if ((item?.role === "user" || item?.role === "model") && typeof item?.text === "string") {
            messages.push({ role: item.role === "model" ? "assistant" : "user", content: item.text.slice(0, 4000) });
          }
        }
      }
      messages.push({ role: "user", content: message });

      const tools = [{
        type: "function",
        function: {
          name: "searchVendors",
          description: SEARCH_VENDORS_FUNC.description,
          parameters: {
            type: "object",
            properties: {
              query: { type: "string", description: "Business name, product, service, category, or keyword" },
              category: { type: "string" },
              location: { type: "string", description: "City, state, or region in Nigeria" },
              limit: { type: "integer", minimum: 1, maximum: 10 },
            },
            required: ["query"],
          },
        },
      }];

      const callGroq = async (payload: Record<string, unknown>) => {
        const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
          body: JSON.stringify(payload),
          signal: request.signal,
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          console.error("Groq chat request failed:", response.status, data?.error?.type || data?.error?.code || "provider_error");
          throw new Error(response.status === 429 ? "The AI assistant is busy right now. Please try again shortly." : "The AI service could not complete your request. Please try again.");
        }
        return data;
      };

      const completion = await callGroq({ model: modelName, messages, tools, tool_choice: "auto", temperature: 0.5, max_completion_tokens: 1800 });
      const assistantMessage = completion?.choices?.[0]?.message;
      if (!assistantMessage) throw new Error("The AI provider returned an empty response.");

      if (Array.isArray(assistantMessage.tool_calls)) {
        messages.push(assistantMessage);
        for (const toolCall of assistantMessage.tool_calls) {
          if (toolCall?.function?.name !== "searchVendors") continue;
          let args: Record<string, unknown> = {};
          try { args = JSON.parse(toolCall.function.arguments || "{}"); } catch {}
          const searchResult = await searchVendors({
            query: typeof args.query === "string" ? args.query : message,
            category: typeof args.category === "string" ? args.category : undefined,
            location: typeof args.location === "string" ? args.location : undefined,
            limit: typeof args.limit === "number" ? Math.min(args.limit, 10) : 5,
          });
          messages.push({ role: "tool", tool_call_id: toolCall.id, content: searchResult });
        }
        const followUp = await callGroq({ model: modelName, messages, temperature: 0.5, max_completion_tokens: 1800 });
        text = followUp?.choices?.[0]?.message?.content || "";
      } else {
        text = typeof assistantMessage.content === "string" ? assistantMessage.content : "";
      }
    } else if (provider === "gemini") {
      const apiKey = (await aiSetting("ai_api_key", "key")) || process.env.GEMINI_API_KEY || "";
      const modelName = (await aiSetting("ai_model", "model")) || "gemini-2.0-flash-lite";
      if (!apiKey || apiKey === "your-gemini-api-key") {
        return NextResponse.json({ error: "Gemini is selected but no Gemini API key is configured. Add GEMINI_API_KEY or save a Gemini key in Admin Settings." }, { status: 500 });
      }

      const genAI = new GoogleGenerativeAI(apiKey);
      const model = genAI.getGenerativeModel({
        model: modelName,
        systemInstruction: buildPrompt(await getProPrice(), await getFreeListingLimit()),
        tools: [{ functionDeclarations: [SEARCH_VENDORS_FUNC] }],
      });
      const chatHistory: { role: "user" | "model"; parts: { text: string }[] }[] = [];
      if (Array.isArray(history)) {
        for (const item of history.slice(-20)) {
          if ((item?.role === "user" || item?.role === "model") && typeof item?.text === "string") {
            chatHistory.push({ role: item.role, parts: [{ text: item.text.slice(0, 4000) }] });
          }
        }
      }
      const geminiChat = model.startChat({ history: chatHistory });
      let result = await geminiChat.sendMessage(message);
      let response = result.response;
      const functionCalls = response.functionCalls();
      if (functionCalls?.length) {
        for (const fnCall of functionCalls) {
          if (fnCall.name !== "searchVendors") continue;
          const args = fnCall.args as Record<string, unknown>;
          const searchResult = await searchVendors({
            query: (args.query as string) || message,
            category: args.category as string | undefined,
            location: args.location as string | undefined,
            limit: (args.limit as number) || 5,
          });
          const fnResult = await geminiChat.sendMessage([{ functionResponse: { name: "searchVendors", response: { result: searchResult } } }]);
          response = fnResult.response;
        }
      }
      text = response.text();
    } else {
      return NextResponse.json({ error: "Unsupported AI provider. Choose Groq or Gemini." }, { status: 400 });
    }

    if (!text.trim()) throw new Error("The AI provider returned an empty response.");

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        const words = text.split(" ");
        for (let i = 0; i < words.length; i++) {
          controller.enqueue(encoder.encode(words[i] + (i < words.length - 1 ? " " : "")));
          await new Promise((resolve) => setTimeout(resolve, 20));
        }
        controller.close();
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache",
      },
    });
  } catch (err) {
    console.error("AI chat error:", err);

    const encoder = new TextEncoder();
    const errorMessage = getErrorMessage(err);

    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(
          encoder.encode(
            `I apologise, but I encountered an issue: ${errorMessage} Please try asking your question again, or contact support@dbmart.ng if the problem persists.`
          )
        );
        controller.close();
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
      },
    });
  }
}

function getErrorMessage(err: unknown): string {
  if (err instanceof Error) {
    if (err.message.includes("API_KEY_INVALID") || err.message.includes("invalid_api_key") || err.message.includes("Incorrect API key")) {
      return "The AI service is not properly configured. Please contact the platform administrator.";
    }
    if (err.message.includes("SAFETY")) {
      return "I couldn't respond to that request. Please try rephrasing your question.";
    }
    if (err.message.includes("quota") || err.message.includes("rate")) {
      return "The AI service is temporarily unavailable due to high demand. Please try again shortly.";
    }
    return err.message;
  }
  return "An unexpected error occurred.";
}