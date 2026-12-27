import { describe, expect, it } from 'vitest'
import { MAX_MESSAGE_CHARS } from '@src/shared/git/action-args'
import { buildCommitSuggestPrompt, cleanSuggestedMessage, MAX_SUGGEST_DIFF_CHARS } from '@src/shared/git/commit-suggest'
import { PROMPT_CATALOGUE } from '@src/shared/prompts/catalogue'
import { catalogueTexts } from '@src/shared/prompts/text-of'

describe('commit-suggest (git-integration/07)', () => {
  describe('buildCommitSuggestPrompt', () => {
    const texts = catalogueTexts('en')

    it('enthält den Diff und klare Anweisungen für eine reine Commit-Nachricht', () => {
      const prompt = buildCommitSuggestPrompt('diff --git a/f.ts b/f.ts\n+export const a = 1\n', texts)
      expect(prompt).toContain('diff --git a/f.ts b/f.ts')
      expect(prompt).toContain('+export const a = 1')
      expect(prompt).toContain('ONLY the commit message')
    })

    it('nimmt die Anweisung aus dem Katalog der Prompttexte in der Sprache der App', () => {
      const prompt = buildCommitSuggestPrompt('+a', catalogueTexts('de'))
      expect(prompt.startsWith(PROMPT_CATALOGUE.texts.de['commit.suggest'] + '\n\n```diff\n+a\n```')).toBe(true)
    })

    it('kürzt einen langen Diff über den Schutzsatz: Kopf, […], Ende, nie mitten in einem Zeichen', () => {
      const diff = 'Kopf\n' + '😀'.repeat(MAX_SUGGEST_DIFF_CHARS) + '\nEnde'
      const prompt = buildCommitSuggestPrompt(diff, texts)
      const body = prompt.slice(prompt.indexOf('```diff\n') + 8, prompt.lastIndexOf('\n```'))
      expect(body.length).toBeLessThanOrEqual(MAX_SUGGEST_DIFF_CHARS)
      expect(body.startsWith('Kopf\n')).toBe(true)
      expect(body.endsWith('\nEnde')).toBe(true)
      expect(body).toContain('\n[…]\n')
      expect(body).not.toMatch(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/)
    })

    it('lässt einen Diff bis zur Grenze unverändert', () => {
      const diff = 'x'.repeat(MAX_SUGGEST_DIFF_CHARS)
      expect(buildCommitSuggestPrompt(diff, texts)).toContain('```diff\n' + diff + '\n```')
    })
  })

  describe('cleanSuggestedMessage', () => {
    it('entfernt Leerraum am Rand und normalisiert Zeilenumbrüche', () => {
      expect(cleanSuggestedMessage('  Titel\r\n\r\nBeschreibung  \n')).toBe('Titel\n\nBeschreibung')
    })

    it('entfernt umschließende Markdown-Codeblöcke', () => {
      expect(cleanSuggestedMessage('```text\nGit-Leiste: Vorschlag ergänzen\n```')).toBe(
        'Git-Leiste: Vorschlag ergänzen'
      )
      expect(cleanSuggestedMessage('```\nTitel\n\n- Punkt 1\n```')).toBe('Titel\n\n- Punkt 1')
    })

    it('liefert undefined für leere oder nur aus Leerraum bestehende Ausgaben', () => {
      expect(cleanSuggestedMessage('')).toBeUndefined()
      expect(cleanSuggestedMessage('   \n\t  ')).toBeUndefined()
      expect(cleanSuggestedMessage('```\n   \n```')).toBeUndefined()
    })

    it('begrenzt überlange Vorschläge auf MAX_MESSAGE_CHARS', () => {
      const huge = 'a'.repeat(MAX_MESSAGE_CHARS + 500)
      const cleaned = cleanSuggestedMessage(huge)
      expect(cleaned?.length).toBe(MAX_MESSAGE_CHARS)
    })
  })
})
