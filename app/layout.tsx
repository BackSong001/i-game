import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "I GAME · 아이게임",
  description: "처음 만난 우리를 위한 스몰토크 카드게임. QR로 모여 카드를 한 장씩 뽑고 이야기를 나눠요.",
  icons: { icon: "/favicon.svg" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ko"><body>{children}</body></html>;
}
