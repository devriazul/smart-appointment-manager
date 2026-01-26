import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Transpile Prisma client packages
  experimental: {
    serverComponentsExternalPackages: ['@prisma/client'],
  },
};

export default nextConfig;
