// Festes Fenstermaß der E2E-Suite (technik/191): `launch` in `harness.mjs` setzt es für jede App.

/** Das Maß der Fenster in der CI (technik/191); lokal unter xvfb wäre es größer. */
const windowSize = { width: 1024, height: 684 }

/**
 * Setzt jedes Fenster der App gleich beim Anlegen auf `windowSize`, auch die schon offenen.
 * Im Hauptprozess, damit kein Fall ein Fenster in anderer Größe sieht; was ein Fall danach
 * selbst setzt, bleibt.
 */
export async function fixWindowSize(app) {
  await app.evaluate(({ app: electron, BrowserWindow }, { width, height }) => {
    const fix = (window) => window.setSize(width, height)
    BrowserWindow.getAllWindows().forEach(fix)
    electron.on('browser-window-created', (_event, window) => fix(window))
  }, windowSize)
}
