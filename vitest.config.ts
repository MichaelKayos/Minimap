import { configDefaults, defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    // Worktrees anderer Sessions liegen im Projektordner und haben eigene Tests.
    exclude: [...configDefaults.exclude, '.claude/worktrees/**'],
    // Am Ende: welche Tests übersprungen wurden und warum.
    reporters: ['default', './tests/skipped-reporter.ts']
  }
})
