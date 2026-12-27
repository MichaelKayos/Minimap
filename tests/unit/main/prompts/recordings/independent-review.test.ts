/**
 * Aufzeichnung des heutigen Texts (cli-aufrufe/14): unabhängige Prüfung, der Prompt, den `independentReview`
 * (`main/sessions/independent-review.ts`, Aufgabe aus `shared/workflow/independent-review.ts` je Sprache des
 * Prozesses) dem Anbieter in `review` übergibt: Aufgabe, Zeilenumbruch, JSON aus Auftrag, Stand und Quellen.
 * Aufgenommen am Ersatz des Anbieters wie in `tests/unit/main/sessions/independent-review.test.ts`.
 */
import { jsonNativeHistory } from '@src/main/adapters/app-data/native-history'
import { afterEach, expect, it, vi } from 'vitest'
import { absolutePath, entryPath } from '@src/shared/brands'
import { useLanguage } from '@src/shared/i18n/current'
import type { Language } from '@src/shared/i18n'
import { createNativeSessions } from '@src/main/sessions/native-sessions'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'
import { fakeNativeFolders } from '@tests/fakes/native-folders'
import { nativeAppData } from '@tests/fakes/native-app-data'
import { memoryFiles } from '@tests/fakes/memory-files'
import { expectGolden } from '@tests/unit/shared/prompts/golden'

afterEach(() => useLanguage('de'))

const root = absolutePath('/app')
const entry = entryPath('feature.ts')
const original = 'export const ready = true\n'

async function prompt(language: Language, brief: string) {
  useLanguage(language)
  const files = memoryFiles({ [entry]: original })
  const provider = fakeNativeProvider()
  const send = vi.fn(async (_: { prompt: string }) => ({ reason: 'unavailable' as const }))
  provider.review = send
  const sessions = createNativeSessions(
    jsonNativeHistory(nativeAppData()),
    provider,
    fakeNativeFolders(),
    files,
    () => true
  )
  await sessions.review(root, {
    providerId: provider.id,
    model: 'm',
    brief,
    revision: 'head',
    reads: [{ entry, version: files.hash.sha256OfText(original) }],
    allowed: () => true,
    signal: new AbortController().signal
  })
  expect(send).toHaveBeenCalledTimes(1)
  return send.mock.calls[0]![0].prompt
}

it.each(['de', 'en'] as const)('Auftrag als Text, eine Quelle (%s)', async (language) => {
  expectGolden(`independent-review/text.${language}.txt`, await prompt(language, 'Prüfe, ob ready gesetzt ist.'))
})

it.each(['de', 'en'] as const)('Auftrag als JSON wird nicht doppelt kodiert (%s)', async (language) => {
  const brief = JSON.stringify({ ticket: '.scratch/a/issues/01-a.md', criteria: ['ready ist wahr'] })
  expectGolden(`independent-review/json.${language}.txt`, await prompt(language, brief))
})
