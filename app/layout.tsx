import type { Metadata, Viewport } from "next";
import "./globals.css";
import SyncStatus from "./components/SyncStatus";
import { AuthProvider } from "./contexts/AuthContext";

export const metadata: Metadata = {
  title: "AURA | Jewellery Business OS",
  description: "Complete Jewellery Business Operating System — Inventory, Sales & Reporting",
  manifest: "/manifest.json",
  applicationName: "AURA",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "AURA",
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: "/icons/icon-192x192.png",
    apple: "/icons/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#501431",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="apple-touch-icon" href="/assets/logo_silver.png" />
      </head>
      <body className="antialiased">
        <AuthProvider>
          <div className="layout-shell">
            <div style={{ position: 'fixed', bottom: '2rem', right: '2rem', zIndex: 1000 }}>
              <SyncStatus />
            </div>
            {children}
          </div>
        </AuthProvider>
      </body>
    </html>
  );
}
