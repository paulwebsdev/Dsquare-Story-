import type {NextConfig} from "next";
const config:NextConfig={poweredByHeader:false,reactStrictMode:true,compress:true,experimental:{optimizePackageImports:["lucide-react"]},images:{formats:["image/avif","image/webp"],minimumCacheTTL:86400,remotePatterns:[{protocol:"https",hostname:"**"}]}};
export default config;