import type { NextConfig } from "next";
import redirectsJson from "./src/content/redirects.json";

const BLOG_CATEGORY_REDIRECTS: Record<string, string> = {
  "hip-hop-dance-moves": "/hip-hop-dance-moves",
  "locking-dance-moves": "/locking-dance-moves",
  "breaking-dance-moves": "/breaking-dance-moves",
  "funk-style-dance-moves": "/funk-style-dance-moves",
  "house-dance": "/house-dance",
  "general": "/blog",
};

const DEFAULT_CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https:",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self' https://www.google-analytics.com https://analytics.google.com https://region1.google-analytics.com https://stats.g.doubleclick.net https://www.facebook.com https://connect.facebook.net",
  "frame-src 'self' https://www.youtube.com https://www.youtube-nocookie.com https://www.google.com https://calendly.com https://*.calendly.com",
  "media-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
  "upgrade-insecure-requests",
].join("; ");

// React's development diagnostics use eval to reconstruct component stacks.
// Keep production strict while allowing the local Next.js error overlay to run.
const DEVELOPMENT_CONTENT_SECURITY_POLICY = DEFAULT_CONTENT_SECURITY_POLICY.replace(
  "script-src 'self' 'unsafe-inline' https:",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https:",
);

const PRACTICE_CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https:",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self' https:",
  "frame-src 'self'",
  "media-src 'self' blob:",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
  "upgrade-insecure-requests",
].join("; ");

const TRAINER_CONTENT_SECURITY_POLICY = [
  "default-src 'self'", "script-src 'self' 'wasm-unsafe-eval' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob: https://googleusercontent.com https://*.googleusercontent.com",
  "font-src 'self' data:", "connect-src 'self' blob: https://test.dancewithceech.com", "worker-src 'self' blob:",
  "media-src 'self' blob:", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'self'",
].join('; ');

const BLOCKED_PERMISSIONS = "camera=(), microphone=(), geolocation=(), browsing-topics=()";
const PRACTICE_PERMISSIONS = "camera=(self), microphone=(self), geolocation=(), browsing-topics=()";

const securityHeaders = [
  {
    key: "Strict-Transport-Security",
    value: "max-age=31536000; includeSubDomains; preload",
  },
  {
    key: "X-Frame-Options",
    value: "SAMEORIGIN",
  },
  {
    key: "X-Content-Type-Options",
    value: "nosniff",
  },
  {
    key: "Referrer-Policy",
    value: "strict-origin-when-cross-origin",
  },
  {
    key: "Cross-Origin-Opener-Policy",
    value: "same-origin",
  },
  {
    key: "Content-Security-Policy",
    value:
      process.env.NODE_ENV === "development"
        ? DEVELOPMENT_CONTENT_SECURITY_POLICY
        : DEFAULT_CONTENT_SECURITY_POLICY,
  },
  {
    key: "Permissions-Policy",
    value: BLOCKED_PERMISSIONS,
  },
];

const immutableCacheHeaders = [
  {
    key: "Cache-Control",
    value: "public, max-age=31536000, immutable",
  },
];

const homepageCacheHeaders = [
  {
    key: "Cache-Control",
    value: "public, s-maxage=86400, stale-while-revalidate=604800",
  },
];

const RENAMED_IMAGE_REDIRECTS = [
  ["/images/ceech/dsp-agt.jpg", "/images/ceech/dsplayers-performing-americas-got-talent.jpg"],
  ["/images/ceech/mindtricks.jpg", "/images/ceech/mindtricks-dance-group-photo.jpg"],
  ["/images/ceech/bodyrockwinner.jpg", "/images/ceech/dsplayers-2006-body-rock-winners.jpg"],
  ["/images/ceech/thinking.jpg", "/images/ceech/ceech-thinking-dance-pose.jpg"],
  ["/images/ceech/Teaching-Neck-1-sm.jpg", "/images/ceech/ceech-teaching-private-student-neck-control.jpg"],
  ["/images/ceech/calistyles.jpg", "/images/ceech/calistyles-members-before-uc-santa-cruz-performance.jpg"],
  ["/images/ceech/hat-off-pose.jpg", "/images/ceech/ceech-derby-dance-pose.jpg"],
  ["/images/ceech/ceech-mirror.jpg", "/images/ceech/ceech-dance-pose-get-down-studio.jpg"],
  ["/images/ceech/portrait-smile-small.jpg", "/images/ceech/ceech-smiling-portrait.jpg"],
  ["/images/ceech/popping-arms.jpg", "/images/ceech/ceech-samy-popping-arm-drill.jpg"],
  ["/images/ceech/teaching-knee-pop.jpg", "/images/ceech/ceech-samy-teaching-knee-pop.jpg"],
  ["/images/ceech/running-man-method-class.jpg", "/images/ceech/ceech-teaching-running-man-adult-class.jpg"],
  ["/images/ceech/group-class.jpg", "/images/ceech/ceech-teaching-adult-dance-class.jpg"],
  ["/images/posts/1845-2.jpg", "/images/posts/steve-martin-dance.jpg"],
].map(([source, destination]) => ({ source, destination, permanent: true }));

const nextConfig: NextConfig = {
  outputFileTracingIncludes: {
    '/groove/**': ['./district/**/*'], '/groove': ['./district/**/*'],
    '/api/archery-preview/runtime/*': ['./node_modules/@electric-sql/pglite/dist/pglite.wasm', './node_modules/@electric-sql/pglite/dist/pglite.data'],
    '/attendance/archery-preview': ['./src/lib/archery/demo-schema.sql', './supabase/migrations/20261018225039_archery_rounds_and_competitions.sql', './supabase/migrations/20261019010834_archery_calendar_registration.sql', './supabase/migrations/20261019013958_archery_score_wheel.sql', './supabase/migrations/20261027153351_archery_instructor_practice.sql', './supabase/migrations/20261027164537_archery_tournament_formats.sql', './supabase/migrations/20261027224308_archery_result_disputes.sql', './supabase/migrations/20261028002402_archery_history_visibility.sql', './supabase/migrations/20261028014318_archery_instructor_challenges.sql'],
  },
  poweredByHeader: false,
  devIndicators: false,
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: '**.googleusercontent.com' },
      { protocol: 'https', hostname: 'i.ytimg.com' },
    ],
  },
  async rewrites() { return [{ source: '/practice', destination: '/practice/index.html' }]; },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
      // Permit only Groove District to collect a coarse location directly
      // from this project's Vercel endpoint when Cloudflare fronts the site.
      ...(process.env.VERCEL_ENV === 'production' ? [{
        source: '/groove/:path*',
        headers: [{key:'Content-Security-Policy',value:DEFAULT_CONTENT_SECURITY_POLICY.replace(
          "connect-src 'self'", "connect-src 'self' https://dancewithceech-nextjs.vercel.app/api/groove/location"
        )}],
      }] : []),
      {
        source: "/",
        headers: homepageCacheHeaders,
      },
      ...["/admin/:path*", "/api/admin/:path*", "/profile", "/privacy", "/api/account/:path*"].map(source => ({source, headers: [
        {key:"Permissions-Policy",value:BLOCKED_PERMISSIONS},
        {key:"Referrer-Policy",value:"no-referrer"},
        {key:"Cache-Control",value:"private, no-store"},
        {key:"X-Robots-Tag",value:"noindex, nofollow"},
        {key:"X-Frame-Options",value:"DENY"},
        {key:"Content-Security-Policy",value:`default-src 'self'; script-src 'self' 'unsafe-inline'${process.env.NODE_ENV==='development'?" 'unsafe-eval'":''}; style-src 'self' 'unsafe-inline'; img-src 'self' data:${source==='/profile'?" https://googleusercontent.com https://*.googleusercontent.com":''}; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'`},
      ]})),
      ...["/attendance/:path*", "/dashboard"].map(source => ({source, headers: [
        {key:"Permissions-Policy",value:"camera=(), microphone=(), geolocation=(self), browsing-topics=()"},
        {key:"Referrer-Policy",value:"no-referrer"},
        {key:"Cache-Control",value:"private, no-store"},
        {key:"Content-Security-Policy",value:`default-src 'self'; script-src 'self' 'unsafe-inline'${process.env.NODE_ENV==='development'?" 'unsafe-eval'":''}; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'`},
      ]})),
      {
        source: '/attendance/archery-preview',
        headers: [{key:'Content-Security-Policy',value:`default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${process.env.NODE_ENV==='development'?" 'unsafe-eval'":''}; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'`}],
      },
      {
        source: "/beat-first/practice/:path*",
        headers: [
          {
            key: "Content-Security-Policy",
            value: PRACTICE_CONTENT_SECURITY_POLICY,
          },
          {
            key: "Permissions-Policy",
            value: PRACTICE_PERMISSIONS,
          },
        ],
      },
      {
        source: "/beatfirst-practice/:path*",
        headers: [
          {
            key: "Content-Security-Policy",
            value: PRACTICE_CONTENT_SECURITY_POLICY,
          },
          {
            key: "Permissions-Policy",
            value: PRACTICE_PERMISSIONS,
          },
        ],
      },
      {
        source: "/api/beatfirst-practice/:path*",
        headers: [
          {
            key: "Content-Security-Policy",
            value: PRACTICE_CONTENT_SECURITY_POLICY,
          },
          {
            key: "Permissions-Policy",
            value: PRACTICE_PERMISSIONS,
          },
        ],
      },
      {
        source: '/practice/:path*',
        headers: [
          {key:'Content-Security-Policy',value:TRAINER_CONTENT_SECURITY_POLICY},
          {key:'Permissions-Policy',value:PRACTICE_PERMISSIONS},
          {key:'X-Robots-Tag',value:'noindex, nofollow'},
        ],
      },
      {
        source: "/images/:path*",
        headers: immutableCacheHeaders,
      },
      {
        source: "/captions/:path*",
        headers: immutableCacheHeaders,
      },
      {
        source: "/hero-mobile.mp4",
        headers: immutableCacheHeaders,
      },
      {
        source: "/logo-mark.png",
        headers: immutableCacheHeaders,
      },
      {
        source: "/favicon.png",
        headers: immutableCacheHeaders,
      },
      {
        source: "/favicon.ico",
        headers: immutableCacheHeaders,
      },
    ];
  },
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host" as const, value: "attendance-preview.dancewithceech.com" }],
        destination: "https://dancewithceech.com/:path*",
        permanent: true,
      },
      {
        source: "/private-lessons/online",
        destination: "/dance-floor-ready",
        permanent: true,
      },
      ...Object.entries(BLOG_CATEGORY_REDIRECTS).map(([category, destination]) => ({
        source: "/blog",
        has: [{ type: "query" as const, key: "category", value: category }],
        destination,
        permanent: true,
      })),
      ...redirectsJson.map((r) => ({
        source: r.source,
        destination: r.destination,
        permanent: true,
      })),
      ...RENAMED_IMAGE_REDIRECTS,
    ];
  },
};

export default nextConfig;
