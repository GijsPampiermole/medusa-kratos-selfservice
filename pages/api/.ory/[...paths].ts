// @ory/integrations offers a package for integrating with NextJS.
import { config, createApiHandler } from "@ory/integrations/next-edge"

// We need to export the config.
export { config }

// And create the Ory Cloud API "bridge".
export default createApiHandler({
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
  // host-only copies it left behind are what middleware.ts cleans up.
  forceCookieDomain: process.env.COOKIE_DOMAIN || undefined,
  // we require this since we are proxying the Ory requests through nextjs
  // Ory needs to know about our host to generate the correct urls for redirecting back between flows
  // For example between Login MFA and Settings
  forwardAdditionalHeaders: ["x-forwarded-host"],
})
