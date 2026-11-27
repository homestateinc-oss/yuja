/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    instrumentationHook: true,
    // keep the Postgres driver out of the bundle (Node runtime only)
    serverComponentsExternalPackages: ["pg"],
  },
};
export default nextConfig;
