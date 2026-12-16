import { NextRequest, NextResponse } from "next/server"

/**
 * Clean up stale host-only Ory cookies (NMEDUSA-106).
 *
 * Until Nov 2026 the /api/.ory proxy stored Kratos' cookies host-only on
 * accounts.nirah.nl; since then they live on the shared cookie domain
 * (nirah.nl). A browser that visited before holds BOTH copies of e.g.
 * `csrf_token_<hash>`. It sends both, Kratos reads the first one (the old
 * copy), the CSRF token no longer matches the flow and the sign-in page shows
 * "A security violation was detected".
 *
 * When a page request carries the same Ory cookie name twice, this answers
 * with a redirect to the same address that expires the host-only copy (a
 * Set-Cookie without Domain only ever matches the host-only cookie, so the
 * shared one is untouched). A short marker cookie stops it from looping if a
 * duplicate can't be removed this way.
 */
const ORY_COOKIE = /^(csrf_token_|ory_kratos_|ory_session_)/
const MARKER = "nirah_cookie_cleanup"

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl
  if (
    req.method !== "GET" ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api") ||
    pathname.includes(".")
  ) {
    return NextResponse.next()
  }

  const raw = req.headers.get("cookie") || ""
  const seen = new Map<string, number>()
  for (const part of raw.split(";")) {
    const name = part.split("=")[0].trim()
    if (name) seen.set(name, (seen.get(name) || 0) + 1)
  }
  if (seen.has(MARKER)) return NextResponse.next()

  const duplicates = Array.from(seen.entries())
    .filter(([name, count]) => count > 1 && ORY_COOKIE.test(name))
    .map(([name]) => name)
  if (duplicates.length === 0) return NextResponse.next()

  const res = NextResponse.redirect(req.nextUrl.clone(), 307)
  for (const name of duplicates) {
    // No `domain`: this matches only the host-only copy.
    res.cookie(name, "", {
      path: "/",
      maxAge: 0,
      expires: new Date(0),
      secure: true,
      httpOnly: true,
      sameSite: "lax",
    })
  }
  // maxAge is in milliseconds in Next 12's NextResponse.cookie.
  res.cookie(MARKER, "1", {
    path: "/",
    maxAge: 30_000,
    secure: true,
    sameSite: "lax",
  })
  return res
}
