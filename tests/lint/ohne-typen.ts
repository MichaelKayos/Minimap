// ESLint für Tests, die Grenzen an ausgedachten Dateien prüfen (`…/probe.ts`).
// Die typbasierten Regeln (codebase-quality/65) brauchen eine Datei, die ein
// tsconfig kennt; eine ausgedachte kennt keins, und ESLint meldete statt der
// Grenze einen Fehler beim Lesen. Die Grenzen brauchen keine Typen: Hier sind
// Typinformation und die drei Regeln aus. Sie prüft tests/lint/typbasiert.test.ts.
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
