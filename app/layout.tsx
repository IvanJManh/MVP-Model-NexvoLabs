import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Founder 2 | Field Sales Demo Portal & Vapi Voice AI",
  description: "Live Voice AI Demonstration platform for luxury hospitality and hotel sales.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="bg-[#F4F7FB] text-[#0F172A] font-sans antialiased selection:bg-[#0F294A] selection:text-white">
        {children}
      </body>
    </html>
  );
}

