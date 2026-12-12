import { projectName } from '../../fixtures/fixtures.mjs'
import { Key, expect, find, inPage, keys, textOf, waitUntil } from '../../support/harness.mjs'
import { host } from '../../support/driver.mjs'

// Hilfen der Fälle zu Feldern und Anordnungen (14-datei-neben-vollbild bis 14f-zurueck-und-vor).

/** Die Dateisuche öffnet ihre Treffer in der Anordnung. */
export async function openInWorkspace(name) {
  await host.menu.click(['Datei', 'Datei suchen …'], { window: projectName })
  const search = find('dialog.file-search')
  await expect(find('input', search)).toBeFocused()
  await keys(name)
  await waitUntil(async () => (await textOf(search)).includes(name))
  await keys(Key.Enter)
  await expect(search).not.toBeVisible()
}

export async function watchResizeError() {
  await inPage(() => {
    window.addEventListener('error', ({ message }) => {
      if (message === 'ResizeObserver loop completed with undelivered notifications.')
        document.body.dataset.resizeObserverError = message
    })
  })
}

export async function expectNoResizeError() {
  const error = await inPage(async () => {
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    return document.body.dataset.resizeObserverError
  })
  expect(error).toBeUndefined()
}
