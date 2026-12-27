import { describe, expect, it } from 'vitest'
import { tokensCss } from '@src/shared/studio/design-tokens'
import { TOKENS_HEADER, tokenBlockHeader } from '@src/shared/studio/design-tokens'
import { placeTokenBlock, tokenBlock, tokenBlockInner, withoutTokenBlock } from '@src/shared/studio/token-block'

const ds = 'ds-01m9ka00000000000a'
const other = 'ds-01m9ka00000000000b'
const css = tokensCss({
  name: 'Kundenportal',
  colors: { brand: '#2e86de' },
  typography: {},
  spacing: { sm: '8px' },
  rounded: {},
  components: {}
})
const older = css.replace('#2e86de', '#000000')

const placed = (html: string, system = ds) => {
  const result = placeTokenBlock(html, system, css)
  if ('reason' in result) throw new Error(result.reason)
  return result
}

describe('Token-Block im Prototyp (design-systems/08, D16)', () => {
  it('der Block trägt den Text der tokens.css, mit eigener Kopfzeile statt „diese Datei“', () => {
    const own = css.replace(TOKENS_HEADER, tokenBlockHeader(ds))
    expect(own).not.toBe(css)
    expect(tokenBlockHeader(ds)).toContain(`${ds}/DESIGN.md`)
    expect(tokenBlockHeader(ds)).not.toContain('diese Datei')
    expect(tokenBlock(ds, css)).toBe(`<style data-design-system="${ds}">\n${own}</style>`)
    expect(tokenBlockInner('a\nb', ds)).toBe('\na\nb\n')
  })

  it('ersetzt nur den Inhalt des Blocks, der Rest bleibt Byte für Byte', () => {
    const before = '<!doctype html>\n<html><head>\n  <title>x</title>\n'
    const after = '\n  <style>body{}</style>\n</head><body>ä 😀</body></html>\n'
    const html = `${before}<style data-design-system="${ds}">\n${older}</style>${after}`
    const { text, changed } = placed(html)
    expect(changed).toBe(true)
    expect(text).toBe(`${before}${tokenBlock(ds, css)}${after}`)
  })

  it('gleicher Block: unverändert und derselbe Text', () => {
    const html = `<html><head>${tokenBlock(ds, css)}</head></html>`
    expect(placed(html)).toEqual({ text: html, changed: false })
  })

  it('behält CRLF der Datei, auch im Block', () => {
    const html = `<html>\r\n<head>\r\n<style data-design-system="${ds}">\r\nalt\r\n</style>\r\n</head>\r\n</html>\r\n`
    const { text } = placed(html)
    expect(text).toBe(`<html>\r\n<head>\r\n${tokenBlock(ds, css, '\r\n')}\r\n</head>\r\n</html>\r\n`)
    expect(text.replace(/\r\n/gu, '')).not.toContain('\n')
    expect(placed(text).changed).toBe(false)
  })

  it('Attribute in anderer Reihenfolge und Großschreibung bleiben, wie sie sind', () => {
    const html = `<head><STYLE media="screen" Data-Design-System="${ds}" nonce='a>b'>alt</Style ></head>`
    const { text } = placed(html)
    expect(text).toBe(
      `<head><STYLE media="screen" data-design-system="${ds}" nonce='a>b'>${tokenBlockInner(css, ds)}</Style ></head>`
    )
  })

  it('ein Block eines anderen Designsystems wird zu diesem, samt ID', () => {
    const html = `<head>\n<style data-design-system="${other}">${older}</style>\n</head>`
    expect(placed(html).text).toBe(`<head>\n${tokenBlock(ds, css)}\n</head>`)
    const bare = `<head><style data-design-system>x</style></head>`
    expect(placed(bare).text).toBe(`<head>${tokenBlock(ds, css)}</head>`)
  })

  it('ein Wert, der das Attribut nur nennt, ist kein Block', () => {
    const html = `<head><style title="data-design-system">p{}</style></head>`
    expect(placed(html).text).toBe(`<head><style title="data-design-system">p{}</style>${tokenBlock(ds, css)}\n</head>`)
    const longer = `<head><style data-design-system-x="1">p{}</style></head>`
    expect(placed(longer).text).toContain(`p{}</style>${tokenBlock(ds, css)}`)
  })

  it('ohne Block: vor </head>, sonst hinter <html>, hinter <!DOCTYPE> oder vorn', () => {
    expect(placed('<html><head><title>t</title></head><body></body></html>').text).toBe(
      `<html><head><title>t</title>${tokenBlock(ds, css)}\n</head><body></body></html>`
    )
    expect(placed('<!DOCTYPE html>\n<html lang="de">\n<body></body></html>').text).toBe(
      `<!DOCTYPE html>\n<html lang="de">\n${tokenBlock(ds, css)}\n<body></body></html>`
    )
    expect(placed('<!doctype html>\n<body></body>').text).toBe(`<!doctype html>\n${tokenBlock(ds, css)}\n<body></body>`)
    expect(placed('\uFEFF<p>x</p>').text).toBe(`\uFEFF${tokenBlock(ds, css)}\n<p>x</p>`)
    expect(placed('').text).toBe(`${tokenBlock(ds, css)}\n`)
  })

  it('zwei Blöcke oder einer ohne </style>: ein Grund, kein Text', () => {
    const one = `<style data-design-system="${ds}">a</style>`
    expect(placeTokenBlock(`<head>${one}${one}</head>`, ds, css)).toEqual({ reason: 'several-blocks' })
    expect(placeTokenBlock(`<head><style data-design-system="${ds}">a</head>`, ds, css)).toEqual({
      reason: 'unclosed-block'
    })
  })

  it('andere style-Blöcke zählen nicht mit', () => {
    const html = `<head><style>a{}</style><style data-design-system="${ds}">x</style><style>b{}</style></head>`
    expect(placed(html).text).toBe(`<head><style>a{}</style>${tokenBlock(ds, css)}<style>b{}</style></head>`)
  })

  it('bleibt linear bei großen und kaputten Dateien', () => {
    const broken = `<style data-design-system="${ds}" title="${'x'.repeat(200_000)}`
    const started = performance.now()
    expect(placeTokenBlock(`${'<style a'.repeat(20_000)}${broken}`, ds, css)).toEqual({ reason: 'unclosed-block' })
    expect(placed(`<head>${'<style a'.repeat(20_000)}`).changed).toBe(true)
    expect(placeTokenBlock(`<style data-design-system>${'<'.repeat(200_000)}`, ds, css)).toEqual({
      reason: 'unclosed-block'
    })
    expect(performance.now() - started).toBeLessThan(2_000)
  })

  it('ohne Token-Block gleichen sich Fassungen, die nur Minimap am Block änderte', () => {
    const page = '<!doctype html>\n<html><head>\n  <title>x</title>\n</head><body>a</body></html>\n'
    const linked = placed(page).text
    const rewritten = placeTokenBlock(linked, other, older)
    if ('reason' in rewritten) throw new Error(rewritten.reason)
    expect(withoutTokenBlock(linked)).toBe(page)
    expect(withoutTokenBlock(rewritten.text)).toBe(page)
    expect(withoutTokenBlock(placed('<html><body>b</body></html>').text)).toBe('<html><body>b</body></html>')
    expect(withoutTokenBlock(placed('<p>c</p>').text)).toBe('<p>c</p>')
    expect(withoutTokenBlock(linked.replace('a</body>', 'b</body>'))).not.toBe(page)
    const twice = `${tokenBlock(ds, css)}${tokenBlock(other, css)}`
    expect(withoutTokenBlock(twice)).toBe(twice)
  })
})
