import type { Metadata } from "next";
import "./globals.css";
import { AppProvider } from "@/lib/store";
import { AuthProvider } from "@/lib/auth-context";
import { BrandProvider } from "@/lib/brand-context";
import { EntitlementProvider } from "@/lib/entitlement-context";
import { ToastProvider } from "@/components/ui/ToastContext";

export const metadata: Metadata = {
  title: {
    default: "Noxira | Powering Business Communication",
    template: "%s | Noxira",
  },
  description:
    "Noxira is a unified social messaging management platform for businesses. Manage conversations across WhatsApp, Instagram, Messenger, and Telegram, run campaigns, and empower your team.",
  applicationName: "Noxira",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/brand/favicon.png", type: "image/png" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    apple: [{ url: "/brand/noxira-icon.png", sizes: "192x192", type: "image/png" }],
  },
  openGraph: {
    title: "Noxira | Powering Business Communication",
    description:
      "Every customer conversation in one powerful workspace. Connect WhatsApp, Instagram, Messenger, and Telegram.",
    siteName: "Noxira",
    type: "website",
    images: [{ url: "/brand/noxira-logo.png", width: 887, height: 177, alt: "Noxira" }],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning className="scroll-smooth">
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){
              try {
                var p = window.location.pathname;
                var isPublic = p === '/' || p === '/login' || p === '/admin/login' || p === '/register' || p === '/forgot-password';
                if (isPublic) {
                  document.documentElement.classList.remove('dark');
                  return;
                }
                var t = localStorage.getItem('noxira_theme') || localStorage.getItem('unmukt_theme');
                if (t === 'dark') {
                  document.documentElement.classList.add('dark');
                } else {
                  document.documentElement.classList.remove('dark');
                }
              } catch(e) {}
            })();`,
          }}
        />
      </head>
      <body className="antialiased bg-white text-slate-900 selection:bg-slate-900 selection:text-white">
        <ToastProvider>
          <BrandProvider>
            <AuthProvider>
              <EntitlementProvider>
                <AppProvider>{children}</AppProvider>
              </EntitlementProvider>
            </AuthProvider>
          </BrandProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
