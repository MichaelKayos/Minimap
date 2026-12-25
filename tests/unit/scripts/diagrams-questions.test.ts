// Die häufigen Fragen (agent-driven-interactions/81): Jede Beispielantwort muss sich so abschreiben und zeichnen lassen.
import { describe, expect, it } from 'vitest'
import { runDiagrams } from '../../../scripts/diagrams/cli.mjs'
import { readDiagramDocument } from '@src/shared/diagrams/document'
import { drawPicture } from '@src/shared/diagrams/picture'
import { DIAGRAM_QUESTIONS } from '@src/shared/diagrams/questions'
import { sceneHints } from '@src/shared/diagrams/scene-hints'
import { DIAGRAM_WORDS } from '@src/shared/diagrams/words'

const { picture: words } = DIAGRAM_WORDS.en

describe('häufige Fragen', () => {
  it('nennt jede Frage einmal, zur Software und zum Produkt', async () => {
    const { exitCode, result } = await runDiagrams(['questions'])
    expect(exitCode).toBe(0)
    expect(result['questions']).toEqual(DIAGRAM_QUESTIONS.map(({ id, area, question }) => ({ id, area, question })))
    expect(new Set(DIAGRAM_QUESTIONS.map(({ id }) => id)).size).toBe(DIAGRAM_QUESTIONS.length)
    expect(new Set(DIAGRAM_QUESTIONS.map(({ area }) => area))).toEqual(new Set(['software', 'product']))
  })

  it.each(DIAGRAM_QUESTIONS.map(({ id }) => id))(
    '%s: Die Beispieldatei ist gültig und zeichnet ohne Mangel',
    async (id) => {
      const { exitCode, result } = await runDiagrams(['questions', id])
      expect(exitCode).toBe(0)
      const document = readDiagramDocument(result['example'])
      if ('reason' in document) throw new Error(`${document.rule} an ${document.path}`)
      const [step] = document.story
      if (!step) throw new Error('ohne Schritt')
      const picture = await drawPicture(step, { words, theme: 'light', revision: document.revision, title: step.title })
      if ('reason' in picture) throw new Error(`${picture.rule} an ${picture.path}, Zeile ${picture.line}`)
      const drawn = await step.diagram.draw(step.view.id, { words, theme: 'light' })
      expect('scene' in drawn ? sceneHints(drawn.scene) : []).toEqual([])
      // Fachwörter, die der Zeichner sonst von sich aus dazuschreibt.
      expect(picture.svg).not.toMatch(
        />(?:Container|System|Node|Person|Instance)(?:<| ·|:)|Connection: action|HTTPS|PostgreSQL/
      )
      expect(step.diagram.hints.filter(({ rule }) => rule !== 'assumption')).toEqual([])
    }
  )

  it('nennt bei einer unbekannten Frage die bekannten', async () => {
    const { exitCode, result } = await runDiagrams(['questions', 'x'])
    expect(exitCode).toBe(2)
    expect(result['error']).toContain('what-is-this')
  })
})
