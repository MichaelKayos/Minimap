// Über Vite eingelesen, weil shared keine Node-Module importiert.
const definitions = import.meta.glob<unknown>('../../../../../fixtures/workflows/skill/*/definition.json', {
  import: 'default',
  eager: true
})

/** Je Elementart ein Fall: Ordnername und veröffentlichte Fassung. */
export const skillCases: [string, unknown][] = Object.entries(definitions).map(([path, definition]) => [
  path.split('/').at(-2) ?? path,
  definition
])

/** Pfad der erwarteten Datei, relativ zur Testdatei (für `toMatchFileSnapshot`). */
export const expectedPath = (name: string, language: string, file: string) =>
  `../../../../../fixtures/workflows/skill/${name}/${language}/${file}`
