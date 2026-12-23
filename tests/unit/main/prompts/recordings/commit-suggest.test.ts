/**
 * Aufzeichnung des heutigen Texts (cli-aufrufe/14): Commit-Vorschlag, die Eingabe für stdin von `claude -p` aus
 * `buildCommitSuggestPrompt` (`shared/git/commit-suggest.ts`): Anweisung aus dem Katalog der Prompttexte und der Diff,
 * über 32 000 Zeichen über den Schutzsatz gekürzt (Kopf, `[…]`, Ende; cli-aufrufe/22). Englisch wie heute, Deutsch neu.
 */
import { describe, it } from 'vitest'
import { buildCommitSuggestPrompt } from '@src/shared/git/commit-suggest'
import type { Language } from '@src/shared/i18n'
import { catalogueTexts } from '@src/shared/prompts/text-of'
import { expectGolden } from '@tests/unit/shared/prompts/golden'

const diff = [
  'diff --git a/src/a.ts b/src/a.ts',
  '--- a/src/a.ts',
  '+++ b/src/a.ts',
  '@@ -1,2 +1,2 @@',
  '-const a = 1',
  '+const a = 2 // Grenze erhöht',
  ' const b = 2'
].join('\n')

describe.each<Language>(['de', 'en'])('%s', (language) => {
  const texts = catalogueTexts(language)

  it('kurzer Diff', () => {
    expectGolden(`commit-suggest/diff.${language}.txt`, buildCommitSuggestPrompt(diff, texts))
  })

  it('langer Diff, Kopf und Ende mit […]', () => {
    const lines = Array.from({ length: 1200 }, (_, index) => `+Zeile ${index} mit Inhalt für den Diff`)
    expectGolden(
      `commit-suggest/diff-lang.${language}.txt`,
      buildCommitSuggestPrompt([diff, ...lines].join('\n'), texts)
    )
  })
})
