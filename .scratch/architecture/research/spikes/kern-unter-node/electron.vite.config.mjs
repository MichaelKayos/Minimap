// Spike „Kern unter reinem Node“: baut nur den Hauptprozess, unverändert, nach dist/spike-kern-unter-node/out.
// Aufruf: siehe run.mjs. Kein Teil der App.
import { resolve } from 'node:path'
import { defineConfig } from 'electron-vite'

const root = process.cwd()

/**
 * Nur mit SPIKE_DOOR=1: hebt im Bau des Spikes den einen Schalter auf, der ohne Fenster die lokale Tür abschaltet
 * (`src/main/app/compose.ts`). Der Quelltext bleibt unberührt; ohne die Variable ist der Bau unverändert.
 */
const withDoor = {
  name: 'spike-tuer-ohne-fenster',
  transform(code, id) {
    if (process.env.SPIKE_DOOR !== '1' || !id.replaceAll('\\', '/').endsWith('src/main/app/compose.ts')) return
    const before = 'const door = headless ? undefined : {'
    if (!code.includes(before)) throw new Error('Spike: Die Stelle der Tür in compose.ts hat sich geändert.')
    return code.replace(before, 'const door = {')
  }
}

export default defineConfig({
  main: {
    plugins: [withDoor],
    build: {
      rollupOptions: {
        input: {
          index: resolve(root, 'src/main/index.ts'),
          'extension-host': resolve(root, 'src/extension-host/index.ts'),
          // Der Einstieg des Spikes: `composeHeadless` ohne die Vorprüfung des Befehls.
          spike: resolve(import.meta.dirname, 'entry.ts')
        }
      }
    }
  }
})
