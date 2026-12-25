import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  turbopack: {
    root: __dirname,
  },
  // Standalone output traces only the files actually needed at runtime,
  // making the production Docker image far smaller than shipping the
  // whole node_modules tree.
  output: "standalone",
  // Keep traced output rooted at this app so Docker builds work both alone
  // and from the SMS monorepo's Compose configuration.
  outputFileTracingRoot: path.join(__dirname),
  // Printable report cards moved to /print/report (next to /print/invoice);
  // links shared or bookmarked before still work.
  async redirects() {
    return [
      {
        source: "/report/:uuid",
        destination: "/print/report/:uuid",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
