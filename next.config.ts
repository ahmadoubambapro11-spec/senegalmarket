import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Les routes sont typées : un lien vers une page inexistante casse le build
  // plutôt que de donner un 404 en production.
  typedRoutes: true,
  images: {
    // picsum.photos : images de démonstration seed. Les images uploadées par
    // les vendeurs sont servies en local depuis /uploads (même origine).
    remotePatterns: [{ protocol: 'https', hostname: 'picsum.photos' }],
  },
  experimental: {
    // Défaut (1 Mo) trop bas pour un upload de photo produit.
    serverActions: { bodySizeLimit: '8mb' },
  },
};

export default nextConfig;
