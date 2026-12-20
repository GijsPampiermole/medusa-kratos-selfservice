import { LoginFlow, UpdateVerificationFlowBody } from "@ory/client"
import { NextRouter } from "next/router"

import ory from "./sdk"

// Kratos answers a login of an account whose email is not verified yet
// (login.after hook require_verified_address) with this message:
// "Account not active yet. Did you forget to verify your email address?"
export const ACCOUNT_NOT_ACTIVE = 4000010

export const isAccountNotActive = (flow?: LoginFlow) =>
  !!flow &&
  [
    ...(flow.ui?.messages ?? []),
    ...(flow.ui?.nodes ?? []).flatMap((n) => n.messages ?? []),
  ].some((m) => m.id === ACCOUNT_NOT_ACTIVE)

/**
 * Sends an account that is not active yet to the verify page. A verification
 * flow is started and a fresh code is mailed to the address the person just
 * typed, so the page opens on the code boxes. After verifying they come back
 * to this login (with the OAuth2 login_challenge, when there is one) to sign
 * in. Returns false when that couldn't be done; the caller then shows the
 * login with Kratos's own message as before.
 */
export async function sendToVerification(
  router: NextRouter,
  email: string | undefined,
  loginChallenge?: string,
): Promise<boolean> {
  const back = new URL("/login", window.location.origin)
  if (loginChallenge) back.searchParams.set("login_challenge", loginChallenge)
  const returnTo = back.toString()

  try {
    const { data: flow } = await ory.createBrowserVerificationFlow({
      returnTo,
    })
    if (email) {
      const csrf = flow.ui.nodes
        .map((n) => n.attributes as { name?: string; value?: string })
        .find((a) => a.name === "csrf_token")?.value
      await ory
        .updateVerificationFlow({
          flow: flow.id,
          updateVerificationFlowBody: {
            method: "code",
            email,
            csrf_token: csrf,
            // The bundled SDK types only know method "link"; Kratos runs "code".
          } as unknown as UpdateVerificationFlowBody,
        })
        // A 400 still leaves a usable flow (the person can type the email
        // again on the verify page), so it isn't a reason to stay here.
        .catch(() => undefined)
    }
    await router.push(`/verification?flow=${flow.id}`)
    return true
  } catch {
    return false
  }
}
