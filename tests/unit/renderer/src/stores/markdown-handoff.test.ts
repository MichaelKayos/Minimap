/** Zwei Anmerkungen zum selben Dokument sind getrennte Aufträge. */
import { expect, it } from 'vitest'
import { useMarkdownHandoffStore } from '@src/renderer/src/stores/markdown-handoff'
import { setup } from '../components/preview/native-handoff-world'

it('gibt jeder Übergabe in einen neuen Chat einen eigenen Composer', async () => {
  const keys = []
  for (const prompt of ['A', 'B']) {
    const { api, pinia, draft } = await setup()
    const source = { path: 'Plan.md', source: 'Plan', version: 'a'.repeat(64), notes: [] }
    expect(await useMarkdownHandoffStore(pinia).stage(undefined, prompt, source, null, () => true)).toBe('prepared')
    expect(draft.text).toBe(prompt)
    const input = api.native.open.mock.calls[0]?.[0]
    if (!input || typeof input === 'string' || !('composer' in input)) throw Error('Composer fehlt')
    keys.push(input.composer)
  }
  expect(keys[0]).not.toBe(keys[1])
})
