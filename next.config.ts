// One value per build, shared by every compiler worker (they inherit process.env).
process.env.APP_VERSION ||=
  process.env.RAILWAY_GIT_COMMIT_SHA?.slice(0, 12) || Date.now().toString(36);

export default {
  devIndicators: false,
  // The folder cannot be app/app: Railway builds in /app and Next then serves that page at "/".
  async rewrites() {
    // "/m" é o app no navegador do celular, gerado pelo repositório do aplicativo.
    return [{ source: "/app", destination: "/aplicativo" }, { source: "/m", destination: "/m/index.html" }];
  },
  async headers() {
    return [
      { source: "/m/a/:file", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
      { source: "/m", headers: [{ key: "Cache-Control", value: "no-cache" }] },
      {
        source: "/:path*",
        headers: [
          { key: "Strict-Transport-Security", value: "max-age=31536000" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), payment=()" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'; base-uri 'self'; object-src 'none'; form-action 'self'" },
        ],
      },
    ];
  },
  serverExternalPackages: ["postgres", "cloudinary", "@electric-sql/pglite"],
  // Inlined into client and server bundles; /api/version exposes it so open apps can detect a new deploy.
  env: { APP_VERSION: process.env.APP_VERSION },
};
