// Der statische Build der Clickdummy-Werkbank (user-interface/16): `inlineBundle` legt die Dateien eines Vite-Builds in die
// eine HTML-Datei, damit sie ohne Server über file:/// öffnet. Reine Auswertung, ohne Vite; Projekt `node` wie
// vite.config.ts, das das Plugin lädt.
import { describe, expect, it } from 'vitest'
import { classicWorkers, inlineBundle } from '@clickdummy/single-file'

const html = (head: string): string =>
  `<!doctype html><html><head><title>Clickdummy</title>${head}</head><body><div id="app"></div></body></html>`

describe('inlineBundle', () => {
  it('legt Skript und Stile als Inhalt in die Seite und meldet keine übrigen Dateien', () => {
    const result = inlineBundle(
      html(
        '<script type="module" crossorigin src="./assets/index-a1.js"></script>' +
          '<link rel="stylesheet" crossorigin href="./assets/style-b2.css">'
      ),
      { 'assets/index-a1.js': 'console.log("los")', 'assets/style-b2.css': 'body{color:red}' }
    )

    expect(result.leftovers).toEqual([])
    expect(result.html).toContain('<script type="module">console.log("los")</script>')
    expect(result.html).toContain('<style>body{color:red}</style>')
    expect(result.html).not.toContain('assets/')
  })

  it('macht aus einem Worker eine blob:-Adresse im Skript, statt ihn über file:/// zu laden', () => {
    const result = inlineBundle(html('<script type="module" crossorigin src="./assets/index-a1.js"></script>'), {
      'assets/index-a1.js': 'new Worker(new URL("assets/search.worker-c3.js", import.meta.url), { type: "module" })',
      'assets/search.worker-c3.js': 'self.onmessage = () => postMessage(1)'
    })

    expect(result.leftovers).toEqual([])
    expect(result.html).toContain('URL.createObjectURL(new Blob(["self.onmessage = () => postMessage(1)"]')
    expect(result.html).not.toContain('search.worker-c3.js')
  })

  it('schützt die Seite vor </script> und <!-- im Skript und </style> in den Stilen', () => {
    const result = inlineBundle(
      html(
        '<script type="module" crossorigin src="./assets/index-a1.js"></script>' +
          '<link rel="stylesheet" crossorigin href="./assets/style-b2.css">'
      ),
      { 'assets/index-a1.js': 'const tag = "</script><!--"', 'assets/style-b2.css': '/* </style> */' }
    )

    expect(result.html).toContain('const tag = "\\x3C/script>\\x3C!--"')
    expect(result.html).toContain('<style>/* \\3C/style> */</style>')
  })

  it('übernimmt $-Muster im Inhalt wörtlich', () => {
    const result = inlineBundle(html('<script type="module" crossorigin src="./assets/index-a1.js"></script>'), {
      'assets/index-a1.js': "const x = '$&$1'"
    })

    expect(result.html).toContain("const x = '$&$1'")
  })

  it('nennt Dateien, die es nicht einlegen kann', () => {
    const result = inlineBundle(html(''), { 'assets/bild-d4.png': 'PNG' })

    expect(result.leftovers).toEqual(['assets/bild-d4.png'])
  })
})

describe('classicWorkers', () => {
  it('startet Worker klassisch, weil Chromium Modul-Worker von blob:null nicht startet', () => {
    const code =
      "worker = new Worker(new URL('./search.worker.ts', import.meta.url), { type: 'module', name: 'suche' })"

    expect(classicWorkers(code)).toBe(
      "worker = new Worker(new URL('./search.worker.ts', import.meta.url), { type: 'classic', name: 'suche' })"
    )
  })

  it('lässt `type: module` außerhalb eines Workers stehen', () => {
    const code = "const script = { type: 'module' }; new Worker(url)"

    expect(classicWorkers(code)).toBe(code)
  })
})
