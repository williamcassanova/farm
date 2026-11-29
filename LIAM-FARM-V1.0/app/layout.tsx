import type { Metadata, Viewport } from "next";
import "./style.css";
export const metadata: Metadata = {
  title: "LIAM FARM | Manajemen Pertanian",
  description: "Kelola kebun, aktivitas, dan keuangan pertanian Anda.",
  appleWebApp: { capable: true, title: "LIAM FARM" },
  icons: { apple: "/icons/apple.png" },
};
export const viewport: Viewport = {
  themeColor: "#242424",
  width: "device-width",
  initialScale: 1,
};
export default function Layout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
