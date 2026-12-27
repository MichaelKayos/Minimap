// Sechs lokale Arbeitsbeispiele. Änderungen bleiben Entwürfe und führen keinen Befehl aus.
const engineeringTools = [
  ['adr', 'Architekturentscheidung', 'Wie sollen wir den Import umsetzen?', 'layers'],
  ['api', 'API-Vertragsvergleich', 'Welche Clients brauchen eine Migration?', 'split'],
  ['database', 'Datenbankmodell', 'Wie soll das Schema geändert werden?', 'grid'],
  ['failure', 'Ausfallsimulation', 'Was passiert, wenn der Dienst nicht antwortet?', 'settings'],
  ['access', 'Berechtigungsmatrix', 'Wer soll welche Daten sehen dürfen?', 'list'],
  ['impact', 'Änderungsfolgen', 'Welche Teile müssen wir erneut prüfen?', 'tree']
]
const linksOfImport = [
  { id: 'parser', label: 'CSV-Parser', uses: [] },
  { id: 'preview', label: 'Importvorschau', uses: ['parser'] },
  { id: 'worker', label: 'Hintergrundimport', uses: ['parser'] },
  { id: 'report', label: 'Wochenbericht', uses: ['worker'] },
  { id: 'dashboard', label: 'Dashboard', uses: ['report', 'preview'] }
]
const engineeringExamples = {
  adr: {
    subject: 'CSV-Import',
    options: [
      { id: 'parser', label: 'Bestehenden Parser erweitern', cost: 'Schnell lieferbar. Sonderfälle bleiben bei uns.' },
      { id: 'lib', label: 'Bibliothek einsetzen', cost: 'Mehr Formate. Zusätzliche Abhängigkeit und Lizenzprüfung.' }
    ]
  },
  api: {
    endpoint: 'GET /imports/{id}',
    changes: [
      { id: 'count', before: 'count · number', after: 'rowCount · number', clients: ['Dashboard', 'CLI'] },
      { id: 'warnings', before: '–', after: 'warnings? · string[]', clients: [] },
      { id: 'status', before: 'status · string', after: 'status · number', clients: ['CLI'] }
    ]
  },
  database: {
    tables: [
      {
        id: 'imports',
        label: 'imports',
        columns: [
          { name: 'id', type: 'INTEGER', primaryKey: true },
          { name: 'created_at', type: 'TIMESTAMPTZ' }
        ]
      },
      {
        id: 'rows',
        label: 'import_rows',
        columns: [
          { name: 'id', type: 'INTEGER', primaryKey: true },
          { name: 'import_id', type: 'INTEGER', references: { tableId: 'imports', column: 'id' } }
        ]
      }
    ],
    targetTableId: 'imports',
    rows: 1240
  },
  failure: { service: 'Importdienst', attemptMs: 800, recoveryMs: 2100 },
  access: {
    roles: [
      { id: 'team', label: 'Team' },
      { id: 'guest', label: 'Gast' }
    ],
    resources: [
      { id: 'summary', label: 'Statistik' },
      { id: 'raw', label: 'Rohdaten' },
      { id: 'log', label: 'Protokoll' }
    ]
  },
  impact: { nodes: linksOfImport }
}
const engineeringDefaults = () => ({
  direction: '',
  rationale: '',
  policy: '',
  fieldName: 'source_name',
  columnType: 'TEXT',
  mandatory: false,
  backfill: '',
  strategy: 'Wiederholen',
  attempts: '2',
  pause: '500',
  root: 'CSV-Parser',
  notes: ''
})
const policies = ['Kein Zugriff', 'Lesen', 'Bearbeiten']
function accessMatrix(d) {
  const { roles, resources } = engineeringExamples.access
  return (
    '<div class="tableScroll"><table><caption>Vorschlag · keine Änderung an echten Rechten</caption><thead><tr><th>Daten</th>' +
    roles.map((r) => '<th scope="col">' + r.label + '</th>').join('') +
    '</tr></thead><tbody>' +
    resources
      .map(
        (f) =>
          '<tr><th scope="row">' +
          f.label +
          '</th>' +
          roles
            .map((r) => {
              const k = r.id + '_' + f.id
              return (
                '<td><select aria-label="' +
                r.label +
                ' · ' +
                f.label +
                '" data-day="' +
                k +
                '">' +
                policies
                  .map(
                    (label, i) =>
                      '<option value="' +
                      i +
                      '" ' +
                      (String(d[k] ?? 0) === String(i) ? 'selected' : '') +
                      '>' +
                      label +
                      '</option>'
                  )
                  .join('') +
                '</select></td>'
              )
            })
            .join('') +
          '</tr>'
      )
      .join('') +
    '</tbody></table></div>' +
    (Number(d.guest_raw) > 0
      ? '<p class="warnText">Gäste könnten persönliche Rohdaten sehen. Eine Begründung ist erforderlich.</p>'
      : '') +
    dayField(d, 'notes', 'Begründung', 'Wofür wird der Zugriff benötigt?')
  )
}
function affected(d) {
  const root = linksOfImport.find((x) => x.label === d.root)
  const levels = new Map([[root.id, 0]])
  for (const [id, n] of levels)
    for (const item of linksOfImport) if (item.uses.includes(id) && !levels.has(item.id)) levels.set(item.id, n + 1)
  return Array.from(levels, ([id, depth]) => ({ ...linksOfImport.find((x) => x.id === id), depth }))
}
function simulation(d) {
  const { attemptMs, recoveryMs } = engineeringExamples.failure
  const tries = d.strategy === 'Wiederholen' ? 1 + Number(d.attempts) : 1
  const events = []
  for (let k = 0; k < tries; k++) {
    const start = k * (attemptMs + Number(d.pause))
    const ok = start >= recoveryMs
    events.push({ start, ok })
    if (ok) break
  }
  return events
}
function migration(d) {
  if (!/^[a-z][a-z0-9_]{0,40}$/.test(d.fieldName) || ['id', 'created_at'].includes(d.fieldName)) return ''
  const col = '"' + d.fieldName + '"'
  const backfill = d.columnType === 'INTEGER' ? '0' : "'unbekannt'"
  return (
    'ALTER TABLE imports ADD COLUMN ' +
    col +
    ' ' +
    d.columnType +
    ';' +
    (d.mandatory
      ? '\nUPDATE imports SET ' +
        col +
        ' = ' +
        backfill +
        ' WHERE ' +
        col +
        ' IS NULL;\nALTER TABLE imports ALTER COLUMN ' +
        col +
        ' SET NOT NULL;'
      : '')
  )
}
function engineeringEditor(key, d) {
  const model = engineeringExamples[key]
  switch (key) {
    case 'adr':
      return (
        '<p>Entscheide, wie wir leere Felder und Anführungszeichen verarbeiten. Der Eintrag bleibt ein ADR-Entwurf.</p><div class="choices">' +
        model.options
          .map(
            (row) =>
              '<label class="option"><input type="radio" name="adr" data-day="direction" value="' +
              row.id +
              '" ' +
              (d.direction === row.id ? 'checked' : '') +
              '><span><strong>' +
              row.label +
              '</strong><small>' +
              row.cost +
              '</small></span></label>'
          )
          .join('') +
        '</div>' +
        dayField(d, 'rationale', 'Entscheidungsgrund', 'Welcher Vorteil wiegt den Nachteil auf?', true) +
        dayField(d, 'notes', 'Wann erneut prüfen? (optional)')
      )
    case 'api':
      return (
        '<code>' +
        model.endpoint +
        '</code><div class="flowList">' +
        model.changes
          .map(
            (x) =>
              '<div class="apiRow"><div><del>' +
              x.before +
              '</del> → <ins>' +
              x.after +
              '</ins></div><small class="' +
              (x.clients.length ? 'warnText' : '') +
              '">' +
              (x.clients.length ? 'Bruch für ' + x.clients.join(', ') : 'Optionales Feld · kein bekannter Bruch') +
              '</small></div>'
          )
          .join('') +
        '</div>' +
        daySelect(d, 'policy', 'Vorgehen', [
          '',
          'Alten Vertrag erhalten',
          'Version 2 einführen',
          'Änderungen vertagen'
        ]) +
        dayField(d, 'notes', 'Migrationshinweis (optional)')
      )
    case 'database':
      return (
        '<div class="schemaRow"><div><strong>imports</strong><small>id · PK<br>created_at</small></div><b>1 → n</b><div><strong>import_rows</strong><small>id · PK<br>import_id · FK</small></div></div>' +
        dayField(d, 'fieldName', 'Neue Spalte in imports') +
        daySelect(d, 'columnType', 'Datentyp', ['TEXT', 'INTEGER']) +
        dayCheck(d, 'mandatory', 'Pflichtfeld', model.rows + ' bestehende Zeilen · Beispiel') +
        '<div id="sqlPreview">' +
        migrationPreview(d) +
        '</div>'
      )
    case 'failure':
      return (
        '<p>Der Dienst ist ab 2.100 ms wieder verfügbar. Jeder Versuch braucht 800 ms. Entscheidend ist der Startzeitpunkt.</p>' +
        daySelect(d, 'strategy', 'Bei Fehler', ['Wiederholen', 'Abbrechen', 'Lokale Kopie']) +
        (d.strategy === 'Wiederholen'
          ? daySelect(d, 'attempts', 'Zusätzliche Versuche', ['1', '2', '3']) +
            daySelect(d, 'pause', 'Pause in ms', ['0', '250', '500', '1000'])
          : '') +
        '<div class="flowList"><strong>Ablauf · simuliert</strong>' +
        simulation(d)
          .map(
            (event, i) =>
              '<div class="row"><span class="grow">' +
              (i + 1) +
              '. Versuch · ' +
              event.start +
              ' ms</span><strong>' +
              (event.ok ? 'Erfolgreich' : 'Zeitüberschreitung') +
              '</strong></div>'
          )
          .join('') +
        '<p>' +
        failureOutcome(d) +
        '</p></div>'
      )
    case 'access':
      return accessMatrix(d)
    case 'impact':
      return (
        daySelect(
          d,
          'root',
          'Änderung an',
          linksOfImport.map((n) => n.label)
        ) +
        '<p>Abhängigkeiten im Beispielprojekt. Wähle die Bereiche für den nächsten Testlauf.</p><div class="choices">' +
        affected(d)
          .map((n) =>
            dayCheck(
              d,
              'test_' + n.id,
              n.label,
              n.depth === 0
                ? 'Ausgangspunkt'
                : n.depth === 1
                  ? 'Direkt abhängig'
                  : 'Indirekt · ' + n.depth + ' Schritte'
            )
          )
          .join('') +
        '</div><small>Erreichbarkeit allein belegt keinen Fehler.</small>'
      )
  }
}
function migrationPreview(d) {
  const sql = migration(d)
  if (!sql)
    return '<p class="error">Verwende einen neuen Namen aus Kleinbuchstaben, Zahlen und Unterstrichen. Beginne mit einem Buchstaben.</p>'
  return (
    '<small>PostgreSQL · Vorschau ohne Ausführung</small><pre>' +
    esc(sql) +
    '</pre>' +
    (d.mandatory
      ? '<p class="warnText">Der Vorschlag füllt vorhandene Zeilen mit ' +
        (d.columnType === 'INTEGER' ? '0' : '„unbekannt“') +
        '. Vor einer Migration fachlich prüfen.</p>'
      : '')
  )
}
function failureOutcome(d) {
  const last = simulation(d).at(-1)
  return (
    (last.ok ? 'Erholt' : d.strategy === 'Lokale Kopie' ? 'Lokale Kopie · möglicherweise veraltet' : 'Abbruch') +
    ' nach ' +
    (last.start + engineeringExamples.failure.attemptMs) +
    ' ms'
  )
}
function engineeringData(key, d) {
  const m = engineeringExamples[key]
  switch (key) {
    case 'adr':
      return { optionId: d.direction, reason: d.rationale.trim(), revisit: d.notes }
    case 'api':
      return {
        policy: ['preserve', 'version', 'defer'][
          ['Alten Vertrag erhalten', 'Version 2 einführen', 'Änderungen vertagen'].indexOf(d.policy)
        ],
        changeIds: m.changes.map((c) => c.id),
        note: d.notes
      }
    case 'database':
      return {
        tableId: 'imports',
        column: d.fieldName,
        type: d.columnType,
        required: d.mandatory,
        fill: d.mandatory ? (d.columnType === 'INTEGER' ? 0 : 'unbekannt') : null
      }
    case 'failure':
      return {
        strategy: { Wiederholen: 'retry', Abbrechen: 'abort', 'Lokale Kopie': 'cache' }[d.strategy],
        ...(d.strategy === 'Wiederholen' ? { retries: Number(d.attempts), pauseMs: Number(d.pause) } : {})
      }
    case 'access':
      return {
        grants: m.roles.flatMap((r) =>
          m.resources.map((f) => ({
            roleId: r.id,
            resourceId: f.id,
            access: ['none', 'read', 'write'][d[r.id + '_' + f.id] ?? 0]
          }))
        ),
        reason: d.notes
      }
    case 'impact':
      return {
        rootId: affected(d)[0].id,
        testIds: affected(d)
          .filter((n) => d['test_' + n.id])
          .map((n) => n.id)
      }
  }
}
function engineeringResult(key, d) {
  const error = (field, msg) => ({ field, error: msg })
  const value = engineeringData(key, d),
    m = engineeringExamples[key]
  switch (key) {
    case 'adr':
      return !d.direction
        ? error('direction', 'Wähle eine Richtung.')
        : !value.reason
          ? error('rationale', 'Begründe die Entscheidung.')
          : {
              Entscheidung: m.options.find((o) => o.id === d.direction).label,
              Grund: value.reason,
              Wiedervorlage: d.notes || 'Offen'
            }
    case 'api':
      return !value.policy
        ? error('policy', 'Wähle ein Vorgehen.')
        : {
            Endpunkt: m.endpoint,
            Vorgehen: d.policy,
            Betroffen: [...new Set(m.changes.flatMap((c) => c.clients))].join(', '),
            Hinweis: d.notes || '–'
          }
    case 'database':
      return !migration(d)
        ? error('fieldName', 'Der Spaltenname ist ungültig.')
        : { Entwurf: migration(d), Hinweis: 'Keine Ausführung' }
    case 'failure':
      return {
        Strategie: d.strategy,
        ...(value.retries ? { Wiederholungen: value.retries, Pause: value.pauseMs + ' ms' } : {}),
        Simulation: failureOutcome(d)
      }
    case 'access':
      return {
        Berechtigungen: value.grants
          .map(
            (g) =>
              m.roles.find((r) => r.id === g.roleId).label +
              ' · ' +
              m.resources.find((r) => r.id === g.resourceId).label +
              ' → ' +
              policies[['none', 'read', 'write'].indexOf(g.access)]
          )
          .join('\n'),
        Begründung: d.notes || '–',
        ...(Number(d.guest_raw) > 0 && !d.notes.trim() ? error('notes', 'Begründe den Zugriff auf Rohdaten.') : {})
      }
    case 'impact':
      return !value.testIds.length
        ? error('test_' + value.rootId, 'Markiere mindestens einen Prüfbereich.')
        : {
            Änderung: d.root,
            Prüfen: affected(d)
              .filter((n) => value.testIds.includes(n.id))
              .map((n) => n.label)
              .join(', ')
          }
  }
}
if (typeof document === 'undefined') globalThis.engineeringExamples = engineeringExamples
