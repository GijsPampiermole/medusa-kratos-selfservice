import { UiNode, UiNodeInputAttributes } from "@ory/client"

/**
 * An invisible copy of the form's main (email/password) submit button,
 * rendered as the very first submit button in the form.
 *
 * When someone presses Enter in a text field, the browser submits the form
 * as if its *first* submit button had been clicked. On login and
 * registration the social sign-in tiles come first, so Enter used to send
 * people to GitHub's OAuth page instead of signing them in. Placing this
 * copy first makes Enter submit the credentials; clicking the SSO tiles
 * still works exactly as before.
 */
export function DefaultSubmit({
  node,
  disabled,
}: {
  node?: UiNode
  disabled: boolean
}) {
  if (!node) return null
  const attrs = node.attributes as UiNodeInputAttributes

  return (
    <button
      type="submit"
      name={attrs.name}
      value={attrs.value || ""}
      disabled={attrs.disabled || disabled}
      tabIndex={-1}
      aria-hidden="true"
      style={{
        position: "absolute",
        width: 1,
        height: 1,
        padding: 0,
        margin: -1,
        overflow: "hidden",
        clip: "rect(0 0 0 0)",
        whiteSpace: "nowrap",
        border: 0,
      }}
    />
  )
}
