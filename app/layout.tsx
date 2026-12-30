import type { Metadata } from "next";
import "./style.css";

export const metadata: Metadata = {
  title: "Sürüm — Hangi sürüm yayında?",
  description:
    "Bir HTTP 200 hangi sürüme ait? Beş etkileşimli senaryoda yayını doğrula, trafiği değiştir ve bir hata artışından sonra geri dön.",
  robots: { index: false, follow: false },
  icons: { icon: "/surum/mark.svg" },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="tr">
      <body>{children}</body>
    </html>
  );
}
