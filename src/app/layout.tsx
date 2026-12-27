import type { Metadata } from "next";
import {
  Geist,
  Geist_Mono,
  Newsreader,
  Noto_Sans_Devanagari,
  Noto_Serif_Devanagari,
} from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-geist-sans",
  display: "swap",
});

const newsreader = Newsreader({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-newsreader",
  display: "swap",
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-geist-mono",
  display: "swap",
});

const notoSansDevanagari = Noto_Sans_Devanagari({
  subsets: ["devanagari"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-devanagari-sans",
  display: "swap",
});

const notoSerifDevanagari = Noto_Serif_Devanagari({
  subsets: ["devanagari"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-devanagari-serif",
  display: "swap",
});

export const metadata: Metadata = {
  title: "NiyamVani — Rules, made clear.",
  description:
    "Clear, friendly food-business license guidance for Indian MSMEs in English and Hindi (Devanagari). Understand requirements, prepare documents, and review official references before applying.",
  icons: {
    icon: "/brand/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="hi"
      data-lang="hi"
      className={`${geistSans.variable} ${newsreader.variable} ${geistMono.variable} ${notoSansDevanagari.variable} ${notoSerifDevanagari.variable}`}
    >
      <body className="font-sans antialiased overflow-x-hidden bg-[#F6F3EB] text-[#29352E]">
        {children}
      </body>
    </html>
  );
}
