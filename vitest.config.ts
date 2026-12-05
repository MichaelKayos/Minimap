import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    // Am Ende: welche Tests übersprungen wurden und warum.
    reporters: ['default', './tests/skipped-reporter.ts']
  }
})
