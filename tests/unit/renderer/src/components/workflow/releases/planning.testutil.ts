/** Die Planungsfläche mit offenen Bahnen, dazu Handgriffe an Backlog, Karten und Menü. */
import { flushPromises, type DOMWrapper } from '@vue/test-utils'
import type { ReleaseChange, ReleaseFile } from '@src/shared/releases/change'
import type { Language } from '@src/shared/i18n'
import { useReleasePlanningStore } from '@src/renderer/src/stores/release-planning'
import { openReleases } from './releases.testutil'

export async function openPlanning(files: readonly ReleaseFile[], options: { language?: Language } = {}) {
  const view = await openReleases(files, options)
  const { wrapper } = view
  const rows = () => wrapper.findAll('.backlog-row')
  const row = (title: string) => rows().find((one) => one.get('.title').text() === title)!
  const lanes = () => wrapper.findAll('.release-lane')
  /** Öffnet das Menü ⋯ einer Zeile oder Karte und nennt seine Einträge. */
  const menuWords = async (item: Pick<DOMWrapper<Element>, 'get'>): Promise<string[]> => {
    await item.get('.plan-more').trigger('click')
    await flushPromises()
    return wrapper.findAll('[role="menuitem"]').map((one) => one.text())
  }
  const choose = async (word: string): Promise<void> => {
    await wrapper
      .findAll('[role="menuitem"]')
      .find((one) => one.text() === word)!
      .trigger('click')
    await flushPromises()
  }
  return {
    ...view,
    row,
    titles: () => rows().map((one) => one.get('.title').text()),
    expand: (title: string) => row(title).get('button.fold').trigger('click'),
    lane: (at: number) => lanes()[at]!,
    /** Die Texte der Karten je Bahn. */
    cards: (): string[][] => lanes().map((lane) => lane.findAll('.scope-card').map((card) => card.text())),
    /** Was „Speichern …“ schriebe. */
    planned: (): readonly ReleaseChange[] => useReleasePlanningStore().changes,
    menuWords,
    choose
  }
}
