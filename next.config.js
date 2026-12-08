/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // The development-only route indicator overlaps the public WhatsApp button
  // at narrow viewports in isolated CI. Keep real build/runtime error overlays.
  ...(process.env.CI === 'true' ? {devIndicators: false} : {}),
  // Next 16 blocks development HMR from the loopback browser fixture.
  // This is a development-only host allowlist, not a production CORS change.
  allowedDevOrigins: ['127.0.0.1'],
  compress: true,
  async rewrites(){
    return {beforeFiles:[{source:'/llms.txt',destination:'/api/llm-index'}],afterFiles:[],fallback:[]};
  },
  async headers(){
    const value='</llms.txt>; rel="describedby"; type="text/plain", </llms-full.txt>; rel="alternate"; type="text/plain"';
    return ['/', '/packages','/services/:path*','/insights/:path*','/:locale(en|zh)','/:locale(en|zh)/packages','/:locale(en|zh)/services/:path*','/:locale(en|zh)/insights/:path*'].map(source=>({source,headers:[{key:'Link',value}]}));
  },
  compiler: {
    removeConsole: process.env.NODE_ENV === "production",
  },
  experimental: {
    optimizePackageImports: ["lucide-react"],
  },
};

module.exports = nextConfig;
