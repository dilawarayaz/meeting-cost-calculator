import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Meeting Cost Calculator — How Much Is This Meeting Really Costing?",
  description:
    "Watch the real cost of your meeting tick up live. Add attendees with their hourly rates, start the timer, and see exactly what every minute costs — in any currency.",
  keywords: [
    "meeting cost calculator",
    "meeting timer",
    "cost of meetings",
    "meeting cost ticker",
    "how much does a meeting cost",
  ],
  openGraph: {
    title: "Meeting Cost Calculator — Watch the Money Burn, Live",
    description:
      "Add your team, start the timer, and see what your meeting really costs — per second, per minute, per person.",
    type: "website",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-slate-50 text-slate-900 antialiased">{children}</body>
    </html>
  );
}
