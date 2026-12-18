// E2E-Einstieg der zweiten Stufe (Ticket 18): derselbe Zusammenbau wie in
// src/main/index.ts, mit den echten Bausteinen. Ersetzt ist nur `claude` selbst,
// durch das nachgebaute in tests/fake-claude, das im PATH liegt. Dialoge und
// Shell sind die echten, aber für den Treiber ersetzbar (architecture/47).
// Das Profil muss vor app.whenReady() gesetzt sein.
import './profile'
import { observableBrowserHost } from './browser-host'
import { compose } from '../../../src/main/app/compose'
import { hostParts, hostShell } from '../../../src/main/app/host-parts'
import { replaceableSystemHost } from '../../fakes/system-host'

const parts = hostParts()
compose(
  {
    ...parts,
    browserHost: observableBrowserHost(parts.browserHost),
    logged: (log) => ({ ...parts.logged(log), ...replaceableSystemHost(log) }),
    // Ohne Tray schließt Schließen wie bisher (Ticket 81); darauf baut das Schließen der Fenster in den Fällen.
    appTray: () => undefined
  },
  hostShell
)
