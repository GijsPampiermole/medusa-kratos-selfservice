// @ory/integrations offers a package for integrating with NextJS.
import { createApiHandler } from "@ory/integrations/next-edge"
import type { NextApiRequest, NextApiResponse } from "next"

// The proxy streams the raw request body through to Kratos, so Next's body
// parser must stay off. Next 16 (Turbopack) only recognises this when it is a
// literal `config` export in the route, not re-exported from another module —
// this is the same object @ory/integrations exports as `config`.
export const config = {
  api: {
    bodyParser: false,
  },
}

// The Ory Cloud API "bridge".
const proxy = createApiHandler({
  fallbackToPlayground: true,
  // The proxy rewrites the Domain of every cookie Kratos sets. Left to itself
  // it guesses the registrable domain from the Host header, which is right on
  // production (accounts.nirah.nl -> nirah.nl) but wrong on staging:
  // accounts.staging.nirah.nl also becomes nirah.nl, so staging's session
  // cookie reached production (same `ory_kratos_session` name). COOKIE_DOMAIN
  // is the same domain Kratos itself uses (`cookies.domain`): nirah.nl on
  // production, staging.nirah.nl on staging (micro-services
  // scripts/staging-hostnames.py rewrites it). NMEDUSA-106.
  //
  // Never host-only (`dontUseTldForCookieDomain`): that pinned the cookies to
  // accounts.nirah.nl, so they never reached admin.nirah.nl, and the
  // host-only copies it left behind are cleaned up below.
  forceCookieDomain: process.env.COOKIE_DOMAIN || undefined,
  // we require this since we are proxying the Ory requests through nextjs
  // Ory needs to know about our host to generate the correct urls for redirecting back between flows
  // For example between Login MFA and Settings
  forwardAdditionalHeaders: ["x-forwarded-host"],
})

/**
 * Stale host-only Ory cookies (NMEDUSA-106).
 *
 * Until Nov 2026 this proxy stored Kratos' cookies host-only on
 * accounts.nirah.nl; since then they live on COOKIE_DOMAIN. A browser that
 * visited before holds BOTH copies of e.g. `csrf_token_<hash>` and sends the
 * older one first, which Kratos reads: "A security violation was detected".
 *
 * For a cookie name that arrives twice, only the last copy is forwarded to
 * Kratos, and the response expires the host-only copy (a Set-Cookie without
 * Domain matches only that one).
 *
 * This lives here and not in a Next.js middleware: in Next 12.1 any
 * pages/_middleware.ts swallows the body of POSTs to this route, so sign-in
 * submitted nothing (the 2026-12-16 production regression).
 */
const ORY_COOKIE = /^(csrf_token_|ory_kratos_|ory_session_)/

function dedupeOryCookies(req: NextApiRequest): string[] {
  const raw = req.headers.cookie
  if (!raw) return []
  const parts = raw
    .split(";")
    .map((p) => p.trim())
    .filter(Boolean)
  const count = new Map<string, number>()
  for (const p of parts) {
    const name = p.split("=")[0]
    count.set(name, (count.get(name) || 0) + 1)
  }
  const dup = Array.from(count.entries())
    .filter(([name, n]) => n > 1 && ORY_COOKIE.test(name))
    .map(([name]) => name)
  if (dup.length === 0) return []

  const seen = new Map<string, number>()
  const kept = parts.filter((p) => {
    const name = p.split("=")[0]
    if (!dup.includes(name)) return true
    const i = (seen.get(name) || 0) + 1
    seen.set(name, i)
    return i === count.get(name)
  })
  req.headers.cookie = kept.join("; ")
  // The proxy forwards req.rawHeaders, not req.headers: rewrite it there too.
  for (let i = 0; i < req.rawHeaders.length; i += 2) {
    if (req.rawHeaders[i].toLowerCase() === "cookie") {
      req.rawHeaders[i + 1] = req.headers.cookie
    }
  }
  return dup.map(
    (name) =>
      `${name}=; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; Secure; SameSite=Lax`,
  )
}

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  const expire = dedupeOryCookies(req)
  if (expire.length > 0) {
    // The proxy sets its own Set-Cookie with res.setHeader at the end: add
    // ours to whatever it sets.
    const setHeader = res.setHeader.bind(res)
    res.setHeader = (name: string, value: any) => {
      if (name.toLowerCase() === "set-cookie") {
        const own = Array.isArray(value) ? value : value ? [String(value)] : []
        return setHeader(name, [...own, ...expire])
      }
      return setHeader(name, value)
    }
    setHeader("set-cookie", expire)
  }
  return proxy(req, res)
}
