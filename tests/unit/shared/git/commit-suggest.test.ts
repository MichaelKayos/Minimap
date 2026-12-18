import { describe, expect, it } from 'vitest'
import { MAX_MESSAGE_CHARS } from '@src/shared/git/action-args'
import {
  buildCommitSuggestPrompt,
  cleanSuggestedMessage,
  clipDiff,
  MAX_SUGGEST_DIFF_CHARS
} from '@src/shared/git/commit-suggest'

describe('commit-suggest (git-integration/07)', () => {
  describe('clipDiff', () => {
    it('lässt kurze Diffs unverändert', () => {
      const diff = 'diff --git a/a.ts b/a.ts\n+const x = 1\n'
      expect(clipDiff(diff)).toBe(diff)
    })

    it('schneidet lange Diffs an einer Zeilengrenze ab und markiert die Kürzung', () => {
      const line = 'a'.repeat(100) + '\n'
      const diff = line.repeat(500)
      const clipped = clipDiff(diff, 250)
      expect(clipped).toContain('[... diff truncated ...]')
      const beforeMarker = clipped.slice(0, clipped.indexOf('\n[... diff truncated ...]'))
      expect(beforeMarker.length).toBeLessThanOrEqual(250)
      expect(beforeMarker).toBe(line.repeat(2).trimEnd())
    })

    it('nutzt MAX_SUGGEST_DIFF_CHARS als Standardgrenze', () => {
      const diff = 'x\n'.repeat(MAX_SUGGEST_DIFF_CHARS)
      const clipped = clipDiff(diff)
      expect(clipped.length).toBeLessThanOrEqual(MAX_SUGGEST_DIFF_CHARS + 64)
      expect(clipped).toContain('[... diff truncated ...]')
    })
  })

  describe('buildCommitSuggestPrompt', () => {
    it('enthält den gekürzten Diff und klare Anweisungen für eine reine Commit-Nachricht', () => {
      const prompt = buildCommitSuggestPrompt('diff --git a/f.ts b/f.ts\n+export const a = 1\n')
      expect(prompt).toContain('diff --git a/f.ts b/f.ts')
      expect(prompt).toContain('+export const a = 1')
      expect(prompt).toContain('ONLY the commit message')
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
