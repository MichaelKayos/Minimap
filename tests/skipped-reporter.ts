/**
 * Nennt am Ende von `npm test`, welche Tests übersprungen wurden und warum
 * (Feinschliff 21). Ein Test gibt den Grund mit `skip('…')` an; ohne Grund
 * steht das dabei, damit es auffällt.
 */
import type { Reporter, TestModule } from 'vitest/node'

export default class SkippedReporter implements Reporter {
  onTestRunEnd(modules: ReadonlyArray<TestModule>): void {
    const skipped: string[] = []
    for (const module of modules) {
      for (const test of module.children.allTests()) {
        const result = test.result()
        if (result.state !== 'skipped') continue
        const file = module.moduleId.replace(/\\/g, '/').replace(/^.*?\/(src|tests)\//, '$1/')
        skipped.push(`  ${file} › ${test.fullName}\n      Grund: ${result.note ?? 'nicht angegeben'}`)
      }
    }
    if (!skipped.length) return
    console.log(`\nÜbersprungen: ${skipped.length} Tests\n${skipped.join('\n')}\n`)
  }
}
