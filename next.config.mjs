/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    instrumentationHook: true,
    // keep the Postgres driver out of the bundle (Node runtime only)
    serverComponentsExternalPackages: ["pg"],
    // data/db.json is read with fs at runtime, so the file tracer can't see it;
    // ship it (and the geocode cache) with every server route.
    outputFileTracingIncludes: { "/**": ["./data/db.json", "./data/geocode-cache.json", "./data/jurisdiction-cache.json"] },
  },
};
export default nextConfig;
