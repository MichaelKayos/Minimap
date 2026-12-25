// Das Budget für den Einstieg der Oberfläche (performance/02, quality/33): die Prüfung selbst, mit
// erfundenen Berichten, ohne Build. `npm run budget` wendet sie nach `npm run build` auf den echten Bericht an.
import { describe, expect, it } from 'vitest'
import { entryBudgetProblems, type EntryBudget } from '../../../scripts/lib/entry-budget.mjs'
import { toolingDependencies, unlistedBundledPackages } from '../../../scripts/lib/bundled-packages.mjs'
import { entryReport } from '../../../scripts/quality/entry-report.mjs'

const budget: EntryBudget = {
  eagerBytes: 25_000,
  tolerance: 0.1,
  forbiddenPackages: ['@xyflow/vue', 'shiki'],
  forbiddenModules: ['src/renderer/src/composables/use-i18n.ts'],
  startTexts: ['start.ts', 'workflow/board.ts']
}
const report = (eagerBytes: number, eagerPackages: string[] = ['pinia'], eagerModules: string[] = []) => ({
  entry: 'assets/index-abc.js',
  eagerBytes,
  eagerPackages,
  eagerModules,
  eagerSource: { texts: 700, code: 300 }
})

describe('entryBudgetProblems', () => {
  it('lässt den Stand und die Toleranz durch', () => {
    expect(entryBudgetProblems(report(25_000), budget)).toEqual([])
    expect(entryBudgetProblems(report(27_500), budget)).toEqual([])
  })

  it('meldet einen gebauten Einstieg über der Toleranz', () => {
    expect(entryBudgetProblems(report(27_501), budget)).toEqual([expect.stringContaining('27501 Bytes')])
  })

  it.each([
    [27_501, 50_000],
    [55_000, 50_000],
    [55_001, 75_000],
    [1_000_818, 925_000]
  ])('nennt für %i Bytes die Stufe %i, und sie reicht', (bytes, step) => {
    expect(entryBudgetProblems(report(bytes), budget)).toEqual([
      expect.stringContaining(`eagerBytes auf ${step} setzen`)
    ])
    expect(entryBudgetProblems(report(bytes), { ...budget, eagerBytes: step })).toEqual([])
    expect(entryBudgetProblems(report(bytes), { ...budget, eagerBytes: step - 25_000 })).not.toEqual([])
  })

  it('nennt für verschiedene Größen derselben Stufe denselben Wert', () => {
    const named = [993_000, 1_000_818, 1_017_500].map(
      (bytes) => /eagerBytes auf (\d+) setzen/.exec(entryBudgetProblems(report(bytes), budget).join())?.[1]
    )
    expect(named).toEqual(['925000', '925000', '925000'])
  })

  it.each([26_000, 24_999, 0])('meldet %i als Wert neben einer Stufe', (eagerBytes) => {
    expect(entryBudgetProblems(report(100), { ...budget, eagerBytes })).toContainEqual(
      expect.stringContaining('nur Vielfache von 25000')
    )
  })

  it('nennt bei einer Überschreitung Texte und Code getrennt', () => {
    expect(entryBudgetProblems(report(27_501), budget)).toEqual([
      expect.stringMatching(/700 Bytes Texte und 300 Bytes Code/)
    ])
  })

  it('meldet einen Text außerhalb der Startseite mit Datei und Ausweg, in beiden Sprachen', () => {
    const modules = ['de/start.ts', 'en/start.ts', 'de/workflow/board.ts', 'de/studio.ts', 'en/workflow/start.ts']
    const problems = entryBudgetProblems(
      report(
        100,
        [],
        modules.map((path) => `src/shared/i18n/${path}`)
      ),
      budget
    )
    expect(problems).toEqual([
      expect.stringMatching(/src\/shared\/i18n\/de\/studio\.ts .*import\(\).* studio\.ts unter startTexts/),
      expect.stringContaining('src/shared/i18n/en/workflow/start.ts')
    ])
  })

  it('meldet den Zugang zu allen Texten im Einstieg und nennt den der Startseite', () => {
    const modules = ['src/renderer/src/composables/use-i18n.ts', 'src/renderer/src/composables/use-start-i18n.ts']
    expect(entryBudgetProblems(report(100, [], modules), budget)).toEqual([
      expect.stringMatching(/composables\/use-i18n\.ts .*use-start-i18n\.ts/)
    ])
  })

  it('meldet @xyflow/vue im Einstieg', () => {
    expect(entryBudgetProblems(report(900, ['pinia', '@xyflow/vue']), budget)).toEqual([
      expect.stringContaining('@xyflow/vue')
    ])
  })

  it('meldet shiki im Einstieg', () => {
    expect(entryBudgetProblems(report(900, ['pinia', 'shiki']), budget)).toEqual([expect.stringContaining('shiki')])
  })

  it('meldet einen fehlenden Bericht', () => {
    expect(entryBudgetProblems(undefined, budget)).toHaveLength(1)
  })
})

describe('entryReport', () => {
  const chunk = (fileName: string, code: string, extra: Record<string, unknown> = {}) => ({
    type: 'chunk',
    fileName,
    name: fileName.replace(/^assets\/|-\w+\.js$/g, ''),
    code,
    imports: [],
    moduleIds: [],
    isEntry: false,
    ...extra
  })
  const bundle = {
    'assets/index-a.js': chunk('assets/index-a.js', 'abcd', {
      isEntry: true,
      imports: ['assets/shared-b.js'],
      moduleIds: ['/p/node_modules/pinia/dist/pinia.js', '/p/src/main.ts']
    }),
    'assets/shared-b.js': chunk('assets/shared-b.js', 'ef', { moduleIds: ['/p/node_modules/@xterm/xterm/lib/x.js'] }),
    // Nur über import() erreichbar: lädt nicht vor dem ersten Bild.
    'assets/later-c.js': chunk('assets/later-c.js', 'ghijkl', { moduleIds: ['/p/node_modules/shiki/dist/x.js'] }),
    'assets/style.css': { type: 'asset', fileName: 'assets/style.css' }
  }

  it('zählt den Einstieg und seine statischen Importe, nicht das Nachgeladene', () => {
    expect(entryReport(bundle)).toMatchObject({
      name: 'index',
      entry: 'assets/index-a.js',
      eagerBytes: 6,
      eagerPackages: ['@xterm/xterm', 'pinia']
    })
  })

  it('nennt Dateien und eigene Module des Einstiegs und trennt Texte vom übrigen Code', () => {
    const texts = '/p/src/shared/i18n/de/start.ts'
    const vue = '/p/src/renderer/src/App.vue?vue&type=script'
    const pinia = '/p/node_modules/pinia/dist/pinia.js'
    const eager = {
      ...bundle,
      'assets/shared-b.js': chunk('assets/shared-b.js', 'ef', {
        moduleIds: [texts, vue, pinia, '\0virtual'],
        modules: { [texts]: { renderedLength: 40 }, [vue]: { renderedLength: 7 }, [pinia]: { renderedLength: 3 } }
      })
    }
    expect(entryReport(eager, '/p')).toMatchObject({
      eagerFiles: 2,
      eagerModules: ['src/main.ts', 'src/renderer/src/App.vue', 'src/shared/i18n/de/start.ts'],
      eagerSource: { texts: 40, code: 10 }
    })
  })

  it('nennt alle gebündelten Pakete, auch die nachgeladenen', () => {
    expect(entryReport(bundle)?.bundledPackages).toEqual(['@xterm/xterm', 'pinia', 'shiki'])
  })

  it('gibt keinen Bericht ohne Einstieg', () => {
    expect(entryReport({ 'assets/x.js': chunk('assets/x.js', 'a') })).toBeUndefined()
  })
})

describe('gebündelte Pakete', () => {
  it('liest toolingDependencies aus der Konfiguration von fallow, ohne Kommentarzeilen', () => {
    const text = '{\n  // Kommentar\n  "framework": [{ "toolingDependencies": ["vue", "pinia"] }, { "name": "x" }]\n}'
    expect(toolingDependencies(text)).toEqual(['vue', 'pinia'])
  })

  it('meldet ein gebündeltes Paket aus devDependencies, das die Liste nicht nennt', () => {
    const reports = [{ bundledPackages: ['pinia', 'pele', 'valibot', '@vue/shared'] }]
    const devDependencies = { pinia: '1', pele: '1' }
    expect(unlistedBundledPackages(reports, devDependencies, ['pinia'])).toEqual(['pele'])
    expect(unlistedBundledPackages(reports, devDependencies, ['pinia', 'pele'])).toEqual([])
  })
})
