import { expect, it } from 'vitest'
import { sources } from './quellen'

/** Befehlszeilen und Rohantworten gehören ausschließlich dem Adapter. Auch weitere Nutzer
 * wie der persönliche Arbeitsstand sprechen nur mit dem fachlichen Client. */
it('hält die GitHub-CLI und ihre Befehlsargumente im Adapter', () => {
  const outside = sources.filter(
    ({ file }) => file.startsWith('src/main/') && !file.startsWith('src/main/adapters/github-cli/')
  )
  const violations = outside.filter(({ text }) =>
    /['"](?:[^'"\s]+[\\/])?gh(?:\.exe)?['"]|\b(?:GitHubCall|systemGh|GH_PROMPT_DISABLED)\b|from\s+['"][^'"]*github-cli\//.test(
      text
    )
  )
  expect(violations.map(({ file }) => file)).toEqual([])
})
