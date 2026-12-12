import "@fontsource-variable/dm-sans";
import "./globals.css";
import type { ReactNode } from "react";
export const metadata = {
  title: "SajoPro • Salon workspace",
  description: "Appointments, walk-ins and salon management",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon.png" },
};
export const viewport = {
  themeColor: "#103e39",
  width: "device-width",
  initialScale: 1,
};
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
