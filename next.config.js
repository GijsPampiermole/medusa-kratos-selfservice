/** @type {import('next').NextConfig} */
module.exports = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Lets the Dockerfile copy a self-contained .next/standalone output
  // instead of shipping full node_modules into the image.
  output: "standalone",
  // Nothing here uses next/image, so the image optimizer stays off (it is a
  // past CVE surface we don't need). NMEDUSA-173.
  images: {
    unoptimized: true,
  },
  // Sign-in pages must not be shown inside another site's frame (clickjacking).
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ]
  },
}
