import * as React from "react"
import {
  ThemeProvider as NextThemesProvider,
  useTheme,
  type ThemeProviderProps,
} from "next-themes"

export function ThemeProvider({ children, ...props }: ThemeProviderProps) {
  return (
    <NextThemesProvider {...props}>
      <BrowserBarColor />
      {children}
    </NextThemesProvider>
  )
}

/** Same values as `--background` in index.css. */
const BACKGROUND = { light: "#f0f4f9", dark: "#131314" }

/** index.html colours the phone's status bar by the system's theme. This one
 *  makes it follow the theme picked in the app, which can be the other. */
function BrowserBarColor() {
  const { resolvedTheme } = useTheme()
  React.useEffect(() => {
    const color = resolvedTheme === "dark" ? BACKGROUND.dark : BACKGROUND.light
    for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
      meta.setAttribute("content", color)
    }
  }, [resolvedTheme])
  return null
}
