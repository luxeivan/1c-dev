/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  experimental: {
    optimizePackageImports: ['antd', '@ant-design/icons'],
    // pino/pino-pretty используют worker threads — их нельзя бандлить.
    serverComponentsExternalPackages: ['pino', 'pino-pretty'],
  },
  eslint: {
    dirs: ['src', 'prisma', 'tests'],
  },
};

export default nextConfig;
