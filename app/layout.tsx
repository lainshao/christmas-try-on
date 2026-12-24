import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "The Christmas Edit · 圣诞树试衣间",
  description:
    "用手势旋转圣诞树，选一套节日穿搭。在本机试穿，也可以连接自己的 TryItOn 账户。",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
