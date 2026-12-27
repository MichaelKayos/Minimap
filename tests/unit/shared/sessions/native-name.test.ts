import { expect, it } from 'vitest'
import { nativeName } from '@src/shared/sessions/native-name'

it('nimmt den Titel, sonst den Anfang der ersten Nachricht', () => {
  expect(nativeName('Navigation', 'Prüfe die Seite.')).toBe('Navigation')
  expect(nativeName('', 'Prüfe die Seite.')).toBe('Prüfe die Seite.')
  expect(nativeName(undefined, 'x'.repeat(200))).toHaveLength(100)
  expect(nativeName(undefined, undefined)).toBeUndefined()
})

it('lässt die Übergabe aus einer anderen Session weg', () => {
  const handover = 'Bau die Tests dazu.\n\nAus einer anderen Session übernommen.\n\nLetzte Nachricht:\n> Stell um'
  expect(nativeName(undefined, handover)).toBe('Bau die Tests dazu.')
  expect(nativeName(undefined, 'Zeile eins\nZeile zwei\n\nRest')).toBe('Zeile eins\nZeile zwei')
})
