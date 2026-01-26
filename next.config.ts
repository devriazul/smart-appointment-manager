import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Transpile Prisma client packages
  serverExternalPackages: ['@prisma/client'],
};

export default nextConfig;
