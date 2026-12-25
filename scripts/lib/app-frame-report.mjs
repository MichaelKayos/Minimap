// Liest den Bericht von `fallow architecture --boundaries --format json` für die Grenze des App-Rahmens
// (oberflaechen-architektur/17). Der Vergleich mit den Ausgangslisten steht in app-frame.mjs.

/** Die Verstöße als `<von> → <nach>` in `found`; ist der Bericht nicht lesbar, stattdessen `message` auf Deutsch. */
export function readBoundaryReport(text) {
  let report
  try {
    report = JSON.parse(text)
  } catch {
    return { message: 'fallow architecture lieferte kein lesbares JSON.' }
  }
  const violations = report?.boundary_violations
  if (!Array.isArray(violations)) {
    return {
      message: 'Der Bericht von fallow architecture hat nicht den erwarteten Aufbau (boundary_violations fehlt).'
    }
  }
  return { found: violations.map(({ from_path, to_path }) => `${from_path} → ${to_path}`) }
}
