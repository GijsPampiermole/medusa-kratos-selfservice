import "../styles/globals.css"
import type { AppProps } from "next/app"
import { ToastContainer, TypeOptions } from "react-toastify"
import "react-toastify/dist/ReactToastify.css"

import { ErrorBoundary } from "../pkg/ui/ErrorBoundary"
import { KIcon } from "../pkg/ui/KIcon"

// Notices (react-toastify) drawn like the in-card alerts (.kalert): the
// library's own skin (white card, coloured progress bar) is replaced by the
// .ktoast rules in styles/kratos.css. NMEDUSA-107.
const toastIcon = ({ type }: { type: TypeOptions }) => {
  if (type === "error")
    return <KIcon name="alert" size={17} color="var(--crit)" />
  if (type === "success")
    return <KIcon name="checkCircle" size={17} color="var(--accent-hi)" />
  return <KIcon name="info" size={17} color="var(--cool)" />
}

const ToastClose = ({ closeToast }: { closeToast: () => void }) => (
  <button
    type="button"
    className="ktoast-close"
    onClick={closeToast}
    aria-label="Dismiss"
  >
    <KIcon name="x" size={13} />
  </button>
)

function MyApp({ Component, pageProps }: AppProps) {
  return (
    <div
      data-testid="app-react"
      style={{ flex: 1, display: "flex", flexDirection: "column" }}
    >
      <ErrorBoundary>
        <Component {...pageProps} />
      </ErrorBoundary>
      <ToastContainer
        position="top-center"
        autoClose={6000}
        hideProgressBar
        limit={3}
        icon={toastIcon}
        closeButton={ToastClose}
        toastClassName={(ctx) => `ktoast ktoast-${ctx?.type ?? "default"}`}
        bodyClassName="ktoast-body"
      />
    </div>
  )
}

export default MyApp
