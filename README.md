# Agentic Voice Assistant

AI-powered call concierge that picks up incoming calls, speaks with callers, and relays information back to you. Built with Next.js, Twilio Voice, and OpenAI chat completions so it can be deployed directly to Vercel.

## Features

- Welcomes callers as your personal assistant using natural-sounding speech.
- Collects caller name, contact info, and the reason for the call.
- Keeps short-term memory for each active call and routes follow-up prompts back into the same conversation.
- Auto-detects farewell phrases to end the call gracefully.
- Fully stateless storage using a signed query-string payload—ideal for serverless hosting.

## Prerequisites

- Node.js 18+
- Twilio account with a programmable Voice number
- OpenAI API key with access to a chat-capable model (default: `gpt-4o-mini`)
- Vercel account and CLI (for deployment)

## Environment Variables

Set these before running or deploying:

| Variable | Description |
| --- | --- |
| `OPENAI_API_KEY` | Required. Used for generating assistant replies. |
| `OPENAI_MODEL` | Optional. Defaults to `gpt-4o-mini`. |
| `ASSISTANT_NAME` | Optional. Defaults to `Avery`. |
| `BASE_PROMPT` | Optional. Custom system prompt for the assistant. |

For local development, copy `.env.example` to `.env.local` and populate the values. On Vercel, configure them in **Project Settings → Environment Variables**.

## Local Development

```bash
npm install
npm run dev
```

Expose the dev server with a tunneling tool (e.g., `ngrok http 3000`) and configure your Twilio number's Voice webhook (HTTP POST) to `https://<your-tunnel>.ngrok.app/api/voice`.

## Deployment

1. Push code to your repository.
2. Add environment variables on Vercel.
3. Deploy with the CLI:
   ```bash
   vercel deploy --prod --yes --token $VERCEL_TOKEN --name agentic-0cdafdc2
   ```
4. Update the Twilio voice webhook to `https://agentic-0cdafdc2.vercel.app/api/voice`.

## How It Works

1. Twilio sends an HTTP POST to `/api/voice` when a call is received.
2. The API route decodes prior state, calls OpenAI for assistant replies, and responds with TwiML.
3. Each response includes a `Gather` block for streaming speech input and an encoded conversation payload so context persists between turns.
4. The assistant closes the call automatically when it detects common wrap-up phrases.

## Limitations

- Conversation history is encoded into the webhook URL; extremely long calls may exceed Twilio's URL length constraints.
- This demo does not write messages to a database—add your preferred storage to persist voicemails or transcripts.

## Extending

- Swap in a different TTS voice by editing `voiceConfig` in `app/api/voice/route.ts`.
- Capture and email call summaries by integrating a mail API before returning TwiML.
- Add authentication to restrict webhook access if needed.

---

MIT License.
