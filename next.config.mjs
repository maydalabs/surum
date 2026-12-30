/** @type {import('next').NextConfig} */
const config = {
  output: "export",
  basePath: "/surum",
  trailingSlash: true,
  poweredByHeader: false,
  devIndicators: false,
  experimental: { cpus: 1 },
  webpack(c) {
    c.cache = false;
    return c;
  },
};
export default config;
