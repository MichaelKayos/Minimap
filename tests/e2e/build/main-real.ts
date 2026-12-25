// E2E-Einstieg der zweiten Stufe (Ticket 18): derselbe Zusammenbau wie in
// src/main/index.ts, mit den echten Bausteinen. Ersetzt ist nur `claude` selbst,
// durch das nachgebaute in tests/fake-claude, das im PATH liegt. Dialoge und
// Shell sind die echten, aber für den Treiber ersetzbar (architecture/47).
// Das Profil muss vor app.whenReady() gesetzt sein.
import './profile'
import { observableBrowserHost } from './browser-host'
import { isolatedRemote } from './remote-host'
import { compose } from '../../../src/main/app/compose'
import { hostParts, hostShell } from '../../../src/main/app/host-parts'
import { replaceableSystemHost } from '../../fakes/system-host'

const parts = hostParts()
compose(
  {
    ...parts,
    // Nie die Fernsteuerung des Nutzers: Sie hätte denselben Port und dieselben Kopplungen (`remote-host.ts`).
    native: { ...parts.native, remote: isolatedRemote },
    browserHost: observableBrowserHost(parts.browserHost),
    // Kein Ollama, wie ohne `MINIMAP_E2E_OLLAMA` in main.ts (G24): Die echten Teile fänden je nach Rechner ein
    // echtes Ollama an `127.0.0.1:11434`. Ohne Probe gilt es als „nicht installiert“.
    // Die Programmsuche (cli-aufrufe/07) geht durch: Gemini findet `agy` wie in der App.
    logged: (log, environment, appFiles, _settings, _localTools, _prompts, locate) => {
      const { ollama: _probe, ...services } = parts.logged(
        log,
        environment,
        appFiles,
        undefined,
        undefined,
        undefined,
        locate
      )
      const additionalProviders = (services.additionalProviders ?? []).filter((item) => item.instanceId !== 'ollama')
      return { ...services, additionalProviders, ...replaceableSystemHost(log) }
    },
    // Ohne Tray schließt Schließen wie bisher (Ticket 81); darauf baut das Schließen der Fenster in den Fällen.
    appTray: () => undefined
  },
  hostShell
)
