import type { NextConfig } from 'next'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const rootDir = path.dirname(fileURLToPath(import.meta.url))

const nextConfig: NextConfig = {
  // PGlite loads its WASM Postgres from node_modules at runtime (local dev only).
  serverExternalPackages: ['@electric-sql/pglite'],
  transpilePackages: ['three', 'pixi.js', 'remotion', '@remotion/web-renderer', '@remotion/media'],
  images: {
    // Google profile pictures shown in the header avatar.
    remotePatterns: [{ protocol: 'https', hostname: '*.googleusercontent.com' }],
  },
  sassOptions: {
    includePaths: [path.join(rootDir, 'styles')],
  },
  webpack: (config) => {
    config.externals = [...(config.externals || []), { canvas: 'canvas' }]
    return config
  },
}

export default nextConfig
