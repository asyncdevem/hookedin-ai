import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
import { FeedbackProvider } from "@/components/ui/feedback";
import { SITE_DESCRIPTION, SITE_LOGO_PATH, SITE_NAME, siteUrl } from "@/lib/site";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  // Makes every relative canonical / Open Graph URL absolute.
  metadataBase: new URL(siteUrl()),
  title: {
    default: "HookedIn - Write Better LinkedIn Posts",
    template: "%s | HookedIn",
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "en_US",
    title: "HookedIn - Write Better LinkedIn Posts",
    description: SITE_DESCRIPTION,
    images: [{ url: SITE_LOGO_PATH, alt: SITE_NAME }],
  },
  twitter: {
    card: "summary",
    title: "HookedIn - Write Better LinkedIn Posts",
    description: SITE_DESCRIPTION,
  },
  robots: { index: true, follow: true },
  icons: {
    icon: "/assets/logo.png",
    apple: "/assets/logo.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <FeedbackProvider>{children}</FeedbackProvider>
        <Analytics />
      </body>
    </html>
  );
}
