// Deckel für `max-lines` (codebase-quality/89): die Zahl der Dateien über der Zeilengrenze darf nur fallen.
// `scripts/quality/quality.mjs` wendet die Prüfung auf die Warnungen des letzten `npm run lint` an.

/**
 * Die Dateien mit einer `max-lines`-Warnung aus einem ESLint-Ergebnis (`--format json`, auch das der Eigenform).
 * `results`: Liste von `{ filePath, messages: [{ ruleId }] }`. Rückgabe: Pfade, sortiert, je Datei einmal.
 */
export function maxLinesFiles(results) {
  const files = results.filter((r) => r.messages.some((m) => m.ruleId === 'max-lines')).map((r) => r.filePath)
  return [...new Set(files)].sort()
}

/**
 * Urteil über die Zahl der Dateien über der Grenze.
 * `files`: die Pfade aus `maxLinesFiles`. `max`: der Deckel.
 * Rückgabe: `status` `ok`, `lower` (unter dem Deckel: Hinweis, ihn zu senken, kein Fehler) oder `over` (darüber);
 * dazu `message` auf Deutsch und `exit` (0 oder 1).
 */
export function judgeMaxLines(files, max) {
  const found = files.length
  if (found === max) {
    return { status: 'ok', exit: 0, message: `${found} Dateien über der Zeilengrenze, Deckel ${max}: in Ordnung.` }
  }
  if (found < max) {
    return {
      status: 'lower',
      exit: 0,
      message: `${found} Dateien über der Zeilengrenze, der Deckel steht auf ${max}: MAX_LONG_FILES in scripts/quality/quality.mjs auf ${found} senken.`
    }
  }
  const list = files.map((f) => `  ${f}`).join('\n')
  return {
    status: 'over',
    exit: 1,
    message: `${list}\n\n${found} Dateien über der Zeilengrenze, Deckel ${max}: Es kam eine hinzu. Die Datei teilen (jede Änderung an einer Datei über der Grenze teilt sie mit).`
  }
}

/**
 * Urteil, wenn der Bericht von `npm run lint` fehlt (`reports/eslint-max-lines.json`).
 * `ci`: läuft die Prüfung in der CI (`CI=true`)? Dann ein Fehler (`exit` 1), sonst ein Hinweis (`exit` 0).
 * Rückgabe: `status` `unmeasured`, dazu `message` auf Deutsch und `exit`.
 */
export function judgeMissingMaxLinesReport(ci = false) {
  return {
    status: 'unmeasured',
    exit: ci ? 1 : 0,
    message: `Kein Bericht von \`npm run lint\` (reports/eslint-max-lines.json): der Deckel wird ${ci ? 'in der CI als Fehler gewertet' : 'nicht geprüft'}. Erst \`npm run lint\` ausführen.`
  }
}
