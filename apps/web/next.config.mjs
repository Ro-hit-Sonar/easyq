/** @type {import('next').NextConfig} */
const nextConfig = {
  // Workspace packages export TypeScript source.
  transpilePackages: ["@easyq/contracts", "@easyq/core", "@easyq/db"],
  images: {
    unoptimized: true,
  },
}

export default nextConfig
