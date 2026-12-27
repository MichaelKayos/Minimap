import { useLeaveGuardsStore } from '@src/renderer/src/stores/leave-guards'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useOpenFile } from '@src/renderer/src/composables/use-open-file'
import { useDrawerStore } from '@src/renderer/src/stores/drawer'
import { useExplorerStore } from '@src/renderer/src/stores/explorer'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewTabsStore } from '@src/renderer/src/stores/view-tabs'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'

/** Das Feld der Datei im DOM, wie `LayoutArea.vue` es zeichnet: eine Vorschau mit Editor. */
function paneElement(pane: string): { body: HTMLElement; field: HTMLTextAreaElement } {
  const element = document.createElement('div')
  element.setAttribute('data-pane', pane)
  element.innerHTML = '<div class="file-preview"><div class="body" tabindex="0"><textarea></textarea></div></div>'
  document.body.append(element)
  return { body: element.querySelector('.body')!, field: element.querySelector('textarea')! }
}

/** Zeichnet das Feld, sobald `showFile` es angelegt hat; `before` läuft davor im DOM (etwa der Sprung der Vorschau). */
function drawPaneOnShow(before?: (shown: ReturnType<typeof paneElement>) => void) {
  const mainView = useViewStore()
  const mainViewOpen = useViewOpenStore()
  const show = mainViewOpen.showFile
  let drawn: ReturnType<typeof paneElement> | undefined
  vi.spyOn(mainViewOpen, 'showFile').mockImplementation(async (path, target) => {
    const shown = await show(path, target)
    drawn = paneElement(mainView.activePane!)
    before?.(drawn)
    return shown
  })
  return () => drawn!
}

beforeEach(() => setActivePinia(createPinia()))
afterEach(() => {
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

describe('useOpenFile: eine Datei öffnen wie Cmd+P (Entscheidung 55/10)', () => {
  it('öffnet die Datei, zeigt sie im Baum, schließt die Schublade und setzt den Fokus in ihr Feld', async () => {
    const drawer = useDrawerStore()
    drawer.narrow = true
    drawer.open = true
    const reveal = vi.spyOn(useExplorerStore(), 'reveal')
    const drawn = drawPaneOnShow()
    await useOpenFile()('src/foo.ts')
    expect(useViewStore().activeFile).toBe('src/foo.ts')
    expect(reveal).toHaveBeenCalledExactlyOnceWith('src/foo.ts')
    expect(drawer.visible).toBe(false)
    expect(document.activeElement).toBe(drawn().body)
  })

  it('gibt die Zeile an das Feld weiter und lässt den Fokus im Editor, den der Sprung gesetzt hat', async () => {
    const drawn = drawPaneOnShow(({ field }) => field.focus())
    await useOpenFile()('src/foo.ts', { line: 42, column: 7 })
    const mainView = useViewStore()
    const mainViewOpen = useViewOpenStore()
    expect(mainViewOpen.jumpOf(mainView.activePane!)).toMatchObject({ line: 42, column: 7, path: 'src/foo.ts' })
    expect(document.activeElement).toBe(drawn().field)
  })
})
it('ersetzt ein Feld und nutzt ein bereits geöffnetes Ziel ohne Duplikat', async () => {
  const view = useViewStore()
  const viewOpen = useViewOpenStore()
  const viewTabs = useViewTabsStore()
  await viewOpen.showFile('Plan.md')
  const source = view.activePane!
  const open = useOpenFile()
  await open('Abschnitt.md', undefined, source, 'here')
  expect(view.activePane).toBe(source)
  expect(view.activeFile).toBe('Abschnitt.md')
  await open('src/a.ts', { line: 42, endLine: 60 }, source, 'background')
  expect(view.activePane).toBe(source)
  const other = viewTabs.paneOfFile('src/a.ts')!
  expect(other).not.toBe(source)
  expect(viewOpen.jumpOf(other)).toMatchObject({ line: 42, endLine: 60, background: true })
  await open('src/a.ts', undefined, source, 'beside')
  expect(view.activePane).toBe(other)
  expect(view.panes).toHaveLength(2)
})

it('lässt den ungespeicherten Entwurf im Feld, wenn der Nutzer abbricht', async () => {
  const view = useViewStore()
  const viewOpen = useViewOpenStore()
  await viewOpen.showFile('Plan.md')
  const source = view.activePane!
  const guards = useLeaveGuardsStore()
  const confirm = vi.fn(async () => false)
  guards.registerLeaveGuard(source, confirm, () => true)
  await useOpenFile()('Ziel.md', undefined, source, 'here')
  expect(confirm).toHaveBeenCalledOnce()
  expect(view.activeFile).toBe('Plan.md')
})
