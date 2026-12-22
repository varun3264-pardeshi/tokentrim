import type { Metadata } from "next";
import "./globals.css";

function resolveMetadataBase(): URL {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured && /^https?:\/\//i.test(configured)) {
    try {
      return new URL(configured);
    } catch {
      // fall through
    }
  }
  const vercelUrl =
    process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim() ||
    process.env.VERCEL_URL?.trim();
  if (vercelUrl) {
    try {
      return new URL(
        `https://${vercelUrl.replace(/^https?:\/\//i, "").replace(/\/+$/, "")}`,
      );
    } catch {
      // fall through
    }
  }
  return new URL("http://localhost:3000");
}

export const metadata: Metadata = {
  metadataBase: resolveMetadataBase(),
  title: "TokenTrim by Meterline — LLM Cost Optimizer",
  description:
    "Analyze LLM API spend across providers and uncover concrete savings from model tiering, prompt caching, batching, and cascading.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-950 text-slate-100 antialiased">
        {children}
      </body>
    </html>
  );
}
