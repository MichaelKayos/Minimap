/** Die Ansicht „Releases“ im Board, mit Epic, zwei Features, sechs Tickets und einem Stand der Release-Dateien. */
import { flushPromises } from '@vue/test-utils'
import { vi } from 'vitest'
import { contract } from '@src/shared/contract'
import type { ReleaseChange, ReleaseFile, ReleaseFolderProblem } from '@src/shared/releases/change'
import { lineDiff } from '@src/shared/util/line-diff'
import type { Language } from '@src/shared/i18n'
import type { Ticket } from '@src/shared/workflow/model'
import { feature, snapshot } from '@tests/unit/builders'
import { mountWithApp } from '@tests/unit/mount'
import { numbered } from '@tests/unit/release-builders'
import { useWorkflowNavigationStore } from '@src/renderer/src/stores/workflow-navigation'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import WorkflowView from '@src/renderer/src/components/workflow/WorkflowView.vue'
import { config } from '../workflow-fixture'

export const boardTickets = (): Ticket[] => [
  numbered('updates/01', { title: 'Updates suchen', status: 'resolved' }),
  numbered('updates/02', { title: 'Updates laden' }),
  numbered('updates/03', { title: 'Updates verwerfen', status: 'wontfix' }),
  numbered('farm/01', { title: 'Felder', status: 'resolved' }),
  numbered('farm/02', { title: 'Tiere', blockedBy: ['updates/02'] }),
  numbered('farm/03', { title: 'Wetter', status: 'wontfix' })
]

const boardOf = (tickets: Ticket[]) =>
  snapshot({
    features: [
      feature({ id: 'updates', path: '.scratch/updates', title: 'Updates', epic: 'launch' }),
      feature({ id: 'farm', path: '.scratch/farm', title: 'Farm', epic: 'launch' })
    ],
    tickets
  })

/** Öffnet die Releases am 24.12.2026 und schickt den Stand `files`; ohne ihn ist noch keiner gemeldet. */
export async function openReleases(
  files?: readonly ReleaseFile[],
  options: { problem?: ReleaseFolderProblem; language?: Language } = {}
) {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 24, 12) })
  const mounted = mountWithApp(WorkflowView, { attach: true, language: options.language ?? 'de' })
  const { api, wrapper } = mounted
  const board = useWorkflowStateStore()
  board.config = { ...config, epics: [{ id: 'launch', title: 'Launch', description: '', features: [] }] }
  board.snapshot = boardOf(boardTickets())
  useWorkflowNavigationStore().showReleases()
  await flushPromises()

  let revision = 0
  const send = async (next: readonly ReleaseFile[], problem: ReleaseFolderProblem | null = null): Promise<void> => {
    api.emit('releases.state', { revision: ++revision, files: next, problem })
    await flushPromises()
  }
  const showTickets = async (tickets: Ticket[]): Promise<void> => {
    board.snapshot = boardOf(tickets)
    await flushPromises()
  }
  if (files) await send(files, options.problem ?? null)
  const button = (text: string) => wrapper.findAll('button').find((one) => one.text().startsWith(text))
  /** Öffnet die Seite des ersten offenen Releases, oder mit `closed` des ersten abgeschlossenen. */
  const openPage = async (closed = false): Promise<void> => {
    if (closed) await button('Abgeschlossen')?.trigger('click')
    await flushPromises()
    await wrapper.get(closed ? '.closed-releases .version' : '.release-lane .version').trigger('click')
    await flushPromises()
  }
  /** Der sichtbare Text mit einfachen Leerzeichen. */
  const textOf = (selector: string): string => wrapper.get(selector).text().replace(/\s+/g, ' ')
  return { ...mounted, send, showTickets, button, openPage, textOf }
}

/** Drückt die Maustaste auf jeden der Knöpfe; gibt zurück, ob das Feld davor den Fokus behält. */
export const keepsFocus = (buttons: readonly { element: Element }[]): boolean[] =>
  buttons.map(({ element }) => {
    const press = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
    element.dispatchEvent(press)
    return press.defaultPrevented
  })

/** Der Text der Blätter mit Leerzeichen dazwischen: Die Abstände der Zeilen setzt erst das CSS. */
export function wordsOf(element: Element): string {
  const texts = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
  const found: string[] = []
  while (texts.nextNode()) found.push(texts.currentNode.textContent?.trim() ?? '')
  return found.filter(Boolean).join(' ')
}

const written = (value: unknown): string =>
  typeof value === 'object' && value !== null ? JSON.stringify(value) : String(value)

/** Die Vorschau zeigt die geänderten Felder und die Release Notes als neue Zeilen, „Speichern“ gelingt; sammelt, was geschrieben würde. */
export function answerSaves(api: Awaited<ReturnType<typeof openReleases>>['api']): ReleaseChange[][] {
  const saved: ReleaseChange[][] = []
  api.answer(contract.releases.preview, (changes) => ({
    diffs: changes.map((one) => ({
      fileName: one.fileName,
      diff: lineDiff(
        '',
        Object.entries(one.fields)
          .map(([key, value]) => `${key}: ${written(value)}\n`)
          .join('') + (one.releaseNotes ?? '')
      )
    }))
  }))
  api.answer(contract.releases.save, (changes) => {
    saved.push(changes)
    return { ok: true }
  })
  return saved
}
