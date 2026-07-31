import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Les routes sont typées : un lien vers une page inexistante casse le build
  // plutôt que de donner un 404 en production.
  typedRoutes: true,
};

export default nextConfig;
