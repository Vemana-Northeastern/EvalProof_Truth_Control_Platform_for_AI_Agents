import "./globals.css";

import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

import { JsReady } from "@/components/site/JsReady";
import { Mascot } from "@/components/site/Mascot";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: { default: "EvalProof: truth control for AI agents", template: "%s · EvalProof" },
  description: SITE.description,
  applicationName: SITE.name,
  openGraph: {
    title: "EvalProof: truth control for AI agents",
    description: SITE.description,
    type: "website",
    siteName: SITE.name,
  },
  twitter: {
    card: "summary_large_image",
    title: "EvalProof: truth control for AI agents",
    description: SITE.description,
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5efe6" },
    { media: "(prefers-color-scheme: dark)", color: "#161511" },
  ],
};

// Runs before paint: the light pastel theme unless the visitor chose dark.
const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("ep-theme");var d=document.documentElement;if(t==="dark")d.classList.add("dark");}catch(e){}})();`;

const JSON_LD = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: SITE.name,
  applicationCategory: "DeveloperApplication",
  operatingSystem: "Web",
  description: SITE.description,
  license: "https://opensource.org/licenses/MIT",
  codeRepository: SITE.repoUrl,
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }}
        />
      </head>
      <body className="min-h-screen">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-primary-strong focus:px-4 focus:py-2 focus:text-white"
        >
          Skip to content
        </a>
        <JsReady />
        {children}
        <Mascot />
      </body>
    </html>
  );
}
