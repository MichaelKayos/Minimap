import { expect, it } from 'vitest'
import { loadManual } from '@src/renderer/src/manual/bundle'

it('liefert das Handbuch der App ohne geöffnete Umgebung', async () => {
  const articles = await loadManual()
  expect(articles.find((a) => a.id === 'first')?.files.en.markdown).toContain('# ')
})
