// Signale aus den Claude-Code-Sitzungen, Commits und CI-Läufen eines Pull Requests für `pr-retro`
// (`npm run pr:sitzungen`). Nur Zählungen und Kennungen: kein Text aus Nachrichten, keine Argumente aus Befehlen,
// keine Pfade unter dem Home-Ordner. Das Zeilenformat der Transkripte ist intern und kann sich mit jedem Release
// von Claude Code ändern; darum wird jedes Feld geprüft und Unbekanntes übergangen.

/** Die Marke, die Claude Code einträgt, wenn der Nutzer einen Lauf abbricht (Esc), auch „… for tool use“. */
const INTERRUPTED = /^\[Request interrupted by user[^\]]*\]$/

/** Einschübe in Eingaben, die das Harness anhängt (Erinnerungen, Benachrichtigungen, Ausgaben lokaler Befehle). */
const HIDDEN_BLOCKS = /<([a-z-]+)>[\s\S]*?<\/\1>/g

/** Anfänge, mit denen eine Nachricht des Nutzers eine Antwort korrigiert (Heuristik, Deutsch und Englisch). */
const CORRECTION_START =
  /^(no\b|nope\b|nein\b|stop\b|wait\b|warte\b|halt\b|don'?t\b|do not\b|nicht\b|falsch\b|wrong\b|actually\b|eigentlich\b|instead\b|stattdessen\b|undo\b|revert\b|that'?s not\b|das ist nicht\b|das war nicht\b|you (forgot|missed|didn'?t)\b|du hast (vergessen|nicht)\b)/

/** Wendungen mitten in einer Nachricht, die auf eine Korrektur deuten. */
const CORRECTION_ANYWHERE = /\b(i said|i told you|ich sagte|hab(e)? (doch|ja) gesagt|not what i|nicht was ich)\b/

const DAY = 24 * 60 * 60 * 1000

/**
 * @param {unknown} value
 * @returns {value is Record<string, unknown>}
 */
function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** @param {unknown} value */
function stringOr(value, fallback = '') {
  return typeof value === 'string' ? value : fallback
}

/**
 * Der Ordnername, unter dem Claude Code die Sitzungen eines Ordners ablegt: jedes Zeichen außer Buchstaben und
 * Ziffern wird `-` (`C:\Projects\Minimap\.claude` → `C--Projects-Minimap--claude`).
 * @param {string} path
 */
export function encodeProjectDir(path) {
  return path.replace(/[\\/]+$/, '').replace(/[^A-Za-z0-9]/g, '-')
}

/**
 * Zerlegt eine JSONL-Datei in Zeilen-Objekte; unlesbare Zeilen (etwa die letzte einer laufenden Sitzung) zählen nur.
 * Zeilen mit gleicher `uuid` (nach einer Kompaktierung erhalten) zählen einmal.
 * @param {string} text
 */
export function parseLines(text) {
  /** @type {Record<string, unknown>[]} */
  const lines = []
  const seen = new Set()
  let bad = 0
  for (const raw of text.split('\n')) {
    if (!raw.trim()) continue
    let value
    try {
      value = JSON.parse(raw)
    } catch {
      bad++
      continue
    }
    if (!isRecord(value)) {
      bad++
      continue
    }
    const uuid = value['uuid']
    if (typeof uuid === 'string') {
      if (seen.has(uuid)) continue
      seen.add(uuid)
    }
    lines.push(value)
  }
  return { lines, bad }
}

/**
 * Gehört der Branch zum PR: der Kopf-Branch, ein Teil-Branch `pr-<n>/…` oder einer der ausdrücklich genannten?
 * @param {string} branch
 * @param {{ head: string, number?: number, also?: string[] }} pr
 */
export function branchOfPr(branch, pr) {
  if (!branch) return false
  if (branch === pr.head) return true
  if (pr.number !== undefined && branch.startsWith(`pr-${pr.number}/`)) return true
  return (pr.also ?? []).includes(branch)
}

/** @param {unknown} content */
function textOf(content) {
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return ''
  return content.map((block) => (isRecord(block) && typeof block['text'] === 'string' ? block['text'] : '')).join(' ')
}

/** @param {unknown} content */
function blocksOf(content) {
  return Array.isArray(content) ? content.filter(isRecord) : []
}

/**
 * Der Text einer Nachricht, die ein Mensch schrieb, ohne die Einschübe des Harness; sonst `undefined`.
 * Neuere Fassungen tragen `origin.kind`; ältere erkennt die Heuristik (kein Meta, kein Werkzeugergebnis, kein Tag).
 * @param {Record<string, unknown>} line
 */
export function humanText(line) {
  if (line['type'] !== 'user' || line['isMeta'] === true || line['isCompactSummary'] === true) return undefined
  // In einem Subagenten schreibt die aufrufende Sitzung, nie ein Mensch.
  if (line['isSidechain'] === true) return undefined
  const message = isRecord(line['message']) ? line['message'] : {}
  const content = message['content']
  if (blocksOf(content).some((block) => block['type'] === 'tool_result')) return undefined
  const text = textOf(content)
  const origin = isRecord(line['origin']) ? line['origin'] : undefined
  if (origin) return origin['kind'] === 'human' ? text.replace(HIDDEN_BLOCKS, '').trim() : undefined
  const trimmed = text.trim()
  if (!trimmed || trimmed.startsWith('<') || INTERRUPTED.test(trimmed)) return undefined
  if (trimmed.startsWith('This session is being continued')) return undefined
  return trimmed
}

/**
 * Deutet die Nachricht auf eine Korrektur der vorigen Antwort? Grobe Heuristik, zählt nur.
 * @param {string} text
 */
export function isCorrection(text) {
  const start = text.trim().toLowerCase().slice(0, 200)
  return CORRECTION_START.test(start) || CORRECTION_ANYWHERE.test(start)
}

const SAFE_TOKEN = /^[\w.:@/-]+$/

/** Programme, deren erstes Wort ein Unterbefehl ist; bei allen anderen wäre es ein Argument und bleibt weg. */
const WITH_SUBCOMMAND = new Set(['git', 'npm', 'pnpm', 'yarn', 'npx', 'docker', 'cargo', 'go'])

/** @param {string} token */
function base(token) {
  return (token.split(/[\\/]/).pop() ?? token).replace(/\.(exe|cmd|ps1|bat)$/i, '')
}

/**
 * Der Schlüssel eines Shell-Befehls ohne Argumente: das Programm, bei bekannten Werkzeugen mit Unterbefehl
 * (`npm run check:fast`, `gh pr checks`, `git push`, `node pr-record.mjs`), sonst allein (`echo`, `grep`).
 * Vorangestellte `cd …`-Teile und Umgebungsvariablen fallen weg.
 * @param {string} command
 */
export function commandKey(command) {
  const tokens = tokensOf(firstSegment(command))
  const program = tokens[0] ? base(tokens[0]) : ''
  if (!program || !SAFE_TOKEN.test(program)) return '?'
  return keyParts(program, tokens.slice(1)).filter(Boolean).join(' ')
}

/**
 * Der erste Teil eines Befehls, der etwas tut: ohne `cd …`, Variablen und was nach einer Pipe kommt.
 * @param {string} command
 */
function firstSegment(command) {
  const segments = command.split(/&&|\|\||;|\n/).map((segment) => (segment.split('|')[0] ?? '').trim())
  const setup = /^(cd|pushd|set|export|Set-Location)\b|^\$env:/i
  return segments.find((segment) => segment && !setup.test(segment)) ?? ''
}

/**
 * Die Wörter eines Befehls ohne Anführungszeichen und Umgebungsvariablen; ein Programm in Anführungszeichen bleibt
 * ein Wort.
 * @param {string} segment
 */
function tokensOf(segment) {
  const quoted = /^(["'])(.*?)\1\s*(.*)$/.exec(segment)
  const words = quoted ? [quoted[2] ?? '', ...(quoted[3] ?? '').split(/\s+/)] : segment.split(/\s+/)
  return words
    .map((token) => token.replace(/^["']|["']$/g, ''))
    .filter((token) => token && !/^[A-Z_][A-Z0-9_]*=/.test(token))
}

/** @param {string | undefined} token */
function word(token) {
  return token && /^[a-z][\w:.-]*$/i.test(token) ? token : undefined
}

/**
 * @param {string} program
 * @param {string[]} rest
 * @returns {(string | undefined)[]}
 */
function keyParts(program, rest) {
  if (['npm', 'pnpm', 'yarn'].includes(program) && rest[0] === 'run') return [program, 'run', word(rest[1])]
  if (program === 'gh') return [program, word(rest[0]), word(rest[1])]
  if (program === 'node') return [program, rest[0] && SAFE_TOKEN.test(base(rest[0])) ? base(rest[0]) : undefined]
  return WITH_SUBCOMMAND.has(program) ? [program, word(rest[0])] : [program]
}

/** @param {unknown} value */
function time(value) {
  const ms = typeof value === 'string' ? Date.parse(value) : Number.NaN
  return Number.isNaN(ms) ? undefined : ms
}

/**
 * @typedef {{ slowToolMs?: number, idleMs?: number, since?: number, until?: number, wholeSession?: boolean }} Limits
 */

const COUNTED = /** @type {const} */ ([
  'humanMessages',
  'corrections',
  'assistantMessages',
  'toolCalls',
  'toolErrors',
  'rejections',
  'interruptions',
  'compactions',
  'slowTools',
  'ciChecks',
  'ciFailuresSeen'
])

/** @typedef {typeof COUNTED[number]} Counted */

/** @param {Record<string, number>} counts @param {string} key */
function bump(counts, key) {
  counts[key] = (counts[key] ?? 0) + 1
}

/** @param {Record<string, unknown>} line @param {{ number?: number }} pr */
function isPrLink(line, pr) {
  return line['type'] === 'pr-link' && pr.number !== undefined && line['prNumber'] === pr.number
}

/**
 * Die Zeilen ab dem Beitritt zum PR (oder alle, mit `wholeSession`) im Zeitfenster `since`…`until`.
 * @param {Record<string, unknown>[]} lines
 * @param {{ head: string, number?: number, also?: string[] }} pr
 * @param {Limits} limits
 */
function linesInScope(lines, pr, limits) {
  const joined = lines.findIndex((line) => branchOfPr(stringOr(line['gitBranch']), pr) || isPrLink(line, pr))
  const since = limits.since ?? -Infinity
  const until = limits.until ?? Infinity
  return lines.slice(limits.wholeSession || joined === -1 ? 0 : joined).filter((line) => {
    const at = time(line['timestamp']) ?? since
    return at >= since && at <= until
  })
}

function newTally() {
  return {
    /** @type {Record<string, number>} */
    counts: Object.fromEntries(COUNTED.map((key) => [key, 0])),
    prLinked: false,
    matchedLines: 0,
    /** @type {Map<string, { key: string, at: number | undefined }>} */
    calls: new Map(),
    /** @type {Record<string, number>} */
    failing: {},
    /** @type {Record<string, number>} */
    skills: {},
    /** @type {Record<string, number>} */
    tools: {},
    /** @type {Set<string>} */
    otherBranches: new Set(),
    /** @type {string[]} */
    errorTimes: [],
    /** @type {number[]} */
    stamps: []
  }
}

/** @typedef {ReturnType<typeof newTally>} Tally */

/** @param {Tally} tally @param {unknown[]} blocks @param {number | undefined} at */
function countToolUses(tally, blocks, at) {
  for (const block of blocks) {
    if (!isRecord(block) || block['type'] !== 'tool_use') continue
    bump(tally.counts, 'toolCalls')
    const name = stringOr(block['name'], '?')
    bump(tally.tools, name)
    const input = isRecord(block['input']) ? block['input'] : {}
    if (name === 'Skill' && typeof input['skill'] === 'string') bump(tally.skills, input['skill'])
    const key = typeof input['command'] === 'string' ? commandKey(input['command']) : name
    tally.calls.set(stringOr(block['id']), { key, at })
  }
}

/**
 * Wie ein Werkzeugergebnis endete: abgebrochen, abgelehnt (Berechtigung), gescheitert oder gut.
 * @param {Record<string, unknown>} line
 * @param {Record<string, unknown>} block
 */
function outcomeOf(line, block) {
  if (INTERRUPTED.test(textOf(block['content']).trim())) return 'interruptions'
  const decision = isRecord(line['permissionDecision']) ? line['permissionDecision']['decision'] : undefined
  if (line['toolDenialKind'] || decision === 'reject') return 'rejections'
  return block['is_error'] === true ? 'toolErrors' : undefined
}

/**
 * @param {Tally} tally
 * @param {Record<string, unknown>} line
 * @param {Record<string, unknown>} block
 * @param {{ at: number | undefined, slowToolMs: number }} context
 */
function countResult(tally, line, block, { at, slowToolMs }) {
  const call = tally.calls.get(stringOr(block['tool_use_id']))
  const key = call?.key ?? '?'
  if (call?.at !== undefined && at !== undefined && at - call.at > slowToolMs) bump(tally.counts, 'slowTools')
  countCi(tally, key, block)
  const outcome = outcomeOf(line, block)
  if (outcome) bump(tally.counts, outcome)
  if (outcome === 'toolErrors') countFailure(tally, key, at)
}

/**
 * Ein Blick auf die CI (`gh run …`, `gh pr checks`, `npm run ci:fehler`) und ob er Rotes zeigte.
 * @param {Tally} tally
 * @param {string} key
 * @param {Record<string, unknown>} block
 */
function countCi(tally, key, block) {
  if (!/^(gh run|gh pr checks|npm run ci:fehler)/.test(key)) return
  bump(tally.counts, 'ciChecks')
  if (/\b(fail|failed|failure|failing)\b/i.test(textOf(block['content']))) bump(tally.counts, 'ciFailuresSeen')
}

/** @param {Tally} tally @param {string} key @param {number | undefined} at */
function countFailure(tally, key, at) {
  bump(tally.failing, key)
  if (at !== undefined) tally.errorTimes.push(new Date(at).toISOString())
}

/**
 * @param {Tally} tally
 * @param {Record<string, unknown>} line
 * @param {{ at: number | undefined, slowToolMs: number }} context
 */
function countUser(tally, line, context) {
  if (context.at !== undefined) tally.stamps.push(context.at)
  const human = humanText(line)
  if (human !== undefined) bump(tally.counts, 'humanMessages')
  if (human !== undefined && isCorrection(human)) bump(tally.counts, 'corrections')
  const content = isRecord(line['message']) ? line['message']['content'] : undefined
  if (INTERRUPTED.test(textOf(content).trim())) bump(tally.counts, 'interruptions')
  for (const block of blocksOf(content)) if (block['type'] === 'tool_result') countResult(tally, line, block, context)
}

/**
 * @param {Tally} tally
 * @param {Record<string, unknown>} line
 * @param {{ head: string, number?: number, also?: string[] }} pr
 * @param {number} slowToolMs
 */
function countLine(tally, line, pr, slowToolMs) {
  countBranch(tally, line, pr)
  if (line['type'] === 'system' && line['subtype'] === 'compact_boundary') bump(tally.counts, 'compactions')
  const at = time(line['timestamp'])
  if (line['type'] === 'assistant') countAssistant(tally, line, at)
  if (line['type'] === 'user') countUser(tally, line, { at, slowToolMs })
}

/**
 * Auf welchem Branch die Zeile lief und ob sie die Sitzung mit dem PR verknüpft.
 * @param {Tally} tally
 * @param {Record<string, unknown>} line
 * @param {{ head: string, number?: number, also?: string[] }} pr
 */
function countBranch(tally, line, pr) {
  const branch = stringOr(line['gitBranch'])
  if (branchOfPr(branch, pr)) tally.matchedLines++
  else if (branch) tally.otherBranches.add(branch)
  if (isPrLink(line, pr)) tally.prLinked = true
}

/** @param {Tally} tally @param {Record<string, unknown>} line @param {number | undefined} at */
function countAssistant(tally, line, at) {
  bump(tally.counts, 'assistantMessages')
  if (at !== undefined) tally.stamps.push(at)
  countToolUses(tally, blocksOf(isRecord(line['message']) ? line['message']['content'] : undefined), at)
}

/**
 * Beginn, Ende und aktive Zeit: Pausen länger als `idleMs` zählen nicht als aktiv.
 * @param {number[]} stamps
 * @param {number} idleMs
 */
function timeOf(stamps, idleMs) {
  const sorted = [...stamps].sort((a, b) => a - b)
  const gaps = sorted
    .slice(1)
    .map((stamp, i) => stamp - (sorted[i] ?? stamp))
    .filter((gap) => gap > idleMs)
  const start = sorted[0]
  const end = sorted.at(-1)
  const span = start === undefined || end === undefined ? 0 : end - start
  return {
    start: start === undefined ? null : new Date(start).toISOString(),
    end: end === undefined ? null : new Date(end).toISOString(),
    activeMinutes: Math.round((span - gaps.reduce((sum, gap) => sum + gap, 0)) / 60000),
    idleGaps: gaps.length
  }
}

/**
 * Zählt die Signale einer Sitzung (oder eines Subagenten). Eine Sitzung tritt dem PR mit ihrer ersten Zeile auf
 * dessen Branch (oder ihrem `pr-link`) bei; was davor lag, gehörte zu anderer Arbeit im selben Ordner und zählt nicht
 * (`wholeSession` zählt alles, etwa für Subagenten). Nur Zeilen im Zeitfenster `since`…`until` zählen.
 * @param {Record<string, unknown>[]} allLines
 * @param {{ head: string, number?: number, also?: string[] }} pr
 * @param {Limits} [limits]
 */
export function summarizeSession(allLines, pr, limits = {}) {
  const tally = newTally()
  for (const line of linesInScope(allLines, pr, limits)) countLine(tally, line, pr, limits.slowToolMs ?? 5 * 60 * 1000)
  const counts = /** @type {Record<Counted, number>} */ (tally.counts)
  return {
    prLinked: tally.prLinked,
    matchedLines: tally.matchedLines,
    ...counts,
    ...timeOf(tally.stamps, limits.idleMs ?? 30 * 60 * 1000),
    otherBranches: [...tally.otherBranches].sort(),
    failingCommands: tally.failing,
    errorTimes: tally.errorTimes,
    skills: tally.skills,
    tools: tally.tools
  }
}

/** @typedef {ReturnType<typeof summarizeSession>} SessionSummary */

/**
 * Gehört die Sitzung zum PR: eine Zeile auf seinem Branch oder die Verknüpfung `pr-link` mit seiner Nummer.
 * @param {SessionSummary} summary
 */
export function belongsToPr(summary) {
  return summary.prLinked || summary.matchedLines > 0
}

/** @param {Record<string, number>} target @param {Record<string, number>} source */
function addCounts(target, source) {
  for (const [key, count] of Object.entries(source)) target[key] = (target[key] ?? 0) + count
  return target
}

const SUMMED = COUNTED.filter((key) => key !== 'assistantMessages')

/**
 * @param {{ totals: Record<string, number>, failing: Record<string, number>, skills: Record<string, number> }} acc
 * @param {SessionSummary} part
 */
function addPart(acc, part) {
  addCounts(acc.totals, Object.fromEntries(SUMMED.map((key) => [key, part[key]])))
  addCounts(acc.failing, part.failingCommands)
  addCounts(acc.skills, part.skills)
}

/**
 * Fasst Sitzungen samt Subagenten zusammen. Ein Befehl gilt als wiederholt gescheitert ab zwei Fehlschlägen.
 * @param {{ id: string, summary: SessionSummary, subagents: { type: string, summary: SessionSummary }[] }[]} sessions
 */
export function totalsOf(sessions) {
  const acc = {
    /** @type {Record<string, number>} */
    totals: { sessions: sessions.length, mixedSessions: 0, subagents: 0, activeMinutes: 0, idleGaps: 0 },
    /** @type {Record<string, number>} */
    failing: {},
    /** @type {Record<string, number>} */
    skills: {}
  }
  for (const key of SUMMED) acc.totals[key] = 0
  /** @type {Record<string, number>} */
  const subagentTypes = {}
  for (const { summary, subagents } of sessions) {
    addCounts(acc.totals, {
      mixedSessions: summary.otherBranches.length > 0 ? 1 : 0,
      activeMinutes: summary.activeMinutes,
      idleGaps: summary.idleGaps,
      subagents: subagents.length
    })
    addPart(acc, summary)
    for (const sub of subagents) {
      addPart(acc, sub.summary)
      bump(subagentTypes, sub.type)
    }
  }
  const repeated = Object.entries(acc.failing).filter(([, count]) => count >= 2)
  return {
    totals: acc.totals,
    repeatedFailures: Object.fromEntries(repeated.sort((a, b) => b[1] - a[1])),
    skills: acc.skills,
    subagentTypes
  }
}

/**
 * Der Bereich der Commits eines PRs. Nach dem Merge liegt der Kopf in der Basis, `basis..kopf` wäre leer; dann zählt
 * die Basis unmittelbar vor dem Merge.
 * @param {{ base: string, head: string, remote?: { headRefOid?: string, mergeCommit?: { oid?: string } | null } | undefined }} pr
 */
export function commitRange({ base, head, remote }) {
  const merged = remote?.mergeCommit?.oid
  return merged ? `${merged}^1..${remote?.headRefOid ?? head}` : `origin/${base}..${head}`
}

/**
 * Commits des PR-Branches aus `git log --format=%H%x1f%P%x1f%aI%x1f%s <basis>..<kopf>`.
 * „Nachbesserungen“ ist eine Heuristik über die Betreffzeile.
 * @param {string} log
 * @param {number} [number]
 */
export function summarizeCommits(log, number) {
  const commits = log
    .split('\n')
    .filter((line) => line.trim())
    .map((line) => {
      const [hash = '', parents = '', date = '', subject = ''] = line.split('\x1f')
      return { hash, merge: parents.trim().split(/\s+/).length > 1, date, subject }
    })
  const merges = commits.filter((commit) => commit.merge)
  const plain = commits.filter((commit) => !commit.merge)
  const dates = commits
    .map((commit) => commit.date)
    .filter(Boolean)
    .sort()
  return {
    commits: commits.length,
    merges: merges.length,
    mainMerges: merges.filter((c) => /Merge (remote-tracking )?branch '(origin\/)?main'/.test(c.subject)).length,
    partMerges: number === undefined ? 0 : merges.filter((c) => c.subject.includes(`'pr-${number}/`)).length,
    reverts: plain.filter((c) => /^Revert\b/.test(c.subject)).length,
    fixups:
      plain.filter((c) =>
        /^(fixup!|squash!|amend!)|\b(fix|fixes|behebt|korrigiert|repariert|nachgezogen|nachtrag)\b/i.test(c.subject)
      ).length + merges.filter((c) => /Merge branch '[^']*\/fix[-/]/.test(c.subject)).length,
    first: dates[0] ?? null,
    last: dates.at(-1) ?? null
  }
}

/**
 * CI-Läufe aus `gh run list --branch <kopf> --json conclusion,status,workflowName`.
 * @param {unknown} runs
 */
export function summarizeRuns(runs) {
  const list = Array.isArray(runs) ? runs.filter(isRecord) : []
  /** @type {Record<string, number>} */
  const byConclusion = {}
  /** @type {Record<string, number>} */
  const failedByWorkflow = {}
  for (const run of list) {
    const conclusion = stringOr(run['conclusion']) || stringOr(run['status'], 'unknown')
    byConclusion[conclusion] = (byConclusion[conclusion] ?? 0) + 1
    if (conclusion === 'failure') {
      const name = stringOr(run['workflowName'], '?')
      failedByWorkflow[name] = (failedByWorkflow[name] ?? 0) + 1
    }
  }
  return { runs: list.length, byConclusion, failedByWorkflow }
}

/**
 * Die untere Zeitgrenze für die Suche nach Sitzungsdateien: zwei Tage vor dem ersten Commit oder der Anlage des PRs,
 * weil Entwurf und Grilling oft vor dem ersten Commit liegen. Gilt nur für das Änderungsdatum der Dateien;
 * Zeilen werden über den Branch zugeordnet.
 * @param {(string | null | undefined)[]} dates
 */
export function searchFrom(dates) {
  const times = dates.map(time).filter((t) => t !== undefined)
  return times.length ? Math.min(...times) - 2 * DAY : undefined
}

/** @param {Record<string, number>} counts @param {boolean} [sorted] */
function list(counts, sorted = true) {
  const entries = sorted ? Object.entries(counts).sort((a, b) => b[1] - a[1]) : Object.entries(counts)
  return entries.length ? entries.map(([key, count]) => `${key} ${count}`).join(', ') : 'keine'
}

/**
 * Der Bericht als Text: je Sitzung eine Zeile, dann Summen, Commits und CI. Nur Zählungen und Kennungen.
 * @param {{ pr: { head: string, number?: number }, sessions: { id: string, file: string, summary: SessionSummary, subagents: { type: string, summary: SessionSummary }[] }[], scanned: { dirs: number, files: number, badLines: number }, commits?: ReturnType<typeof summarizeCommits>, runs?: ReturnType<typeof summarizeRuns>, reviews?: { reviews: number, reviewComments: number, comments: number } }} report
 */
export function formatReport(report) {
  const { totals, repeatedFailures, skills, subagentTypes } = totalsOf(report.sessions)
  const out = [`PR ${report.pr.number ?? '-'} · ${report.pr.head}`, '']
  out.push(
    `Gesucht: ${report.scanned.dirs} Ordner, ${report.scanned.files} Dateien, ${report.scanned.badLines} unlesbare Zeilen`
  )
  out.push(
    '',
    'Sitzungen (Beginn – Ende · aktiv min · Nachrichten/Korrekturen · Antworten · Aufrufe/Fehler/abgelehnt · Abbrüche · Kompaktierungen · Subagenten):'
  )
  for (const { id, file, summary: s, subagents } of report.sessions) {
    out.push(
      `- ${id} · ${s.start ?? '-'} – ${s.end ?? '-'} · ${s.activeMinutes} · ${s.humanMessages}/${s.corrections} · ${s.assistantMessages} · ${s.toolCalls}/${s.toolErrors}/${s.rejections} · ${s.interruptions} · ${s.compactions} · ${subagents.length}` +
        (s.otherBranches.length ? ` · auch: ${s.otherBranches.join(', ')}` : '') +
        ` · ${file}`
    )
  }
  out.push('', `Summen: ${list(totals, false)}`)
  out.push(`Wiederholt gescheiterte Befehle: ${list(repeatedFailures)}`)
  out.push(`Skills: ${list(skills)}`)
  out.push(`Subagenten nach Typ: ${list(subagentTypes)}`)
  if (report.commits) {
    const numbers = /** @type {[string, number][]} */ (
      Object.entries(report.commits).filter(([, v]) => typeof v === 'number')
    )
    out.push(`Commits: ${list(Object.fromEntries(numbers), false)}`)
  }
  if (report.runs)
    out.push(
      `CI-Läufe: ${report.runs.runs} (${list(report.runs.byConclusion)}); rot je Workflow: ${list(report.runs.failedByWorkflow)}`
    )
  if (report.reviews) out.push(`Reviews: ${list(report.reviews, false)}`)
  return out.join('\n')
}

const VALUED = ['--also', '--projects', '--since']

/**
 * Die Argumente von `npm run pr:sitzungen`.
 * @param {string[]} argv
 */
export function parseArgs(argv) {
  /** @param {string} name */
  const values = (name) => argv.flatMap((arg, i) => (arg === `--${name}` && argv[i + 1] ? [argv[i + 1] ?? ''] : []))
  const since = values('since')[0]
  return {
    target: argv.find((arg, i) => !arg.startsWith('--') && !VALUED.includes(argv[i - 1] ?? '')),
    also: values('also'),
    projects: values('projects')[0],
    since: since ? time(since) : undefined,
    all: argv.includes('--all'),
    json: argv.includes('--json'),
    ...(argv.includes('--codex') ? { codex: true } : {}),
    gh: !argv.includes('--no-gh')
  }
}

/**
 * Der Datensatz zum Ziel: über die GitHub-Nummer (`276`, `#276`) oder den Branch.
 * @template {{ branch?: unknown, github?: { number?: unknown } | null }} T
 * @param {(T | null | undefined)[]} records
 * @param {string} target
 */
export function findPrRecord(records, target) {
  const number = /^#?\d+$/.test(target) ? Number(target.replace('#', '')) : undefined
  return records.find((meta) => (number === undefined ? meta?.branch === target : meta?.github?.number === number))
}

/**
 * Kopf-Branch, Nummer, Basis und Anlagedatum: aus GitHub (`gh pr view --json number,headRefName,baseRefName,createdAt`),
 * sonst aus dem Datensatz, sonst ist das Ziel selbst der Branch. Ohne Branch fehlt `head`.
 * @param {{ target: string, record?: any, remote?: any, also?: string[] }} sources
 */
export function prRefOf({ target, record, remote, also = [] }) {
  const fromGitHub = isRecord(remote) ? remote : {}
  const local = isRecord(record) ? record : {}
  const linked = isRecord(local['github']) ? local['github'] : {}
  const number = /^#?\d+$/.test(target) ? Number(target.replace('#', '')) : undefined
  return {
    head: /** @type {string | undefined} */ (
      firstOf(fromGitHub['headRefName'], local['branch'], number === undefined ? target : undefined)
    ),
    number: /** @type {number | undefined} */ (firstOf(fromGitHub['number'], number, linked['number'])),
    createdAt: /** @type {string | null} */ (firstOf(fromGitHub['createdAt'], local['created_at']) ?? null),
    base: /** @type {string} */ (firstOf(fromGitHub['baseRefName'], local['base'], 'main')),
    worktree: /** @type {string | null} */ (firstOf(local['worktree']) ?? null),
    also
  }
}

/**
 * Der erste Wert, der weder `undefined` noch `null` ist.
 * @param {...unknown} values
 */
function firstOf(...values) {
  return values.find((value) => value !== undefined && value !== null)
}

/**
 * Die Pfade der Worktrees des PRs aus `git worktree list --porcelain`.
 * @param {string} porcelain
 * @param {{ head: string, number?: number, also?: string[] }} pr
 */
export function prWorktrees(porcelain, pr) {
  return porcelain
    .split(/\r?\n\r?\n+/)
    .map((block) => ({
      path: /^worktree (.+)$/m.exec(block)?.[1]?.trim() ?? '',
      branch: /^branch refs\/heads\/(.+)$/m.exec(block)?.[1]?.trim() ?? ''
    }))
    .filter((wt) => wt.path && branchOfPr(wt.branch, pr))
    .map((wt) => wt.path)
}

/**
 * Die Sitzungsordner, in denen der PR Sitzungen haben kann: der Hauptcheckout, seine Worktrees, die Ordner der
 * Teil-Worktrees `…--claude-worktrees-pr-<n>-*` (auch entfernter) und mit `all` jeder Ordner des Repositorys.
 * @param {string[]} names
 * @param {{ prefix: string, wanted: string[], number?: number | undefined, all?: boolean }} scope
 */
export function projectDirs(names, { prefix, wanted, number, all = false }) {
  const parts = number === undefined ? undefined : `${prefix}--claude-worktrees-pr-${number}-`
  return names.filter(
    (name) =>
      wanted.includes(name) || (parts !== undefined && name.startsWith(parts)) || (all && name.startsWith(prefix))
  )
}

/**
 * Textstellen, an denen eine Sitzungsdatei den PR erwähnen muss; ohne sie wird sie nicht zerlegt.
 * @param {{ head: string, number?: number | undefined, also?: string[] }} pr
 */
export function needlesOf(pr) {
  const branches = [pr.head, ...(pr.also ?? [])].map((branch) => `"gitBranch":"${branch}"`)
  return pr.number === undefined ? branches : [...branches, `"gitBranch":"pr-${pr.number}/`, `"prNumber":${pr.number}`]
}

/**
 * Subagenten, die nach dem Beitritt der Sitzung zum PR noch liefen; frühere gehörten zu anderer Arbeit.
 * @template {{ summary: { end: string | null } }} T
 * @param {{ start: string | null }} session
 * @param {T[]} subagents
 */
export function joinedSubagents(session, subagents) {
  const start = session.start
  if (!start) return subagents
  return subagents.filter((sub) => !sub.summary.end || sub.summary.end >= start)
}

/**
 * Der Typ eines Subagenten aus seiner `<agent>.meta.json`.
 * @param {unknown} meta
 */
export function subagentType(meta) {
  return isRecord(meta) && typeof meta['agentType'] === 'string' ? meta['agentType'] : '?'
}

/**
 * Reviews und Kommentare aus `gh pr view --json reviews,comments` und den IDs der Zeilenkommentare (eine je Zeile).
 * @param {unknown} view
 * @param {string} inlineIds
 */
export function reviewCounts(view, inlineIds) {
  const record = isRecord(view) ? view : {}
  const length = (/** @type {unknown} */ value) => (Array.isArray(value) ? value.length : 0)
  return {
    reviews: length(record['reviews']),
    comments: length(record['comments']),
    reviewComments: inlineIds.split('\n').filter((line) => line.trim()).length
  }
}
