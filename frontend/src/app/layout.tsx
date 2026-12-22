import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { SiteMotion } from "@/components/motion/site-motion";
import { publicPageMetadata } from "@/utils/site-metadata";
import "./globals.css";
import "./aftr.css";
import "./aftr-motion.css";
import "./aftr-auth.css";
import "./aftr-admin.css";
import "./aftr-marketing.css";
import "./aftr-scroll.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const title = "AFTR.HYD | Life happens. Be there.";
const description = "Discover curated events, independent cafés and creative culture across Hyderabad.";
export const metadata: Metadata = {
  ...publicPageMetadata(title, description),
  metadataBase: new URL(process.env.AFTR_PUBLIC_ORIGIN || "https://aftr.wtf"),
  title: { default: title, template: "%s | AFTR.HYD" },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} antialiased`}
    >
      <body>
        {children}
        <SiteMotion />
      </body>
    </html>
  );
}
