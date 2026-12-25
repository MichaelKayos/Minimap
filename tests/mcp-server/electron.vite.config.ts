import { resolve } from 'node:path'
import { defineConfig } from 'electron-vite'

/**
 * Nur das Hauptbündel der App (`src/main/index.ts`), wie `npm run build` es baut, ohne Preload und Oberfläche: für
 * den Test des Startschalters der MCP-Prozesse (`tests/unit/main/app/mcp-server-mode.platform.test.ts`).
 */
export default defineConfig({
  main: {
    build: {
      rollupOptions: { input: { index: resolve(import.meta.dirname, '../../src/main/index.ts') } }
    }
  }
})
