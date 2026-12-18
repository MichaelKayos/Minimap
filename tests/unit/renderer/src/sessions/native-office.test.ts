import { maxContextBytes } from '@src/shared/sessions/native-context'
import { it, expect } from 'vitest'
import { zipSync, strToU8 } from 'fflate'
import { officeText } from '@src/renderer/src/sessions/native-office'
import { readAttachments } from '@src/renderer/src/sessions/native-references'

function documentBytes(body: string) {
  return zipSync({ 'word/document.xml': strToU8(body), 'word/comments.xml': strToU8('<p><t>Intern</t></p>') })
}
function workbook(cell: string) {
  return zipSync({
    'xl/workbook.xml': strToU8(
      '<workbook xmlns:r="urn:r"><sheet name="Q1" r:id="r1"/><sheet state="hidden" name="Q2" r:id="r2"/></workbook>'
    ),
    'xl/_rels/workbook.xml.rels': strToU8(
      '<Relationships><Relationship Id="r1" Target="/xl/worksheets/sheet1.xml"/></Relationships>'
    ),
    'xl/sharedStrings.xml': strToU8('<sst><si><t>Plan</t></si></sst>'),
    'xl/worksheets/sheet1.xml': strToU8('<worksheet><row>' + cell + '</row></worksheet>')
  })
}
it('liest den Dokumenttext ohne Kommentare, Makros oder externe Verweise', () => {
  expect(
    officeText(
      documentBytes('<w:document xmlns:w="urn:word"><w:p><w:t>Ein</w:t><w:t>trag</w:t></w:p></w:document>'),
      'A.docx'
    )
  ).toBe('Eintrag')
  expect(officeText(documentBytes('<!DOCTYPE doc><doc/>'), 'A.docx')).toBeUndefined()
  expect(officeText(documentBytes('x'.repeat(maxContextBytes + 1)), 'A.docx')).toBeUndefined()
})
it('behält Blattname und Zelladressen bei und lässt ausgeblendete Blätter aus', () => {
  const text = officeText(
    workbook(
      '<c r="A1" t="s"><v>0</v></c><c r="B2" t="inlineStr"><is><t>Preis</t></is></c><c r="D4"><v>75</v></c><c r="E1"><f>SUM(D4)</f></c>'
    ),
    'A.xlsx'
  )
  expect(text).toBe('[Q1]\nA1="Plan"\nB2="Preis"\nD4="75"\n')
  expect(officeText(workbook('<c r="A1" t="s"><v>99</v></c>'), 'A.xlsx')).toBeUndefined()
  expect(officeText(workbook('<c r="D1"><v>' + 'x'.repeat(maxContextBytes) + '</v></c>'), 'A.xlsx')).toBeUndefined()
})
it('übergibt nur lesbare Anhänge innerhalb der gemeinsamen Grenzen', async () => {
  const file = (bytes: Uint8Array, name: string) => new File([new Uint8Array(bytes)], name)
  const doc = file(documentBytes('<document><p><t>Brief</t></p></document>'), 'Brief.docx')
  const pic = file(new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), 'Bild.png')
  expect(await readAttachments([doc, pic])).toEqual({
    value: [
      { name: 'Brief.docx', text: 'Brief' },
      { name: 'Bild.png', text: 'data:image/png;base64,iVBORw0KGgo=' }
    ]
  })
  const csv = new File(['a'.repeat(40000)], 'groß.csv')
  expect(await readAttachments([csv, csv])).toHaveProperty('value')
  for (const files of [
    [new File(['x'], 'kaputt.docx')],
    [new File(['\0'], 'A.txt')],
    [new File(['x'.repeat(maxContextBytes + 1)], 'A.txt')]
  ])
    expect(await readAttachments(files)).toEqual({ reason: 'invalid' })
})
