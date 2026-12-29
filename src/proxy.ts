import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { protectBeatFirstPreview } from "./lib/beatfirst-preview-access";
import { archeryPreviewPath } from './lib/archery/preview-access';
import { ticketPreview } from "./lib/golden-ticket-window";
import { beatFirstAccountsEnabled, beatFirstStagingPathAllowed, beatFirstStudioEnabled, isBeatFirstStaging } from './lib/beatfirst-engagement-config';

const WORDPRESS_SEARCH_PLACEHOLDER = "{search_term_string}";
const WORDPRESS_PHP_PROBE = /^\/wp-[^/]*\.php$/;
const LEGACY_QUERY_PARAMS = ["et_blog"] as const;
const LEGACY_REFERRERS: readonly string[] = ["aftership"];
const LEGACY_ARCHIVE_DESTINATIONS = [
  ["/locking-dance-moves/page/", "/locking-dance-moves"],
  ["/funk-style-dance-moves/page/", "/funk-style-dance-moves"],
  ["/hip-hop-dance-moves/page/", "/hip-hop-dance-moves"],
  ["/category/dance-moves/locking-dance-moves/page/", "/locking-dance-moves"],
] as const;
const GONE_HEADERS = {
  "cache-control": "public, max-age=3600",
  "content-type": "text/plain; charset=utf-8",
  "x-robots-tag": "noindex, nofollow",
};

function isLegacyWordPressProbe(pathname: string) {
  return (
    pathname === "/*" ||
    pathname.endsWith("/feed/") ||
    pathname.endsWith("/feed") ||
    pathname === "/category/uncategorized/" ||
    pathname === "/category/uncategorized" ||
    pathname.startsWith("/wp-content/") ||
    pathname.startsWith("/wp-admin/") ||
    WORDPRESS_PHP_PROBE.test(pathname)
  );
}

function getLegacyArchiveDestination(pathname: string) {
  const normalizedPathname = pathname.endsWith("/") ? pathname : `${pathname}/`;

  for (const [prefix, destination] of LEGACY_ARCHIVE_DESTINATIONS) {
    if (/\/page\/\d+\/$/.test(normalizedPathname) && normalizedPathname.startsWith(prefix)) {
      return destination;
    }
  }

  return null;
}

function getCleanQueryUrl(request: NextRequest) {
  const cleanUrl = request.nextUrl.clone();
  let changed = false;

  for (const param of LEGACY_QUERY_PARAMS) {
    if (cleanUrl.searchParams.has(param)) {
      cleanUrl.searchParams.delete(param);
      changed = true;
    }
  }

  const referrers = cleanUrl.searchParams.getAll("ref");
  if (referrers.some((referrer) => LEGACY_REFERRERS.includes(referrer))) {
    cleanUrl.searchParams.delete("ref");
    changed = true;
  }

  return changed ? cleanUrl : null;
}

function studioHeaders(staging: boolean) {
  // The proxy can see the internal destination a second time. Give both
  // paths the same document policy, including the canonical public URL.
  const headers = new Headers({ 'Cache-Control': 'private, no-store' });
  if (staging) headers.set('X-Robots-Tag', 'noindex, nofollow');
  else headers.set('Link', '</beat-first>; rel="canonical"');
  return headers;
}

function studioPage(request: NextRequest, staging: boolean) {
  // Keep the public URL, query and OAuth return path on /beat-first. Serve the
  // standalone game as a document, outside the site's React layout.
  const url = request.nextUrl.clone();
  url.pathname = '/beatfirst-v2/index.html';
  return NextResponse.rewrite(url, { headers: studioHeaders(staging) });
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname.startsWith('/beatfirst-v2/')) {
    // Asset names are stable across releases. Revalidate before reusing them.
    const headers = { 'X-Robots-Tag': 'noindex, nofollow', 'Cache-Control': 'private, no-cache' };
    if (!beatFirstStudioEnabled()) return new Response('Not found.', { status: 404, headers });
    if (pathname === '/beatfirst-v2/index.html') return NextResponse.next({ headers: studioHeaders(isBeatFirstStaging()) });
    return NextResponse.next({ headers });
  }
  if (pathname === '/admin/groove' || pathname === '/admin/website') {
    return NextResponse.next({headers:{'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'}})
  }
  if (isBeatFirstStaging()) {
    if (ticketPreview() && pathname === '/api/golden-ticket') {
      return NextResponse.next({headers:{'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'}})
    }
    if (pathname === '/groove' || pathname.startsWith('/groove/')) return NextResponse.next({ headers: studioHeaders(true) });
    if (process.env.GROOVE_HOME_PREVIEW === '1' && process.env.VERCEL_ENV === 'preview' &&
        (['/', '/hero-mobile.mp4', '/hero-mobile-poster.jpg', '/api/teaching-lessons'].includes(pathname) ||
          pathname.startsWith('/groove-home/') || pathname.startsWith('/winter/'))) {
      return NextResponse.next({headers:{'X-Robots-Tag':'noindex, nofollow'}})
    }
    if (pathname === '/') return NextResponse.redirect(new URL('/beat-first', request.url));
    const headers = { 'X-Robots-Tag': 'noindex, nofollow', 'Cache-Control': 'private, no-store' };
    if (!beatFirstStagingPathAllowed(pathname, beatFirstAccountsEnabled())) return new Response('Not found.', { status: 404, headers });
    if (pathname === '/beat-first') return studioPage(request, true);
    return NextResponse.next();
  }
  const archeryPreview = archeryPreviewPath(request.nextUrl.pathname, process.env.ARCHERY_DEMO_ONLY === 'true');
  if (archeryPreview === 'redirect') return NextResponse.redirect(new URL('/attendance/archery-preview', request.url));
  if (archeryPreview === 'deny') return new Response('This preview contains only fictional archery tools.', { status: 404, headers: { 'Cache-Control': 'no-store' } });
  const previewAccess = protectBeatFirstPreview(request, process.env.VERCEL_ENV || process.env.VERCEL_TARGET_ENV, process.env.BEATFIRST_PREVIEW_PASSWORD);
  if (previewAccess) return previewAccess;

  if (isLegacyWordPressProbe(request.nextUrl.pathname)) {
    return new Response("Gone", {
      status: 410,
      headers: GONE_HEADERS,
    });
  }

  const archiveDestination = getLegacyArchiveDestination(request.nextUrl.pathname);
  if (archiveDestination) {
    const archiveUrl = request.nextUrl.clone();
    archiveUrl.pathname = archiveDestination;
    archiveUrl.search = "";

    return NextResponse.redirect(archiveUrl, 308);
  }

  if (request.nextUrl.searchParams.get("s") === WORDPRESS_SEARCH_PLACEHOLDER) {
    const cleanUrl = request.nextUrl.clone();
    cleanUrl.search = "";

    return NextResponse.redirect(cleanUrl, 308);
  }

  const cleanQueryUrl = getCleanQueryUrl(request);
  if (cleanQueryUrl) {
    return NextResponse.redirect(cleanQueryUrl, 308);
  }

  if (pathname === '/beat-first' && beatFirstStudioEnabled()) return studioPage(request, false);

  return NextResponse.next();
}

export const config = {
  matcher: "/:path*",
};
