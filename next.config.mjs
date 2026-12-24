/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  serverExternalPackages: ['@react-pdf/renderer'],
  poweredByHeader: false,
  generateEtags: false,
  typescript: {
    ignoreBuildErrors: true
  },
  images: {
    unoptimized: true
  },
  turbopack: {
    resolveAlias: {
      // Prevent canvas from being bundled (pdf.js compatibility)
      canvas: './src/lib/empty-module.js',
      // unzipper 0.12 lazily requires the S3 SDK for a path the app never uses (exceljs reads only local buffers)
      '@aws-sdk/client-s3': './src/lib/empty-module.js'
    }
  }
};

export default nextConfig;