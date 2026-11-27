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
  // Старые адреса (/tasks) остаются рабочими: постоянные редиректы на /developments.
  async redirects() {
    return [
      { source: '/tasks', destination: '/developments', permanent: true },
      { source: '/tasks/:path*', destination: '/developments/:path*', permanent: true },
      { source: '/api/tasks/export', destination: '/api/developments/export', permanent: true },
      { source: '/admin/tasks', destination: '/admin/developments', permanent: true },
    ];
  },
};

export default nextConfig;
