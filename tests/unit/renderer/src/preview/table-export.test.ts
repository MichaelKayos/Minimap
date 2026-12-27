import { it, expect } from 'vitest'
import { cellText, exportTable } from '@src/renderer/src/preview/table-export'

it('maskiert Trennzeichen, Anführungszeichen und Zeilenumbrüche für CSV und TSV', () => {
  const rows = [
    ['Titel', 'Inhalt', 'Leer'],
    ['A, B', '"Wert"', ''],
    ['A\tB', 'C\nD', '']
  ]
  expect(exportTable(rows, 'csv')).toBe('Titel,Inhalt,Leer\r\n"A, B","""Wert""",\r\nA\tB,"C\nD",')
  expect(exportTable(rows, 'tsv')).toBe('Titel\tInhalt\tLeer\r\nA, B\t"""Wert"""\t\r\n"A\tB"\t"C\nD"\t')
})
it('behält leere Zellen und maskiert senkrechte Striche und Rückstriche in Markdown', () => {
  expect(
    exportTable(
      [
        ['A', 'B'],
        ['x|y\\z', '']
      ],
      'markdown'
    )
  ).toBe('| A | B |\n| --- | --- |\n| x\\|y\\\\z |  |')
})

it('kopiert Umbrüche und Alternativtexte ohne Freigabeknöpfe und lässt die sichtbare Zelle unverändert', () => {
  const cell = document.createElement('td')
  cell.innerHTML =
    'Pegel<br><span data-image-source="bild" data-alt="Nord"><img alt="Nord"></span>' +
    '<span><span class="remote-controls"><button>Einmal laden</button></span></span>' +
    '<span data-image-source="leer">kein Alternativtext</span><br><img alt="Süd">'
  const original = cell.innerHTML
  expect(cellText(cell)).toBe('Pegel\nNord\nSüd')
  expect(cell.innerHTML).toBe(original)
})
