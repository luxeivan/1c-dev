/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  experimental: {
    // antd в optimizePackageImports ломает compound-компоненты (Descriptions.Item и др.)
    optimizePackageImports: ['@ant-design/icons'],
    // pino/pino-pretty используют worker threads — их нельзя бандлить.
    serverComponentsExternalPackages: ['pino', 'pino-pretty'],
  },
  eslint: {
    dirs: ['src', 'prisma', 'tests'],
  },
};

export default nextConfig;
