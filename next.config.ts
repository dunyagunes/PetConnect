import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  // Yalnız yerel geliştirme ortamını uzaktan izlerken WebSocket aynı kaynaktan geçer.
  async rewrites() {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
    const path = "/realtime/v1/websocket";
    return url &&
      /^https?:\/\/(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/.test(url)
      ? [{ source: path, destination: url + path }]
      : [];
  },
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  devIndicators: false,
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(self)",
          },
        ],
      },
    ];
  },
};
export default config;
