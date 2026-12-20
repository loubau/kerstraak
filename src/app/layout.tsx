import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Kerstraak '26 — Interactieve Kerstmenu Planner",
  description:
    "Stel samen het Kerstraak 2026 menu samen met gerechten uit 2021–2025, nieuwe Frans-Aziatische fusionrecepten, wijnadvies, automatische boodschappenlijst en live MCP.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="nl">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,500;0,600;0,700;1,500&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-[#FAF7F2] text-[#1E1C1A] font-sans antialiased selection:bg-[#1B3A2D] selection:text-[#FAF7F2]">
        {children}
      </body>
    </html>
  );
}
