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

  // 2026-12-21 consolidation (owner-approved): one canonical page per intent.
  async redirects(){
    const map={
      'misa-license':'misa-registration-guide',
      'misa-license-guide':'misa-registration-guide',
      'misa-licensing-guide':'misa-registration-guide',
      'misa-registration-process-guide':'misa-registration-guide',
      'misa-license-verification-guide':'misa-registration-guide',
      'misa-license-rejection-reasons':'misa-registration-guide',
      'misa-vs-commercial-registration':'misa-registration-guide',
      'foreign-investor-company-documents':'saudi-foreign-investor-document-checklist',
      'saudi-foreign-investor-incorporation-documents':'saudi-foreign-investor-document-checklist',
      'saudi-company-formation-documents-guide':'saudi-foreign-investor-document-checklist',
      'saudi-company-legal-structure':'saudi-company-structure-guide',
      'investor-services-package-scope':'company-formation-cost-saudi-arabia',
      'compare-saudi-investor-service-package-scope':'company-formation-cost-saudi-arabia',
    };
    const out=[];
    for(const [from,to] of Object.entries(map)){
      out.push({source:'/insights/'+from,destination:'/insights/'+to,permanent:true});
      out.push({source:'/en/insights/'+from,destination:'/en/insights/'+to,permanent:true});
      out.push({source:'/zh/insights/'+from,destination:'/zh/insights/'+to,permanent:true});
    }
    for(const prefix of ['','/en','/zh']){
      out.push({source:prefix+'/insights/company-formation',destination:prefix+'/services/company-formation',permanent:true});
      out.push({source:prefix+'/insights/official-sources-verification-guide',destination:prefix+'/faq',permanent:true});
    }
    return out;
  },
  async rewrites(){
    return {beforeFiles:[{source:'/llms.txt',destination:'/api/llm-index'},{source:'/wakeelak',destination:'/wakeelak/index.html'}],afterFiles:[],fallback:[]};
  },
  async headers(){
    const value='</llms.txt>; rel="describedby"; type="text/plain", </llms-full.txt>; rel="alternate"; type="text/plain"';
    return [{source:'/media/:path*',headers:[{key:'Cache-Control',value:'public, max-age=31536000, immutable'}]},{source:'/favicon.svg',headers:[{key:'Cache-Control',value:'public, max-age=604800'}]},{source:'/wakeelak',headers:[{key:'Cache-Control',value:'public, max-age=300, stale-while-revalidate=86400'}]},{source:'/wakeelak/index.html',headers:[{key:'Cache-Control',value:'public, max-age=300, stale-while-revalidate=86400'}]},{source:'/wakeelak/prompts.pdf',headers:[{key:'Cache-Control',value:'public, max-age=604800, stale-while-revalidate=86400'}]},{source:'/wakeelak/pdf-backup.js',headers:[{key:'Cache-Control',value:'public, max-age=604800, stale-while-revalidate=86400'}]},...['/', '/packages','/services/:path*','/insights/:path*','/:locale(en|zh)','/:locale(en|zh)/packages','/:locale(en|zh)/services/:path*','/:locale(en|zh)/insights/:path*'].map(source=>({source,headers:[{key:'Link',value}]}))];
  },
  compiler: {
    removeConsole: process.env.NODE_ENV === "production",
  },
  experimental: {
    optimizePackageImports: ["lucide-react"],
  },
};

module.exports = nextConfig;
