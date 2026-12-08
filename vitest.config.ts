import { fileURLToPath } from 'node:url'
import vue from '@vitejs/plugin-vue'
import type { Plugin } from 'vite'
import { configDefaults, defineConfig } from 'vitest/config'

const realApi = fileURLToPath(new URL('./src/renderer/src/app/api.ts', import.meta.url))
const fakeApi = fileURLToPath(new URL('./tests/unit/api-module.ts', import.meta.url))

/** Statt `window.minimap` die Fake-API aus `tests/unit/fake-api.ts`, für jeden Import von `app/api`. */
function fakeApiModule(): Plugin {
  return {
    name: 'minimap-fake-api',
    enforce: 'pre',
    async resolveId(source, importer, options) {
      if (!source.endsWith('api')) return null
      const resolved = await this.resolve(source, importer, { ...options, skipSelf: true })
      return normalize(resolved?.id ?? '') === normalize(realApi) ? fakeApi : null
    }
  }
}

const normalize = (path: string): string => path.replaceAll('\\', '/').toLowerCase()

// Worktrees anderer Sessions liegen im Projektordner und haben eigene Tests.
const exclude = [...configDefaults.exclude, '.claude/worktrees/**']

export default defineConfig({
  test: {
    // Am Ende: welche Tests übersprungen wurden und warum.
    reporters: ['default', './tests/skipped-reporter.ts'],
    projects: [
      {
        // Hauptprozess, Preload, gemeinsamer Code und Testhilfen: ohne DOM.
        test: {
          name: 'node',
          environment: 'node',
          include: ['src/{main,preload,shared}/**/*.test.ts', 'tests/**/*.test.ts'],
          exclude
        }
      },
      {
        // Oberfläche: Stores, Logik und Komponenten in happy-dom (ADR 0010).
        plugins: [vue(), fakeApiModule()],
        define: { __MINIMAP_E2E__: 'false' },
        test: {
          name: 'dom',
          environment: 'happy-dom',
          // Je Worker einmal happy-dom statt je Datei; jede Datei bleibt in
          // ihrem eigenen VM-Kontext getrennt (ADR 0010).
          pool: 'vmThreads',
          include: ['src/renderer/**/*.test.ts'],
          exclude,
          setupFiles: ['./tests/unit/setup-dom.ts']
        }
      }
    ]
  }
})
