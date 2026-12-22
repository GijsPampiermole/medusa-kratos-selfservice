/** @type {import('next').NextConfig} */
module.exports = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Lets the Dockerfile copy a self-contained .next/standalone output
  // instead of shipping full node_modules into the image. This project is
  // pinned to Next 12.1.6, where standalone output is still behind the
  // `experimental.outputStandalone` flag (it only became the top-level
  // `output: "standalone"` option in Next 12.2).
  experimental: {
    outputStandalone: true,
  },
  // Nothing here uses next/image, so the image optimizer is off: with any
  // loader but "default", Next answers /_next/image with a 404. NMEDUSA-173.
  images: {
    loader: "custom",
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
