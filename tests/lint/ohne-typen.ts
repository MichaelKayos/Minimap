// ESLint für ausgedachte Dateien. Die echte Konfiguration schon beim Laden der
// Suite übernehmen, damit der erste Test nicht selbst Vite und den IPC-Vertrag lädt.
import { ESLint } from 'eslint'
import config from '../../eslint.config.js'

export function eslintWithoutTypes(options: ESLint.Options = {}): ESLint {
  return new ESLint({
    cwd: process.cwd(),
    overrideConfigFile: true,
    baseConfig: config,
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
