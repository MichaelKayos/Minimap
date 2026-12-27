import { defineConfig } from 'vitest/config'
import base from './vitest.config'

// Für Stryker (testing/103): die Projekte node, dom, renderer-node und ssr ohne die langsamen Regeln aus tests/lint/ und ohne
// Coverage; der Rest wie in vitest.config.ts.
const keep = new Set(['node', 'dom', 'renderer-node', 'ssr'])

export default defineConfig({
  ...base,
  test: {
    ...base.test,
    coverage: undefined,
    projects: (base.test?.projects ?? []).filter(
      (project) => typeof project === 'object' && 'test' in project && keep.has(project.test?.name as string)
    )
  }
})
