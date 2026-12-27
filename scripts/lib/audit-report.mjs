// Urteil über `fallow audit --format json` (infrastructure/37) für `npm run quality:change`. Es trennt sichere neue Befunde
// von solchen, die allein aus geschätzter Coverage kommen, und nennt geerbte nur als Zahl. fallow selbst lässt neue
// Komplexität in Testdateien durchgehen (`gate_exemption: test-file`), `fallow health` in der CI nicht. Darum zählt hier
// jeder sichere neue Komplexitätsbefund; für alles andere gilt das Urteil von fallow.

const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value)
const list = (value) => (Array.isArray(value) ? value.filter(isObject) : [])

/** Ohne Angabe gilt ein Befund als neu. */
const isNew = (finding) => finding.introduced !== false

/** Nur die CRAP-Schwelle ist überschritten, und ihre Coverage ist geschätzt statt gemessen. */
const isEstimated = (finding) =>
  finding.exceeded === 'crap' && String(finding.coverage_source ?? '').startsWith('estimated')

/** Was die Zeile eines Befunds schon nennt oder was nur Werkzeuge brauchen. */
const HIDDEN = new Set([
  'path',
  'from_path',
  'finding_id',
  'effective_severity',
  'fingerprint',
  'confidence',
  'agent_disposition'
])

/** Wo ein Befund steht; je Art in einem anderen Feld. */
function placeOf(finding) {
  if (Array.isArray(finding.files)) return finding.files.join(' → ')
  const places = finding.instances ?? finding.locations ?? finding.imported_from
  if (Array.isArray(places)) {
    return places.map((at) => `${at.file ?? at.path}:${at.start_line ?? at.line}`).join(', ')
  }
  const path = finding.path ?? finding.from_path ?? ''
  return finding.line ? `${path}:${finding.line}` : path
}

/** Eine Zeile je Befund: Art, Ort und seine Textangaben (Name, Ziel, Zone …). */
function describe(kind, finding) {
  const texts = Object.entries(finding).filter(([key, value]) => typeof value === 'string' && !HIDDEN.has(key))
  return `  ${kind}: ${placeOf(finding)} ${texts.map(([key, value]) => `${key}=${value}`).join(' ')}`.trimEnd()
}

function describeComplexity({ path, line, name, exceeded, cyclomatic, cognitive, crap, line_count }) {
  const values = [`zyklomatisch ${cyclomatic}`, `kognitiv ${cognitive}`]
  if (typeof crap === 'number') values.push(`CRAP ${crap}`)
  if (exceeded === 'file_lines') values.push(`${line_count} Zeilen`)
  return `  complexity: ${path}:${line} ${name} (über der Schwelle: ${exceeded}; ${values.join(', ')})`
}

/** Alle Befunde außer Komplexität mit ihrer Art. `workspace_diagnostics` sind Meldungen über den Lauf, keine Befunde. */
function otherFindings({ dead_code, duplication, complexity, diff_risk }) {
  return [
    ...Object.entries(dead_code ?? {})
      .filter(([kind]) => kind !== 'workspace_diagnostics')
      .flatMap(([kind, findings]) => list(findings).map((finding) => ({ kind, finding }))),
    ...list(duplication?.clone_groups).map((finding) => ({ kind: 'duplication', finding })),
    ...list(complexity?.styling_findings).map((finding) => ({ kind: 'styling', finding })),
    ...list(diff_risk?.findings).map((finding) => ({ kind: 'diff_risk', finding }))
  ]
}

/** Trägt der Bericht Urteil, Zählung und alle Abschnitte, die nicht ausdrücklich ausgelassen sind? */
function isAuditReport(report) {
  if (!isObject(report) || !['pass', 'warn', 'fail'].includes(report.verdict)) return false
  if (!isObject(report.attribution) || !isObject(report.summary)) return false
  // Ohne geänderte Datei läuft keine Analyse, und die Abschnitte fehlen.
  if (report.changed_files_count === 0) return true
  return ['dead_code', 'duplication', 'complexity'].every(
    (section) => isObject(report[section]) || report.summary[`${section}_skipped`] === true
  )
}

const block = (title, lines) => (lines.length > 0 ? [`${title} (${lines.length}):`, ...lines, ''] : [])

/**
 * Urteil über die Ausgabe `text` von `fallow audit --format json`.
 * Rückgabe: `exit` (0 in Ordnung, 1 neuer Befund, 2 Bericht nicht lesbar) und `message` auf Deutsch.
 */
export function judgeAudit(text) {
  let report
  try {
    report = JSON.parse(text)
  } catch {
    return { exit: 2, message: 'fallow audit lieferte kein lesbares JSON.' }
  }
  if (!isAuditReport(report)) {
    return {
      exit: 2,
      message: 'Der Bericht von fallow audit hat nicht den erwarteten Aufbau (Urteil oder Abschnitt fehlt).'
    }
  }
  const complexity = list(report.complexity?.findings).filter(isNew)
  const others = otherFindings(report).filter(({ finding }) => isNew(finding))
  const blocks = ({ finding }) => finding.effective_severity !== 'warn'
  const line = ({ kind, finding }) => describe(kind, finding)

  const certain = [
    ...others.filter(blocks).map(line),
    ...complexity.filter((finding) => !isEstimated(finding)).map(describeComplexity)
  ]
  const estimated = complexity.filter(isEstimated).map(describeComplexity)
  const hints = others.filter((entry) => !blocks(entry)).map(line)
  const inherited = Object.entries(report.attribution)
    .filter(([key]) => key.endsWith('_inherited'))
    .reduce((sum, [, count]) => sum + count, 0)

  const failed = certain.length > 0 || report.verdict === 'fail'
  const verdict = failed
    ? 'Es kam etwas hinzu: Befund beheben, Funktion teilen oder testen.'
    : 'Kein sicherer neuer Befund.'
  return {
    exit: failed ? 1 : 0,
    message: [
      ...block('Neue Befunde', certain),
      ...(failed && certain.length === 0
        ? ['fallow meldet „fail“ ohne einen neuen Befund, den dieses Skript kennt.', '']
        : []),
      ...block('Nur aus geschätzter Coverage, nicht blockierend; die CI misst sie', estimated),
      ...block('Hinweise von fallow, nicht blockierend', hints),
      `Geerbte Befunde in den geänderten Dateien: ${inherited}`,
      verdict
    ].join('\n')
  }
}

/**
 * Urteil über den Lauf von `fallow audit --format json` (Ergebnis von `spawnSync`). fallow endet mit 0 (keine Befunde)
 * oder 1 (Befunde); alles andere, auch ein Abbruch, ist ein Fehler des Werkzeugs (2).
 */
export function judgeAuditRun({ status, stdout, error }) {
  if (error || (status !== 0 && status !== 1)) {
    return {
      exit: 2,
      message: `fallow audit ist gescheitert (Exit ${status ?? 'keiner'}): ${error?.message ?? stdout}`
    }
  }
  const { exit, message } = judgeAudit(stdout)
  // Meldet fallow Befunde, bleibt es dabei, auch wenn der Bericht etwas anderes nahelegt.
  return { exit: exit === 0 ? status : exit, message }
}
