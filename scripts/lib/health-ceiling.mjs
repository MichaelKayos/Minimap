// Deckel für Komplexität und CRAP (codebase-quality/62): die Zahl der Funktionen über einer Schwelle in
// `fallow health` darf nur fallen. Bei 0 wird jeder Befund ein Fehler und der Deckel entfällt (Entscheidung vom
// 10. Dezember 2026). `scripts/quality/quality.mjs` wendet die Prüfung auf den echten Bericht an.

/**
 * Urteil über die Zahl der Funktionen über einer Schwelle.
 * `report`: `summary` (`functions_above_threshold`, `istanbul_matched`) und `findings` aus `fallow health --format json`.
 * `max`: der Deckel.
 * `ci`: läuft die Prüfung in der CI (`CI=true`)? Dann ist ein fehlender Messwert (`unmeasured`) ein Fehler, sonst ein Hinweis.
 * Rückgabe: `status` `ok`, `unmeasured` (Coverage trifft keine Funktion, der Deckel gilt nicht), `lower`
 * (unter dem Deckel: Hinweis, ihn zu senken; kein Fehler, weil die Coverage je System verschieden ist) oder `over` (darüber); dazu `message` auf Deutsch und `exit` (0 oder 1).
 */
export function judgeHealth(report, max, ci = false) {
  const { summary, findings } = report
  const found = summary.functions_above_threshold
  if (!summary.istanbul_matched) {
    return {
      status: 'unmeasured',
      exit: ci ? 1 : 0,
      message: `Die Coverage trifft keine Funktion (fehlt oder stammt aus einem anderen Ordner): CRAP wäre geschätzt, der Deckel (${max}) gilt nur gemessen und wird ${ci ? 'in der CI als Fehler gewertet' : 'nicht geprüft'}. Erst \`npm test\` ausführen.`
    }
  }
  if (found === max) {
    return { status: 'ok', exit: 0, message: `${found} Funktionen über einer Schwelle, Deckel ${max}: in Ordnung.` }
  }
  if (found < max) {
    const strict = found === 0 ? ' Keine Funktion mehr darüber: `fallow health` ohne Deckel als Fehler werten.' : ''
    return {
      status: 'lower',
      exit: 0,
      message: `${found} Funktionen über einer Schwelle, der Deckel steht auf ${max}: MAX_HEALTH_FINDINGS in scripts/quality/quality.mjs auf ${found} senken (das größte Ergebnis aus der CI unter Windows und macOS).${strict}`
    }
  }
  const list = findings.map((f) => `  ${f.path}:${f.line} ${f.name}`).join('\n')
  return {
    status: 'over',
    exit: 1,
    message: `${list}\n\n${found} Funktionen über einer Schwelle, Deckel ${max}: Es kam etwas hinzu. Funktion teilen oder testen (\`npm run quality -- health\` zeigt Einzelheiten).`
  }
}
