import { createPinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import QuitQuestionDialog from '../../../../../../src/renderer/src/components/dialogs/QuitQuestionDialog.vue'
import { renderHtml } from '../render.testutil'

const question = {
  requestId: 4,
  message: 'Minimap beenden? 1 Session arbeitet noch.',
  detail: 'Sessions, die du nicht beendest, laufen im Hintergrund weiter.',
  keep: 'Im Hintergrund weiterlaufen lassen',
  stop: '1 laufende beenden',
  cancel: 'Abbrechen'
}

describe('Rückfrage beim Beenden in der Oberfläche (app-rahmen/27)', () => {
  it('zeigt Frage, Erklärung und die drei Antworten; vorgewählt ist „weiterlaufen“', async () => {
    const html = await renderHtml(QuitQuestionDialog, { question }, (app) => app.use(createPinia()))
    expect(html).toContain('role="alertdialog"')
    expect(html).toContain('<h1 id="quit-question-title">Minimap beenden? 1 Session arbeitet noch.</h1>')
    expect(html).toContain('Sessions, die du nicht beendest')
    const buttons = [...html.matchAll(/<button type="button" class="([^"]+)"[^>]*>/g)].map(([tag, classes]) => ({
      classes,
      tag
    }))
    expect(buttons.map(({ classes }) => classes)).toEqual([
      'button quiet close',
      'button danger stop',
      'button quiet cancel',
      'button primary keep'
    ])
    expect(buttons.filter(({ tag }) => tag.includes('autofocus')).map(({ classes }) => classes)).toEqual([
      'button primary keep'
    ])
    expect(html).toContain('1 laufende beenden')
    expect(html).toContain('Im Hintergrund weiterlaufen lassen')
  })
})
