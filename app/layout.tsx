import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "考研直播作息表",
  description: "直播学习动态作息表 · OBS 展示端 + 管理端",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="zh-CN" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
