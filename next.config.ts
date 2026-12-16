// One value per build, shared by every compiler worker (they inherit process.env).
process.env.APP_VERSION ||=
  process.env.RAILWAY_GIT_COMMIT_SHA?.slice(0, 12) || Date.now().toString(36);

export default {
  devIndicators: false,
  serverExternalPackages: ["postgres", "cloudinary", "@electric-sql/pglite"],
  // Inlined into client and server bundles; /api/version exposes it so open apps can detect a new deploy.
  env: { APP_VERSION: process.env.APP_VERSION },
};
