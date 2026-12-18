// ESLint für Tests, die Grenzen an ausgedachten Dateien prüfen (`…/probe.ts`). Seit infrastructure/24 hat ESLint keine
// Typinformation mehr (die typbasierten Regeln prüft oxlint, tests/lint/typbasiert.test.ts); der Helfer schaltet sie
// für alle Fälle trotzdem ausdrücklich ab, damit eine ausgedachte Datei nie ein tsconfig braucht.
import { ESLint } from 'eslint'

export function eslintWithoutTypes(options: ESLint.Options = {}): ESLint {
  return new ESLint({
    cwd: process.cwd(),
    ...options,
    overrideConfig: {
      files: ['src/**/*.{ts,vue}', 'tests/**/*.ts'],
      languageOptions: { parserOptions: { projectService: false } },
      rules: {
        '@typescript-eslint/no-floating-promises': 'off',
        '@typescript-eslint/no-misused-promises': 'off',
        '@typescript-eslint/switch-exhaustiveness-check': 'off'
      }
    }
  })
}
