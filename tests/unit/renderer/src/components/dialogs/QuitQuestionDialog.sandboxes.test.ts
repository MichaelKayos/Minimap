// sandbox-projekt/09: Sandbox-Projekte als Zeilen der Rückfrage beim Beenden.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount } from '@vue/test-utils'
import QuitQuestionDialog from '@src/renderer/src/components/dialogs/QuitQuestionDialog.vue'
import type { QuitQuestion } from '@src/shared/contract/app'
import type { QuitSandbox } from '@src/shared/sandbox/quitting'
import { mountWithApp } from '@tests/unit/mount'

enableAutoUnmount(afterEach)

const row = (id: string, changes: Partial<QuitSandbox> = {}): QuitSandbox => ({
  id,
  name: `Sandbox · ${id}`,
  changes: 0,
  worktrees: 0,
  sessions: 0,
  terminals: 0,
  stays: false,
  ...changes
})
const question: QuitQuestion = {
  requestId: 4,
  message: 'Minimap beenden? 2 Sessions arbeiten noch. 1 Terminal wird geschlossen.',
  keep: 'Im Hintergrund weiterlaufen lassen',
  stop: '2 laufende beenden',
  cancel: 'Abbrechen',
  focusCancel: true,
  sandboxes: [
    row('aaaaaa', { changes: 3, worktrees: 1 }),
    row('bbbbbb', { sessions: 1, terminals: 2 }),
    row('cccccc', { changes: null }),
    row('dddddd', { changes: 1, stays: true })
  ]
}
const open = () => mountWithApp(QuitQuestionDialog, { props: { question }, attach: true }).wrapper

describe('Rückfrage beim Beenden mit Sessions, Terminals und Sandboxes zugleich', () => {
  it('nennt je Sandbox ihre Zustände als Wort und lässt wählen; „Löschen“ ist vorgewählt, fremd bleibt ohne Wahl', () => {
    const wrapper = open()
    expect(wrapper.get('h1').text()).toBe(question.message)
    // Ohne Erklärung beschreiben die Zeilen den Dialog.
    expect(wrapper.get('dialog').attributes('aria-describedby')).toBe('quit-question-sandboxes')
    expect(wrapper.get('#quit-question-sandboxes').findAll('.sandbox-row')).toHaveLength(4)
    const rows = wrapper.findAll('.sandbox-row')
    const words = (index: number) => rows[index]!.findAll('.details > *').map((one) => one.text())
    expect(words(0)).toEqual(['3 Änderungen', '1 Worktree'])
    expect(words(1)).toEqual(['1 Session läuft', '2 Terminals laufen', 'Unverändert'])
    expect(words(2)).toEqual(['Änderungen unbekannt'])
    expect(words(3)).toEqual(['Vielleicht in Benutzung', '1 Änderung'])
    const choices = (index: number) =>
      rows[index]!.findAll('.segmented button').map((one) => [one.text(), one.attributes('aria-pressed')])
    expect(choices(0)).toEqual([
      ['Löschen', 'true'],
      ['Behalten …', 'false']
    ])
    expect(choices(1)[0]).toEqual(['Stoppen und löschen', 'true'])
    expect(choices(3)).toEqual([])
    expect(rows[3]!.get('.stays').text()).toBe('Bleibt')
    expect(rows[0]!.get('.segmented').attributes('aria-label')).toBe('Was mit „Sandbox · aaaaaa“ geschieht')
  })

  it('antwortet mit der Wahl jeder Zeile, die eine hatte, bei beiden Wegen zu beenden', async () => {
    for (const choice of ['keep', 'stop'] as const) {
      const wrapper = open()
      await wrapper.findAll('.sandbox-row')[1]!.findAll('.segmented button')[1]!.trigger('click')
      await wrapper.get(`button.${choice}`).trigger('click')
      expect(wrapper.emitted('answer')).toEqual([
        [
          4,
          choice,
          [
            { id: 'aaaaaa', choice: 'remove' },
            { id: 'bbbbbb', choice: 'keep' },
            { id: 'cccccc', choice: 'remove' }
          ]
        ]
      ])
      wrapper.unmount()
    }
  })

  it('Abbrechen und Verschwinden stimmen nichts zu', async () => {
    const wrapper = open()
    await wrapper.get('button.cancel').trigger('click')
    expect(wrapper.emitted('answer')).toEqual([[4, 'cancel']])
    const onAnswer = vi.fn()
    mountWithApp(QuitQuestionDialog, { props: { question, onAnswer }, attach: true }).wrapper.unmount()
    expect(onAnswer).toHaveBeenCalledExactlyOnceWith(4, 'cancel')
  })

  it('schließt den Dialog beim Verschwinden: So gibt der Browser den Fokus zurück', () => {
    // happy-dom merkt sich nicht, wer den Fokus vorher hatte.
    const wrapper = open()
    const close = vi.spyOn(wrapper.get('dialog').element as HTMLDialogElement, 'close')
    wrapper.unmount()
    expect(close).toHaveBeenCalledOnce()
  })

  it('meldet, dass die Frage zu sehen ist', () => {
    expect(open().emitted('shown')).toEqual([[4]])
  })
})
