import type { NextConfig } from "next";
import { storageImagePattern } from "./lib/photos/storageUrls";
import { SECURITY_HEADERS } from "./lib/securityHeaders";

const nextConfig: NextConfig = {
  images: {
    // Vercel bills each unique (image × width × quality × format) as a
    // transformation, and re-transforms when the cache expires. Keep the
    // number of variants small and cache them for a long time.
    // Note: if a file is ever overwritten at the same URL, the old optimized
    // version can be served for up to the TTL — upload replacements under a new name.
    minimumCacheTTL: 2678400, // 31 days (default is 4 hours)
    deviceSizes: [640, 828, 1200, 1920], // default has 8 widths up to 3840
    imageSizes: [128, 256, 384], // default has 7 widths
    qualities: [75],
    formats: ["image/webp"],
    // Only public photos in this project's Supabase Storage (listing, owner, gallery and
    // timeline photos), never another host: see lib/photos/storageUrls.ts. Fails the build
    // when NEXT_PUBLIC_SUPABASE_URL isn't set.
    remotePatterns: [storageImagePattern()],
  },
  // nosniff, referrer policy, no framing by other sites, device features off: see
  // lib/securityHeaders.ts.
  async headers() {
    return [{ source: "/:path*", headers: [...SECURITY_HEADERS] }];
  },
};

export default nextConfig;
