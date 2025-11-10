import type { ReactNode } from "react";
import "./globals.css";

export const metadata = {
  title: "Agentic Voice Assistant",
  description: "AI-powered assistant for handling incoming calls"
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
