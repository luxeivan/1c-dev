/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  experimental: {
    optimizePackageImports: ['antd', '@ant-design/icons'],
  },
  eslint: {
    dirs: ['src', 'prisma', 'tests'],
  },
};

export default nextConfig;
