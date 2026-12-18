import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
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
