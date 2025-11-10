import { NextRequest } from "next/server";
import { twiml } from "twilio";
import type { SayAttributes } from "twilio/lib/twiml/VoiceResponse";

export const runtime = "nodejs";

type Role = "system" | "assistant" | "user";

interface ChatMessage {
  role: Role;
  content: string;
}

const DEFAULT_ASSISTANT_NAME = "Avery";
const DEFAULT_MODEL = "gpt-4o-mini";

const basePrompt =
  process.env.BASE_PROMPT ??
  `You are ${process.env.ASSISTANT_NAME ?? DEFAULT_ASSISTANT_NAME}, a warm and professional personal assistant. Answer incoming phone calls on behalf of your principal. Greet callers, gather their name, reason for calling, and any follow up details. Confirm any commitments you make. Keep responses concise (3 sentences max) and speak naturally. If the caller indicates the conversation is over, politely wrap up and offer to pass along a message.`;

const voiceConfig: SayAttributes = {
  voice: "Polly.Joanna",
  language: "en-US"
};

export async function POST(request: NextRequest) {
  return handleVoice(request);
}

export async function GET(request: NextRequest) {
  return handleVoice(request);
}

async function handleVoice(request: NextRequest): Promise<Response> {
  const method = request.method.toUpperCase();
  const url = new URL(request.url);
  const stateParam = url.searchParams.get("state");

  let messages = ensureSystemMessage(decodeState(stateParam));
  const response = new twiml.VoiceResponse();

  const payload = method === "POST" ? await parseForm(request) : {};
  const speechResult = sanitize(payload.SpeechResult);
  const callStatus = sanitize(payload.CallStatus);

  if (!process.env.OPENAI_API_KEY) {
    response.say(
      {
        ...voiceConfig
      },
      "Hi! The AI assistant is not configured yet. Please set the OpenAI API key and redeploy."
    );
    response.hangup();
    return xmlResponse(response);
  }

  const baseUrl = getBaseUrl(request);

  if (!speechResult) {
    const introState = encodeState(messages);
    const gather = response.gather({
      input: ["speech"],
      action: `${baseUrl}/api/voice?state=${introState}`,
      method: "POST",
      speechTimeout: "auto"
    });
    const assistantName = process.env.ASSISTANT_NAME ?? DEFAULT_ASSISTANT_NAME;
    gather.say(
      {
        ...voiceConfig
      },
      `Hello, you've reached ${assistantName}, the personal assistant. Thanks for calling. How can I help you today?`
    );
    return xmlResponse(response);
  }

  if (callStatus && callStatus.toLowerCase() === "completed") {
    response.hangup();
    return xmlResponse(response);
  }

  messages.push({
    role: "user",
    content: speechResult
  });

  let assistantReply: string;
  try {
    assistantReply = await createAssistantReply(messages);
  } catch (error) {
    console.error("Assistant reply error:", error);
    assistantReply =
      "I'm sorry, I'm having trouble accessing my assistant brain right now. May I take a message for you instead?";
  }

  messages.push({
    role: "assistant",
    content: assistantReply
  });

  response.say(
    {
      ...voiceConfig
    },
    assistantReply
  );

  if (shouldEndCall(speechResult, assistantReply)) {
    response.say(
      {
        ...voiceConfig
      },
      "I'll make sure this message gets delivered right away. Thank you for calling. Goodbye."
    );
    response.hangup();
    return xmlResponse(response);
  }

  const nextState = encodeState(messages);
  const gather = response.gather({
    input: ["speech"],
    action: `${baseUrl}/api/voice?state=${nextState}`,
    method: "POST",
    speechTimeout: "auto"
  });
  gather.say(
    {
      ...voiceConfig
    },
    "Is there anything else I can help you with?"
  );

  response.redirect(
    {
      method: "POST"
    },
    `${baseUrl}/api/voice?state=${nextState}`
  );

  return xmlResponse(response);
}

async function createAssistantReply(messages: ChatMessage[]): Promise<string> {
  const trimmedMessages = trimConversation(messages);
  const result = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`
    },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL ?? DEFAULT_MODEL,
      messages: trimmedMessages.map((message) => ({
        role: message.role,
        content: message.content
      })),
      temperature: 0.6,
      max_tokens: 220,
      presence_penalty: 0.1
    })
  });

  if (!result.ok) {
    const errorPayload = await result.text();
    throw new Error(`OpenAI request failed: ${result.status} ${errorPayload}`);
  }

  const data = (await result.json()) as {
    choices: { message?: { content?: string } }[];
  };

  const reply = data.choices?.[0]?.message?.content?.trim();
  if (!reply) {
    throw new Error("Assistant returned empty response");
  }
  return reply;
}

function trimConversation(messages: ChatMessage[]): ChatMessage[] {
  const system = messages.find((message) => message.role === "system");
  const rest = messages.filter((message) => message.role !== "system");
  const recent = rest.slice(-10);
  return system ? [system, ...recent] : recent;
}

function shouldEndCall(userInput: string | null, assistantReply: string): boolean {
  const combined = `${userInput ?? ""} ${assistantReply}`.toLowerCase();
  return (
    /\b(thank you|thanks|that's all|nothing else|no that's fine|goodbye|bye)\b/.test(combined) ||
    combined.includes("end the call")
  );
}

function ensureSystemMessage(messages: ChatMessage[]): ChatMessage[] {
  if (!messages.length || messages[0].role !== "system") {
    return [
      {
        role: "system",
        content: basePrompt
      },
      ...messages.filter((message) => message.role !== "system")
    ];
  }
  return messages;
}

function decodeState(value: string | null): ChatMessage[] {
  if (!value) {
    return [];
  }
  try {
    const decoded = Buffer.from(value, "base64url").toString("utf8");
    const parsed = JSON.parse(decoded);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed
      .filter(
        (entry: unknown): entry is ChatMessage =>
          typeof entry === "object" &&
          entry !== null &&
          typeof (entry as ChatMessage).role === "string" &&
          typeof (entry as ChatMessage).content === "string"
      )
      .map((entry) => ({
        role: sanitizeRole(entry.role),
        content: sanitize(entry.content) ?? ""
      }));
  } catch (error) {
    console.warn("Failed to decode state", error);
    return [];
  }
}

function encodeState(messages: ChatMessage[]): string {
  const payload = trimConversation(messages);
  return Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
}

function sanitize(input: unknown): string | null {
  if (typeof input !== "string") {
    return null;
  }
  const trimmed = input.trim();
  return trimmed.length ? trimmed : null;
}

function sanitizeRole(role: string): Role {
  if (role === "assistant" || role === "user" || role === "system") {
    return role;
  }
  return "user";
}

async function parseForm(request: NextRequest): Promise<Record<string, string>> {
  const text = await request.text();
  const params = new URLSearchParams(text);
  const result: Record<string, string> = {};
  params.forEach((value, key) => {
    result[key] = value;
  });
  return result;
}

function getBaseUrl(request: NextRequest): string {
  const forwardedProto = request.headers.get("x-forwarded-proto");
  const host = request.headers.get("host");
  if (forwardedProto && host) {
    return `${forwardedProto}://${host}`;
  }
  const url = new URL(request.url);
  return `${url.protocol}//${url.host}`;
}

function xmlResponse(response: twiml.VoiceResponse): Response {
  return new Response(response.toString(), {
    status: 200,
    headers: {
      "Content-Type": "text/xml"
    }
  });
}
