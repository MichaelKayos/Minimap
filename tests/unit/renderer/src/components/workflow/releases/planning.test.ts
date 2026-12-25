/** Die Planungsfläche (releases/07): Backlog, Menü, Ziehen und die gesammelten Züge. */
import { flushPromises, type DOMWrapper } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import type { ScopeEntry } from '@src/shared/releases/model'
import { readFile, releaseFile } from '@tests/unit/release-builders'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useWorkflowNavigationStore } from '@src/renderer/src/stores/workflow-navigation'
import { openPlanning } from './planning.testutil'

const epic: ScopeEntry = { kind: 'epic', id: 'launch' }
const farm: ScopeEntry = { kind: 'feature', id: 'farm' }
const ticket: ScopeEntry = { kind: 'ticket', id: 'farm/02' }
const first = (...scope: ScopeEntry[]) => releaseFile({ version: '0.1.0', scope })
const second = (...scope: ScopeEntry[]) => releaseFile({ version: '0.2.0', scope })

type Dragged = Pick<DOMWrapper<Element>, 'element' | 'trigger'>

/** Zieht eine Karte auf eine Fläche; gibt zurück, ob die Fläche sie nahm. */
async function dragTo(card: Dragged, target: Dragged): Promise<boolean> {
  const data = new Map<string, string>()
  const dataTransfer = {
    setData: (type: string, value: string) => data.set(type, value),
    get types() {
      return [...data.keys()]
    }
  }
  await card.trigger('dragstart', { dataTransfer })
  await new Promise((done) => requestAnimationFrame(done))
  await flushPromises()
  const over = new Event('dragover', { bubbles: true, cancelable: true })
  target.element.dispatchEvent(Object.assign(over, { dataTransfer }))
  await flushPromises()
  await target.trigger('drop', { dataTransfer })
  await card.trigger('dragend', { dataTransfer })
  await flushPromises()
  return over.defaultPrevented
}

describe('Backlog', () => {
  it('zeigt Epic, Feature und Ticket mit Fortschritt oder Zustand als Wort und der Version ihres Releases', async () => {
    const { row, expand } = await openPlanning([first(ticket), second(farm)])
    await expand('Launch')
    await expand('Farm')
    expect(row('Launch').text()).toMatch(/Launch.*2 von 4 Tickets erledigt · 2 verworfen$/s)
    expect(row('Farm').text()).toMatch(/1 von 2 Tickets erledigt.*0\.2\.0$/s)
    expect(row('Tiere').text()).toMatch(/#02.*blockiert.*0\.1\.0 \+1$/s)
    expect(row('Felder').text()).toMatch(/erledigt.*0\.2\.0$/s)
  })

  it('nennt die Version an einem eingeplanten Epic und an allem darunter', async () => {
    const { row, expand } = await openPlanning([first(epic)])
    await expand('Launch')
    expect(row('Launch').get('.version').text()).toBe('0.1.0')
    expect(row('Updates').get('.version').text()).toBe('0.1.0')
  })

  it('zeigt mit „nicht eingeplant“ nur, was in keinem offenen Release steht', async () => {
    const { titles, expand, button } = await openPlanning([first(farm), second()])
    await expand('Launch')
    expect(titles()).toEqual(['Launch', 'Farm', 'Updates'])
    const filter = button('nicht eingeplant')!
    await filter.trigger('click')
    expect(filter.attributes('aria-pressed')).toBe('true')
    expect(titles()).toEqual(['Launch', 'Updates'])
  })

  it('nennt, wenn die Suche nichts findet oder alles eingeplant ist', async () => {
    const { wrapper, button, textOf } = await openPlanning([first(epic)])
    await button('nicht eingeplant')!.trigger('click')
    expect(textOf('.tree')).toBe('Alles eingeplant')
    await wrapper.get('.release-backlog input').setValue('nirgends')
    expect(textOf('.tree')).toBe('Nichts gefunden')
  })
})

describe('Einplanen aus dem Backlog', () => {
  const kinds: [string, string[], ScopeEntry][] = [
    ['Launch', [], epic],
    ['Farm', ['Launch'], farm],
    ['Tiere', ['Launch', 'Farm'], ticket]
  ]

  it.each(kinds)('nimmt %s über das Menü ⋯ in den Umfang', async (title, parents, entry) => {
    const { row, expand, choose, menuWords, cards, planned } = await openPlanning([first(), second()])
    for (const parent of parents) await expand(parent)
    expect(await menuWords(row(title))).toEqual(['Einplanen in 0.1.0', 'Einplanen in 0.2.0'])
    await choose('Einplanen in 0.2.0')
    expect(cards()).toEqual([[], [expect.stringContaining(title)]])
    expect(planned()).toEqual([{ fileName: '0.2.0.md', hash: 'h-0.2.0.md', fields: { scope: [entry] } }])
  })

  it.each(kinds)('nimmt %s durch Ziehen auf eine Bahn in den Umfang', async (title, parents, entry) => {
    const { row, expand, lane, planned } = await openPlanning([first(), second()])
    for (const parent of parents) await expand(parent)
    expect(await dragTo(row(title), lane(0))).toBe(true)
    expect(planned()).toEqual([{ fileName: '0.1.0.md', hash: 'h-0.1.0.md', fields: { scope: [entry] } }])
  })

  it('geht mit der Tastatur: Der Fokus liegt im Menü und kehrt zum Knopf zurück', async () => {
    const { row, menuWords, choose } = await openPlanning([first(), second()])
    await menuWords(row('Launch'))
    expect(document.activeElement?.textContent).toBe('Einplanen in 0.1.0')
    await choose('Einplanen in 0.1.0')
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Aktionen für Launch')
  })

  it('setzt den Fokus auf den Filter, wenn es für die Zeile kein Ziel mehr gibt', async () => {
    const { row, menuWords, choose, button } = await openPlanning([first()])
    await menuWords(row('Launch'))
    await choose('Einplanen in 0.1.0')
    expect(document.activeElement).toBe(button('nicht eingeplant')!.element)
  })

  it('setzt den Fokus auf den Filter, wenn die Zeile dadurch verschwindet', async () => {
    const { row, menuWords, choose, button } = await openPlanning([first()])
    await button('nicht eingeplant')!.trigger('click')
    await menuWords(row('Launch'))
    await choose('Einplanen in 0.1.0')
    expect(document.activeElement).toBe(button('nicht eingeplant')!.element)
  })

  it('bietet ein Release, das den Eintrag schon hat, nicht noch einmal an und nimmt ihn dort nicht', async () => {
    const { row, expand, lane, menuWords, planned } = await openPlanning([first(farm), second()])
    await expand('Launch')
    expect(await menuWords(row('Farm'))).toEqual(['Einplanen in 0.2.0'])
    expect(await dragTo(row('Farm'), lane(0))).toBe(false)
    expect(planned()).toEqual([])
  })

  it('hat für ungültige, veröffentlichte und abgesagte Releases weder Menüeintrag noch Bahn', async () => {
    const { row, wrapper } = await openPlanning([
      readFile('0.1.0.md', 'version: "0.1'),
      releaseFile({ version: '0.2.0', status: 'released', releaseDate: '2026-12-01' }),
      releaseFile({ version: '0.3.0', status: 'cancelled' })
    ])
    expect(wrapper.find('.release-lane').exists()).toBe(false)
    expect(row('Launch').get('.plan-more').attributes('disabled')).toBeDefined()
    expect(row('Launch').attributes('draggable')).toBe('false')
    expect(await dragTo(row('Launch'), wrapper.get('.invalid-releases'))).toBe(false)
  })
})

describe('Umplanen', () => {
  it('zieht eine Karte in ein anderes Release und verschiebt sie damit', async () => {
    const { lane, cards, planned } = await openPlanning([first(farm), second()])
    expect(await dragTo(lane(0).get('.scope-card'), lane(1))).toBe(true)
    expect(cards()).toEqual([[], [expect.stringMatching(/Farm.*ungespeichert/s)]])
    // Erst das Release, das aufnimmt (Festlegung 8).
    expect(planned().map(({ fileName, fields }) => [fileName, fields.scope])).toEqual([
      ['0.2.0.md', [farm]],
      ['0.1.0.md', []]
    ])
  })

  it('bietet im Menü Verschieben, Auch-Einplanen und Herausnehmen; „Auch in“ lässt sie in beiden', async () => {
    const { lane, menuWords, choose, cards, textOf } = await openPlanning([first(ticket), second()])
    expect(await menuWords(lane(0).get('.scope-card'))).toEqual([
      'Nach 0.2.0 verschieben',
      'Auch in 0.2.0 einplanen',
      'Aus dem Release nehmen'
    ])
    await choose('Auch in 0.2.0 einplanen')
    expect(cards().map((one) => one.length)).toEqual([1, 1])
    expect(textOf('.scope-card')).toContain('in 2 Releases')
  })

  it('nimmt eine Karte über das Menü heraus, auch „nicht gefunden“; der Fokus geht zur Version der Bahn', async () => {
    const { lane, menuWords, choose, cards } = await openPlanning([first({ kind: 'feature', id: 'weg' }), second()])
    expect(await menuWords(lane(0).get('.scope-card'))).toEqual(['Aus dem Release nehmen'])
    await choose('Aus dem Release nehmen')
    expect(cards()).toEqual([[], []])
    expect(document.activeElement).toBe(lane(0).get('.version').element)
  })

  it('nimmt eine Karte heraus, wenn man sie zurück in den Backlog zieht', async () => {
    const { wrapper, lane, planned } = await openPlanning([first(farm)])
    expect(await dragTo(lane(0).get('.scope-card'), wrapper.get('.release-backlog'))).toBe(true)
    expect(planned()).toEqual([{ fileName: '0.1.0.md', hash: 'h-0.1.0.md', fields: { scope: [] } }])
  })
})

describe('Gesammelte Züge', () => {
  it('schreibt nach drei Zügen nichts, nennt „3 Änderungen“, und „Verwerfen“ stellt den gelesenen Stand her', async () => {
    const { api, lane, row, expand, menuWords, choose, cards, textOf, button, wrapper } = await openPlanning([
      first(farm),
      second()
    ])
    const [save, preview] = [vi.spyOn(api.releases, 'save'), vi.spyOn(api.releases, 'preview')]
    const before = cards()
    await expand('Launch')
    await menuWords(row('Launch'))
    await choose('Einplanen in 0.2.0')
    await menuWords(row('Updates'))
    await choose('Einplanen in 0.1.0')
    await dragTo(lane(0).get('.scope-card'), lane(1))
    expect(textOf('.pending-changes')).toMatch(/^3 Änderungen ?2 Dateien/)
    expect(save).not.toHaveBeenCalled()
    expect(preview).not.toHaveBeenCalled()
    await button('Verwerfen')!.trigger('click')
    expect(cards()).toEqual(before)
    expect(textOf('.pending-changes')).toBe('')
    expect(wrapper.find('.pending-changes button').exists()).toBe(false)
  })

  it('gibt den Fokus nach „Verwerfen“ an die Überschrift, weil der Knopf verschwindet', async () => {
    const { lane, button, wrapper } = await openPlanning([first(farm), second()])
    await dragTo(lane(0).get('.scope-card'), lane(1))
    button('Verwerfen')!.element.focus()
    await button('Verwerfen')!.trigger('click')
    expect(document.activeElement).toBe(wrapper.get('#features-title').element)
  })

  it('hat die Statuszeile schon vor dem ersten Zug, damit ihn ein Screenreader ansagt', async () => {
    const { wrapper, lane } = await openPlanning([first(farm), second()])
    const status = wrapper.get('.pending-changes [role="status"]')
    expect(status.text()).toBe('')
    await dragTo(lane(0).get('.scope-card'), lane(1))
    expect(wrapper.get('.pending-changes [role="status"]').element).toBe(status.element)
    expect(status.text()).toContain('2 Dateien')
  })

  it('sperrt „Speichern …“ und nennt die Datei, solange ein Zug an einer ungültigen hängt', async () => {
    const { send, lane, textOf, button } = await openPlanning([first(farm), second()])
    await dragTo(lane(0).get('.scope-card'), lane(1))
    await send([first(farm), readFile('0.2.0.md', 'version: "0.2')])
    expect(textOf('.pending-changes')).toContain('0.2.0.md: Frontmatter nicht lesbar')
    expect(button('Speichern …')?.attributes('disabled')).toBeDefined()
    await send([first(farm), second()])
    expect(textOf('.pending-changes')).not.toContain('nicht lesbar')
    expect(button('Speichern …')?.attributes('disabled')).toBeUndefined()
  })

  it('behält die Züge beim Wechsel der Ansicht, nicht beim Wechsel der Umgebung', async () => {
    const { row, menuWords, choose, planned, send } = await openPlanning([first()])
    await menuWords(row('Launch'))
    await choose('Einplanen in 0.1.0')
    useWorkflowNavigationStore().showFeatures()
    await flushPromises()
    useWorkflowNavigationStore().showReleases()
    await flushPromises()
    await send([first()])
    expect(planned()).toHaveLength(1)
    useEnvironmentStore().environment = { name: 'Neu', path: '/neu' } as never
    await flushPromises()
    await send([first()])
    expect(planned()).toEqual([])
  })
})
