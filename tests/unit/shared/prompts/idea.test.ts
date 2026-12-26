/** Die erste Nachricht einer Idee vom Handy (remote-control/20). */
import { describe, expect, it } from 'vitest'
import { composeAnswer, composeIdea, ideaTask } from '@src/shared/prompts/idea'
import { catalogueTexts } from '@src/shared/prompts/text-of'
import { ideaArea } from '@src/shared/sessions/native-idea'

describe.each(['de', 'en'] as const)('composeIdea (%s)', (language) => {
  const text = catalogueTexts(language)

  it('stellt die Idee voran und nennt den Ordner für Plan und Tickets, ohne einen Skill vorauszusetzen', () => {
    const message = composeIdea(' Export als CSV\nmit Filter ', 'export-1a2b', text)
    expect(message.startsWith('Export als CSV\nmit Filter\n\n')).toBe(true)
    expect(message).toContain('`.scratch/export-1a2b/spec.md`')
    expect(message).toContain('`.scratch/export-1a2b/issues/NN-')
    expect(message).not.toMatch(/\{\{|skill/i)
  })

  it('findet die Worte des Nutzers wieder und lässt andere Nachrichten, wie sie sind', () => {
    expect(ideaTask(composeIdea('Export als CSV', 'export-1a2b', text), text)).toBe('Export als CSV')
    expect(ideaTask('Weiter so', text)).toBe('Weiter so')
  })

  it('stellt eine Antwort hinter Pull Request und Frage und nennt den Branch, in den sie gehört', () => {
    const asked = { number: 12, title: 'CSV', branch: 'minimap/csv/1', question: 'Welches Format?\n- CSV {{branch}}' }
    const message = composeAnswer(' JSON ', asked, text)
    const said = '#12 CSV\n\n> Welches Format?\n> - CSV {{branch}}\n\nJSON'
    expect(message.startsWith(said + '\n\n')).toBe(true)
    expect(message).toContain('`git push origin HEAD:refs/heads/minimap/csv/1`')
    expect(ideaTask(message, text)).toBe(said)
    expect(ideaTask(composeAnswer('JSON', { ...asked, question: '' }, text), text)).toBe('#12 CSV\n\nJSON')
  })
})

describe('ideaArea', () => {
  it('nimmt die erste Zeile, gekürzt, sonst einen festen Namen', () => {
    expect(ideaArea('Export für Bücher\nalles', '1a2b')).toMatch(/^export-f\w*r-b\w*cher-1a2b$/)
    expect(ideaArea('x'.repeat(200), '1a2b')).toHaveLength(45)
    expect(ideaArea('???', '1a2b')).toBe('idee-1a2b')
  })
})
