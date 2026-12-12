import { expect, inPage, test } from '../support/harness.mjs'

// Die Oberfläche lädt über app:// statt file:// (technik/181).
test.describe('Oberfläche über das Schema app://', () => {
  test('lädt über app://minimap mit der CSP als Kopfzeile; app://…/../ liefert nichts', async () => {
    expect(await inPage(() => location.origin + location.pathname)).toBe('app://minimap/index.html')

    const answers = await inPage(
      async (paths) => {
        const answer = async (path) => {
          const response = await fetch(`app://minimap/${path}`)
          return { status: response.status, csp: response.headers.get('content-security-policy') }
        }
        return Promise.all(paths.map(answer))
      },
      [
        'index.html',
        '../package.json',
        '..%2f..%2fpackage.json',
        '%2e%2e/%2e%2e/package.json',
        '..%5c..%5cpackage.json'
      ]
    )
    const [page, ...outside] = answers
    expect(page.status).toBe(200)
    expect(page.csp).toContain("object-src 'none'")
    expect(page.csp).toContain('frame-src minimap-preview: http: https:')
    // Über dem Ordner der Oberfläche liegt die package.json des Repositorys: Keine Schreibweise erreicht sie.
    expect(outside.map(({ status }) => status)).toEqual([404, 404, 404, 404])
  })
})
