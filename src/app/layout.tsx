import "@fontsource-variable/fraunces";
import "@fontsource-variable/jetbrains-mono";
import "@fontsource-variable/plus-jakarta-sans";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { QueryProvider } from "@/components/providers/query-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: "SKRIPSI.OS: Ruang Kerja Riset, Penulisan, dan Bimbingan Skripsi",
  description:
    "Ruang kerja terpadu berbahasa Indonesia untuk perencanaan riset, manajemen pustaka, penulisan naskah berversi, pelacakan tiket revisi dosen, dan ritme kerja skripsi.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body className="min-h-dvh bg-canvas font-sans text-ink antialiased">
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  );
}
