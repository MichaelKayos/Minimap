// Die Fälle, die `grenzen` und `luecken-der-regeln` teilen: ausgedachte Dateien (`probe.ts`) je Ort,
// an denen ESLint den Text prüft, als stünde er dort. Es sind keine Dateien des Quelltexts: Ein Umzug
// unter src/ bricht sie nicht (codebase-quality/74). Nur die Ordner zählen, die die Regeln nennen.
import { globSync } from 'node:fs'
import { dirname, relative, sep } from 'node:path'
import { eslintWithoutTypes } from './ohne-typen'

export const probe = {
  // Hauptprozess
  main: 'src/main/sessions/probe.ts',
  mainTest: 'src/main/sessions/probe.test.ts',
  mainRoot: 'src/main/probe.ts',
  environment: 'src/main/environment/probe.ts',
  page: 'src/main/page/probe.ts',
  windows: 'src/main/windows/probe.ts',
  menu: 'src/main/menu/probe.ts',
  explorer: 'src/main/explorer/probe.ts',
  workflow: 'src/main/workflow/probe.ts',
  workflowTest: 'src/main/workflow/probe.test.ts',
  setup: 'src/main/setup/probe.ts',
  app: 'src/main/app/probe.ts',
  ipc: 'src/main/ipc/probe.ts',
  ipcRoute: 'src/main/ipc/routes/probe.ts',
  ports: 'src/main/ports/probe.ts',
  // Adapter
  electronAdapter: 'src/main/adapters/electron/probe.ts',
  ptyAdapter: 'src/main/adapters/node-pty/probe.ts',
  platformAdapter: 'src/main/adapters/platform/probe.ts',
  chokidarAdapter: 'src/main/adapters/chokidar/probe.ts',
  filesAdapter: 'src/main/adapters/node-files/probe.ts',
  claudeDataAdapter: 'src/main/adapters/claude-data/probe.ts',
  // übrige Schichten und Tests
  shared: 'src/shared/probe.ts',
  preload: 'src/preload/probe.ts',
  renderer: 'src/renderer/src/probe/probe.ts',
  rendererTest: 'src/renderer/src/probe/probe.test.ts',
  rendererApi: 'src/renderer/src/app/probe.ts',
  vue: 'src/renderer/src/components/Probe.vue',
  unitTest: 'tests/unit/main/probe.test.ts'
}

const eslint = eslintWithoutTypes()

/** Die Befunde, nach Regel sortiert: So bleibt die Reihenfolge fest, wenn eine Zeile zwei Regeln trifft. */
export async function findings(filePath: string, code: string, linter = eslint): Promise<string[]> {
  const [result] = await linter.lintText(code, { filePath })
  return (result?.messages ?? []).map((message) => `${message.ruleId}: ${message.message}`).sort()
}

/** Eine Zeile TypeScript als Inhalt der Datei; in .vue-Dateien steht sie im Skript. */
export function source(file: string, line: string): string {
  return file.endsWith('.vue')
    ? `<script setup lang="ts">\n${line}\n</script>\n<template><span /></template>\n`
    : `${line}\n`
}

/**
 * Der Importpfad von `from` zu einer Datei, die es gibt und auf das Muster passt: Eine Regel der Grenzen
 * (boundaries) liest den Ort des Ziels, ein ausgedachtes Ziel kennt sie nicht. Das Muster nennt den Ordner,
 * nicht die Datei, damit ein Umzug innerhalb des Ordners nichts bricht.
 */
export function importPath(from: string, glob: string): string {
  const target = globSync(glob).find((file) => /\.(ts|vue)$/.test(file) && !/\.(test|d)\.ts$/.test(file))
  if (target === undefined) throw new Error(`Keine Datei für ${glob}: Der Ordner, den eine Regel nennt, fehlt.`)
  const path = relative(dirname(from), target.replace(/\.ts$/, '')).split(sep).join('/')
  return path.startsWith('.') ? path : `./${path}`
}
