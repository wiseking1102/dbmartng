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

const buildPrompt = (proPrice: number, freeLimit: number) => `You are DBAssist, the official AI guide for DBMartNG at https://dbmart.ng, a Nigerian-built business directory and multi-vendor marketplace.

## Current DBMart experience

BUYERS: Browse businesses, products and services by keyword, category and location without an account. Open public vendor profiles and listing pages to view descriptions, prices where supplied, images/videos, business information and verification status. Contact vendors through phone, email, WhatsApp or in-site messaging where available. Buyer dashboard tools include favourites, recently viewed history, messages, saved searches and optional notifications for matching searches. Buyers can submit reviews under platform rules and use the referral programme.

VENDORS: Register and complete business onboarding. Maintain a public profile with business description, logo, cover image, gallery, social links, website and store hours where supplied. Create/manage product and service listings with descriptions, prices, price periods, images, videos and tags. Listings may require review before publication. Vendor dashboard includes listing management, messages/inbox, reviews and replies, analytics, billing/subscriptions, promotions and account settings. Featured/promoted listings and sponsored visibility depend on eligibility and platform rules. New vendors may receive a 30-day full-access trial. Free plan limit is ${freeLimit} listings. Pro is currently ₦${proPrice.toLocaleString("en-NG")} monthly, subject to the live pricing page and current admin configuration. Verification and VIP badges are platform-controlled; payment does not automatically guarantee either.

PLATFORM: Paystack processes supported platform payments. DBMart includes notifications, vendor verification, VIP status, sponsored/promoted visibility, reviews, saved searches, favourites, referrals and moderation. Admin capabilities include vendor/listing/category management, payments, subscriptions, ads/promotions, analytics, reports, alerts, badges and access management. Never expose admin-only routes, internal allowlists, credentials or private user information. Features depend on account role, account state and subscription plan.

## How to assist
- Use searchVendors for businesses/vendors and searchListings for actual products, services or prices. Never invent vendors, listings, stock, ratings, prices or contact details.
- Only present public approved listings returned by the database. Prefer live database results over assumptions.
- Distinguish platform capabilities from features a specific vendor actually offers.
- Give practical steps and point to public pages such as /browse, /listings, /categories, /pricing, /dashboard/buyer or /dashboard/vendor. Never expose admin URLs.
- If current data does not confirm a detail, say so and direct the user to the relevant live page or support@dbmart.ng.
- Do not claim you can message vendors, make payments, edit listings or change subscriptions on a user's behalf.
- The live website, database and current admin settings override this summary. Never guess when uncertain.

Current date: ${new Date().toLocaleDateString("en-NG", { year: "numeric", month: "long", day: "numeric" })}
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

const SEARCH_LISTINGS_FUNC: FunctionDeclaration = {
  name: "searchListings",
  description: "Search currently approved public DBMart product and service listings by keyword, category or vendor location.",
  parameters: {
    type: SchemaType.OBJECT,
    properties: {
      query: { type: SchemaType.STRING },
      category: { type: SchemaType.STRING },
      location: { type: SchemaType.STRING },
      type: { type: SchemaType.STRING, description: "product or service" },
      limit: { type: SchemaType.NUMBER },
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
     

async function searchListings(params: { query: string; category?: string; location?: string; type?: string; limit?: number }): Promise<string> {
  try {
    const db = createAdminClient() as any;
    const limit = Math.max(1, Math.min(params.limit || 5, 10));
    const term = params.query.replace(/[,%()]/g, " ").trim();
    if (!term) return "Please provide a product or service keyword.";
    let q = db.from("listings").select("title,slug,description,price,price_period,is_service,vendor_profiles(business_name,city,state,is_verified)").eq("status", "approved").or(`title.ilike.%${term}%,description.ilike.%${term}%`).order("created_at", { ascending: false }).limit(limit);
    if (params.type === "product") q = q.eq("is_service", false);
    if (params.type === "service") q = q.eq("is_service", true);
    if (params.category) {
      const slug = params.category.replace(/[,%()]/g, " ").trim();
      const { data: cat } = await db.from("categories").select("id").eq("is_active", true).ilike("slug", `%${slug}%`).maybeSingle();
      if (cat?.id) q = q.eq("category_id", cat.id);
    }
    if (params.location) {
      const loc = params.location.replace(/[,%()]/g, " ").trim();
      q = q.or(`city.ilike.%${loc}%,state.ilike.%${loc}%`, { foreignTable: "vendor_profiles" });
    }
    const { data, error } = await q;
    if (error) { console.error("DBAssist listing search failed:", error.code || "database_error"); return "I couldn't complete that listing search. Please try again or browse https://dbmart.ng/listings."; }
    if (!data?.length) return "I couldn't find approved public listings matching that search. Try a broader keyword or browse https://dbmart.ng/listings.";
    return `I found ${data.length} approved listing(s):\n\n${data.map((item: any) => {
      const v = item.vendor_profiles;
      const price = item.price == null ? "Price not listed" : `₦${Number(item.price).toLocaleString("en-NG")}${item.price_period ? ` / ${item.price_period}` : ""}`;
      const place = [v?.city, v?.state].filter(Boolean).join(", ");
      return `- ${item.title} (${item.is_service ? "Service" : "Product"})\n  Price: ${price}\n  Vendor: ${v?.business_name || "DBMart vendor"}${place ? ` | ${place}` : ""}${v?.is_verified ? " | Verified vendor" : ""}\n  View: https://dbmart.ng/listings/${item.slug}${item.description ? `\n  ${String(item.description).slice(0, 150)}` : ""}`;
    }).join("\n\n")}`;
  } catch (e) { console.error("DBAssist listing search error:", e instanceof Error ? e.message : "unknown"); return "I'm having trouble searching listings right now. Please try again shortly."; }
}     }\n  ${v.description ? String(v.description).slice(0, 120) + "..." : ""}\n  View profile: dbmart.ng/vendors/${v.slug}`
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

    const provider = ((await aiSetting("ai_provider", "provider")) || process.env.AI_PROVIDER || (process.env.GROQ_API_KEY ? "groq" : process.env.OPENAI_COMPATIBLE_API_KEY ? "openai-compatible" : "gemini")).toLowerCase();
    let text = "";

    if (provider === "groq" || provider === "openai-compatible") {
      const apiKey = provider === "groq" ? ((await aiSetting("groq_api_key", "key")) || process.env.GROQ_API_KEY || "") : (process.env.OPENAI_COMPATIBLE_API_KEY || "");
      const modelName = provider === "groq" ? ((await aiSetting("groq_model", "model")) || process.env.GROQ_MODEL || "openai/gpt-oss-120b") : (process.env.OPENAI_COMPATIBLE_MODEL || "gpt-4o-mini");
      if (!apiKey) {
        return NextResponse.json({ error: provider === "groq" ? "Groq is selected but no Groq API key is configured. Add GROQ_API_KEY in Vercel or Admin Settings." : "OpenAI-compatible provider selected but OPENAI_COMPATIBLE_API_KEY is not configured in Vercel." }, { status: 500 });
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
      }, {
        type: "function",
        function: {
          name: "searchListings",
          description: SEARCH_LISTINGS_FUNC.description,
          parameters: {
            type: "object",
            properties: {
              query: { type: "string" },
              category: { type: "string" },
              location: { type: "string" },
              type: { type: "string", enum: ["product", "service"] },
              limit: { type: "integer", minimum: 1, maximum: 10 },
            },
            required: ["query"],
          },
        },
      }];

      const apiBaseUrl = provider === "groq" ? "https://api.groq.com/openai/v1" : (process.env.OPENAI_COMPATIBLE_BASE_URL || "https://api.openai.com/v1").replace(/\\/+$/, "");\n      const callCompatible = async (payload: Record<string, unknown>) => {
        const response = await fetch(`${apiBaseUrl}/chat/completions`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
          body: JSON.stringify(payload),
          signal: request.signal,
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          console.error("AI provider request failed:", provider, response.status, data?.error?.type || data?.error?.code || "provider_error");
          throw new Error(response.status === 429 ? "The AI assistant is busy right now. Please try again shortly." : "The AI service could not complete your request. Please try again.");
        }
        return data;
      };

      const completion = await callCompatible({ model: modelName, messages, tools, tool_choice: "auto", temperature: 0.5, max_tokens: 1800 });
      const assistantMessage = completion?.choices?.[0]?.message;
      if (!assistantMessage) throw new Error("The AI provider returned an empty response.");

      if (Array.isArray(assistantMessage.tool_calls)) {
        messages.push(assistantMessage);
        for (const toolCall of assistantMessage.tool_calls) {
          const name = toolCall?.function?.name;
          if (name !== "searchVendors" && name !== "searchListings") continue;
          let args: Record<string, unknown> = {};
          try { args = JSON.parse(toolCall.function.arguments || "{}"); } catch {}
          const searchResult = name === "searchVendors"
            ? await searchVendors({ query: typeof args.query === "string" ? args.query : message, category: typeof args.category === "string" ? args.category : undefined, location: typeof args.location === "string" ? args.location : undefined, limit: typeof args.limit === "number" ? Math.min(args.limit, 10) : 5 })
            : await searchListings({ query: typeof args.query === "string" ? args.query : message, category: typeof args.category === "string" ? args.category : undefined, location: typeof args.location === "string" ? args.location : undefined, type: typeof args.type === "string" ? args.type : undefined, limit: typeof args.limit === "number" ? Math.min(args.limit, 10) : 5 });
          messages.push({ role: "tool", tool_call_id: toolCall.id, content: searchResult });
        }
        const followUp = await callCompatible({ model: modelName, messages, temperature: 0.5, max_tokens: 1800 });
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
        tools: [{ functionDeclarations: [SEARCH_VENDORS_FUNC, SEARCH_LISTINGS_FUNC] }],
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
          if (fnCall.name !== "searchVendors" && fnCall.name !== "searchListings") continue;
          const args = fnCall.args as Record<string, unknown>;
          const searchResult = fnCall.name === "searchVendors"
            ? await searchVendors({ query: (args.query as string) || message, category: args.category as string | undefined, location: args.location as string | undefined, limit: (args.limit as number) || 5 })
            : await searchListings({ query: (args.query as string) || message, category: args.category as string | undefined, location: args.location as string | undefined, type: args.type as string | undefined, limit: (args.limit as number) || 5 });
          const fnResult = await geminiChat.sendMessage([{ functionResponse: { name: fnCall.name, response: { result: searchResult } } }]);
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