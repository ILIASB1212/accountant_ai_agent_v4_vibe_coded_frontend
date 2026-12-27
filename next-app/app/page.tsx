import localFont from "next/font/local"
import { Landing } from "@/components/landing/landing"

const geist = localFont({
  src: "../components/landing/fonts/geist-latin.woff2",
  weight: "100 900",
  variable: "--landing-sans",
  display: "swap",
})
const mono = localFont({
  src: "../components/landing/fonts/geist-mono-latin.woff2",
  weight: "100 900",
  variable: "--landing-mono",
  display: "swap",
})
const arabic = localFont({
  src: "../components/landing/fonts/noto-sans-arabic.ttf",
  weight: "100 900",
  variable: "--landing-arabic",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
})

export default function Page() {
  return (
    <Landing fonts={`${geist.variable} ${mono.variable} ${arabic.variable}`} />
  )
}
