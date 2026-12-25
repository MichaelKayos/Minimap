// Die Rückfrage der App beim Beenden (app-rahmen/27), beantwortet für das Gerüst; aus harness.mjs herausgezogen.

/**
 * Laufen beim Beenden noch Sessions, fragt die App, was mit ihnen geschieht
 * (app-rahmen/27). Der Test antwortet „Im Hintergrund weiterlaufen lassen“ wie
 * zuvor das harte Ende: Nichts wird beendet, nichts wartet. Im Fenster klickt ein
 * Beobachter den Knopf, sobald der Dialog erscheint; die Meldung des Systems
 * (nur ohne bereites Fenster) antwortet ohne Fenster mit dem ersten Knopf.
 * @param {import('@playwright/test').ElectronApplication} app
 */
export async function answerQuitQuestion(app) {
  const armed = Promise.all([
    app.evaluate(() => {
      globalThis.__minimapHost.dialog.message = () => Promise.resolve(0)
    }),
    ...app
      .windows()
      .filter((open) => !open.isClosed())
      .map((open) =>
        open.evaluate(() => {
          const keep = () => document.querySelector('dialog.quit-question[open] button.keep')?.click()
          new MutationObserver(keep).observe(document.documentElement, {
            subtree: true,
            childList: true,
            attributes: true,
            attributeFilter: ['open']
          })
          keep()
        })
      )
  ])
  // Ein Fenster, das gerade schließt oder hängt, hält das Beenden nicht auf.
  await Promise.race([armed.catch(() => {}), new Promise((done) => setTimeout(done, 2_000))])
}
