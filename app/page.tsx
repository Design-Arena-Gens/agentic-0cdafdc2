"use client";

import { useState } from "react";

const STEPS = [
  {
    title: "Connect Twilio Number",
    items: [
      "Buy or configure a Twilio Voice number.",
      "Set voice webhook to https://agentic-0cdafdc2.vercel.app/api/voice.",
      "Use HTTP POST, `application/x-www-form-urlencoded`."
    ]
  },
  {
    title: "Configure Environment",
    items: [
      "Set OPENAI_API_KEY with a model that supports chat completions.",
      "Optional: override ASSISTANT_NAME or BASE_PROMPT in Vercel env.",
      "Redeploy after updating environment variables."
    ]
  },
  {
    title: "Test the Assistant",
    items: [
      "Dial the Twilio number and speak naturally.",
      "Assistant remembers context during each call session.",
      "Say \"goodbye\" to have the assistant end the call."
    ]
  }
];

export default function HomePage() {
  const [expandedStep, setExpandedStep] = useState(0);
  return (
    <main>
      <h1>AI Call Concierge</h1>
      <p>
        This AI assistant answers incoming calls, gathers context, and responds conversationally.
        Configure your Twilio number to forward webhooks here and let the assistant handle callers.
      </p>
      <div className="card-grid">
        {STEPS.map((step, index) => (
          <article
            key={step.title}
            className="card"
            onMouseEnter={() => setExpandedStep(index)}
            onFocus={() => setExpandedStep(index)}
          >
            <h2>{step.title}</h2>
            <ul>
              {(expandedStep === index ? step.items : step.items.slice(0, 2)).map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </article>
        ))}
      </div>
    </main>
  );
}
