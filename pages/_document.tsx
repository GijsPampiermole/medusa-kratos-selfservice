import { Html, Head, Main, NextScript } from "next/document"

// Set the theme before the first paint (stored choice, else the device's),
// so a light-mode device doesn't flash the dark page first. KChrome keeps it
// in sync afterwards.
const themeScript = `try{var t=localStorage.getItem("kratos_theme");if(t!=="dark"&&t!=="light"){t=window.matchMedia&&window.matchMedia("(prefers-color-scheme: light)").matches?"light":"dark"}document.documentElement.setAttribute("data-theme",t)}catch(e){}`

export default function Document() {
  return (
    <Html data-theme="dark" lang="en">
      <Head>
        <link
          rel="preload"
          href="/fonts/SNPro-Regular.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </Head>
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  )
}
