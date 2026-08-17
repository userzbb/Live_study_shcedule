import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // dev 服务器允许的来源（HMR/浏览器访问用 127.0.0.1 / localhost）
  allowedDevOrigins: ["127.0.0.1", "localhost"],
};

export default nextConfig;