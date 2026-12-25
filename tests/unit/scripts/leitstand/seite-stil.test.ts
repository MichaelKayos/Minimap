// Das Aussehen der Seite, soweit es ohne Browser zu prüfen ist.
import { expect, it } from 'vitest'
import { css } from '@scripts/leitstand/seite-stil.ts'

it('lässt „1.400 von 3.900“ in seiner Kachel umbrechen, statt am schmalen Bildschirm hinauszuragen', () => {
  const [, figure] = /\.nums b\{([^}]*)\}/u.exec(css('Kasse', 'heute')) ?? []
  expect(figure).toContain('font-size:24px')
  expect(figure).not.toContain('nowrap')
})
