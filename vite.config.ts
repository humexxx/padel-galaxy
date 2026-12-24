import { defineConfig, type Plugin } from "vite"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"
import { execSync } from "node:child_process"
import { readFileSync } from "node:fs"
import path from "node:path"

/**
 * Build stamp, resolved from git at build time and frozen into the bundle.
 *
 * The build number is `git rev-list --count HEAD` — it increments on its own
 * with every commit, so there's nothing to remember to bump, and unlike a
 * bare commit hash you can tell at a glance which of two builds is newer.
 */
function git(args: string, fallback: string): string {
  try {
    return execSync(`git ${args}`, {
      stdio: ["ignore", "pipe", "ignore"],
    })
      .toString()
      .trim()
  } catch {
    // Shallow clone, no git, or a tarball build — a stamp is never worth
    // failing a build over.
    return fallback
  }
}

const pkg = JSON.parse(readFileSync("./package.json", "utf8")) as {
  version: string
}
// Uncommitted changes mean the stamp doesn't identify a real commit; say so
// rather than pointing at a tree that isn't what's running.
const dirty = git("status --porcelain", "") !== ""

/**
 * Moves the stylesheet from the head to the end of the body. In the head it
 * holds the first paint until it arrives, and the start screen doesn't need
 * it. The app does, and waits for it itself (src/styles-ready.ts).
 */
const stylesheetAfterSplash: Plugin = {
  name: "stylesheet-after-splash",
  transformIndexHtml: {
    order: "post",
    handler(html) {
      const link = html.match(/ *<link rel="stylesheet"[^>]*>\n/)?.[0]
      return link ? html.replace(link, "").replace("  </body>", `${link}  </body>`) : html
    },
  },
}

export default defineConfig(({ command }) => ({
  plugins: [react(), tailwindcss(), stylesheetAfterSplash],
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __APP_BUILD__: JSON.stringify(git("rev-list --count HEAD", "0")),
    __APP_COMMIT__: JSON.stringify(
      git("rev-parse --short HEAD", "unknown") + (dirty ? "-dirty" : ""),
    ),
    __APP_BUILT_AT__: JSON.stringify(new Date().toISOString()),
  },
  resolve: {
    alias: [
      { find: "@", replacement: path.resolve(__dirname, "./src") },
      // react-router's package exports only point at its development build
      // (dev warnings, the "Hey developer" error page). Ship the production
      // one.
      ...(command === "build"
        ? [
            {
              find: /^react-router$/,
              replacement: path.resolve(
                __dirname,
                "node_modules/react-router/dist/production/index.mjs",
              ),
            },
          ]
        : []),
    ],
  },
  build: {
    // One stylesheet. A page with a small one of its own would leave a blank
    // screen, between the start screen and the page, until that one arrives.
    cssCodeSplit: false,
    // Fonts always as files: inlined, the small ones (scripts nobody here
    // reads) would travel inside the CSS that every visit waits for.
    assetsInlineLimit: (file) => (file.endsWith(".woff2") ? false : undefined),
    rolldownOptions: {
      output: {
        // Vendor code that every signed-in page loads gets its own files,
        // so a deploy that only touches app code doesn't make returning
        // users re-download Firebase and React.
        codeSplitting: {
          groups: [
            { name: "firebase", test: /node_modules[\\/](@firebase|firebase)[\\/]/ },
            {
              name: "react",
              test: /node_modules[\\/](react|react-dom|react-router|scheduler)[\\/]/,
            },
          ],
        },
      },
    },
  },
  server: {
    port: 3000,
  },
}))
