import { expect, it } from 'vitest'
import { sources } from './quellen'

/** Befehlszeile, Umgebung und Fehlertexte von `az` gehören nur dem Adapter (azure-devops/02, ADR 0057). */
it('hält die az CLI und ihre Argumente im Adapter', () => {
  const outside = sources.filter(
    ({ file }) => file.startsWith('src/main/') && !file.startsWith('src/main/adapters/azure-cli/')
  )
  const violations = outside.filter(
    ({ file, text }) =>
      /\b(?:azure\.cli|AZURE_EXTENSION_USE_DYNAMIC_INSTALL|AZURE_DEVOPS_EXT_PAT|runAz)\b|['"]--org\b/.test(text) ||
      // Gewählt wird der Adapter nur im Zusammenbau.
      (file !== 'src/main/app/host-parts.ts' && /from\s+['"][^'"]*azure-cli/.test(text))
  )
  expect(violations.map(({ file }) => file)).toEqual([])
})
