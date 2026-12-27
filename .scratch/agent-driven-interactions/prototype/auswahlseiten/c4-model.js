// Dieselben IDs tragen alle Sichten. Das Beispiel behandelt native Fragen, keine bereits implementierte MCP-Seite.
const c4Kinds = {
  person: 'Person',
  system: 'System',
  container: 'Container',
  component: 'Komponente',
  code: 'Code',
  node: 'Deployment-Knoten',
  infra: 'Infrastruktur',
  instance: 'Instanz'
}
const viewNames = {
  context: '1 · Kontext',
  container: '2 · Container',
  component: '3 · Komponenten',
  code: '4 · Code',
  landscape: 'Landschaft',
  dynamic: 'Ablauf',
  deployment: 'Deployment'
}
const c4Elements = [
  ['user', 'person', 'Entwicklerin', 'Beantwortet eine Frage zu ihrer laufenden Session.'],
  ['mini', 'system', 'Minimap', 'Ordnet die Antwort der offenen Frage zu.'],
  ['cli', 'system', 'Claude Code', 'Stellt die Frage und verarbeitet die Antwort.'],
  ['service', 'system', 'Claude API', 'Externer Modellzugang. Die Verbindung ist hier eine Annahme.'],
  [
    'chat',
    'container',
    'Chat',
    'Zeigt die Auswahl und übergibt die Antwort.',
    'mini',
    'Vue · Electron',
    'src/renderer/src/components/sessions/NativeDecision.vue:85'
  ],
  [
    'main',
    'container',
    'Hauptprozess',
    'Prüft die aktive Anfrage und vermittelt die Antwort.',
    'mini',
    'Node.js',
    'src/main/ipc/routes/native.ts:249'
  ],
  [
    'route',
    'component',
    'IPC-Route',
    'Ordnet den Aufruf dem schreibberechtigten Gespräch zu.',
    'main',
    'TypeScript',
    'src/main/ipc/routes/native.ts:249'
  ],
  [
    'answers',
    'component',
    'Antwortprüfung',
    'Verhindert doppelte Antworten und prüft den aktuellen Lauf.',
    'main',
    'TypeScript',
    'src/main/sessions/native-answers.ts:33'
  ],
  [
    'adapter',
    'component',
    'Claude-Adapter',
    'Prüft die mögliche Auswahl und erzeugt die Antwort für die CLI.',
    'main',
    'TypeScript',
    'src/main/adapters/claude-native/decisions.ts:248'
  ],
  [
    'entry',
    'code',
    'answer()',
    'Nimmt den Auftrag für die offene Frage an.',
    'answers',
    'Funktion',
    'src/main/sessions/native-answers.ts:33'
  ],
  [
    'verify',
    'code',
    'checkedAnswer()',
    'Lehnt eine Antwort ab, wenn Anfrage oder Lauf nicht mehr passen.',
    'answers',
    'Import · Funktion',
    'src/main/sessions/native-recovery.ts:74'
  ],
  [
    'send',
    'code',
    'provider.answer()',
    'Wird nur nach erfolgreicher Prüfung aufgerufen.',
    'answers',
    'Port · Aufruf',
    'src/main/sessions/native-answers.ts:61'
  ],
  ['host', 'node', 'Arbeitsplatz', 'Lokale Beispielumgebung ohne realen Providerstart.', '', 'Windows x64'],
  ['runtime', 'node', 'Electron', 'Prozessumgebung der App.', 'host', 'Electron'],
  ['ui1', 'instance', 'Chat 1', 'Renderer dieser Umgebung.', 'runtime', '', '', 'chat'],
  ['host1', 'instance', 'Host 1', 'Hauptprozess der App.', 'runtime', '', '', 'main'],
  ['claude1', 'instance', 'CLI 1', 'Externer Prozess auf demselben Rechner.', 'host', '', '', 'cli']
]
const relations = [
  ['asks', 'user', 'mini', 'beantwortet Frage', 'UI'],
  ['hands', 'mini', 'cli', 'übergibt Antwort', 'stdio'],
  ['model', 'cli', 'service', 'fragt Modell', 'HTTPS'],
  ['types', 'user', 'chat', 'wählt Antwort', 'UI'],
  ['ipc', 'chat', 'main', 'sendet Antwort', 'IPC'],
  ['pass', 'main', 'cli', 'antwortet', 'stdio'],
  ['invoke', 'chat', 'route', 'ruft native.answer', 'IPC'],
  ['bind', 'route', 'answers', 'ordnet Anfrage zu', 'Aufruf'],
  ['deliver', 'answers', 'adapter', 'leitet weiter', 'Port'],
  ['write', 'adapter', 'cli', 'schreibt Antwort', 'stdio'],
  ['validate', 'entry', 'verify', 'prüft Bindung', 'Aufruf'],
  ['call', 'entry', 'send', 'bei Erfolg', 'Aufruf'],
  ['local', 'ui1', 'host1', 'sendet Antwort', 'IPC'],
  ['pipe', 'host1', 'claude1', 'antwortet', 'stdio']
]
const baseViews = [
  ['context', 'Minimap im Kontext', 'mini', ['user', 'mini', 'cli'], ['asks', 'hands']],
  ['container', 'Anwendungen in Minimap', 'mini', ['user', 'chat', 'main', 'cli'], ['types', 'ipc', 'pass']],
  [
    'component',
    'Im Hauptprozess',
    'main',
    ['chat', 'route', 'answers', 'adapter', 'cli'],
    ['invoke', 'bind', 'deliver', 'write']
  ],
  ['code', 'Antwortprüfung im Code', 'answers', ['verify', 'entry', 'send'], ['validate', 'call']],
  ['landscape', 'Beteiligte Systeme', '', ['user', 'mini', 'cli', 'service'], ['asks', 'hands', 'model']],
  [
    'dynamic',
    'Antwort zustellen',
    'main',
    ['chat', 'route', 'answers', 'adapter', 'cli'],
    ['invoke', 'bind', 'deliver', 'write']
  ],
  ['deployment', 'Lokale Ausführung', 'host', ['ui1', 'host1', 'claude1'], ['local', 'pipe']]
]
globalThis.c4Example = {
  title: 'Native Antworten in Minimap',
  revision: '144876501fae93eecd6e66617303f6fe1cf01ada',
  elements: c4Elements.map(([id, kind, label, description, parent, technology, source, ref]) => ({
    id,
    kind,
    label,
    description,
    ...(parent ? { parent } : {}),
    ...(technology ? { technology } : {}),
    ...(source ? { source } : {}),
    ...(ref ? { ref } : {})
  })),
  relations: relations.map(([id, from, to, label, protocol]) => ({ id, from, to, label, protocol })),
  views: baseViews.map(([kind, title, scope, members, links]) => ({
    id: kind,
    kind,
    title,
    ...(scope ? { scope } : {}),
    members,
    links,
    ...(kind === 'deployment' ? { environment: 'Lokal' } : {})
  }))
}
globalThis.validateC4 = function (model) {
  const fail = (msg) => {
    throw new Error(msg)
  }
  const name = (x) => typeof x === 'string' && x.trim() && x.length <= 2000
  const identifier = (x) => typeof x === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,63}$/.test(x)
  function byId(rows) {
    if (!Array.isArray(rows) || rows.length > 100) fail('Maximal 100 Einträge je Liste.')
    const map = new Map()
    for (const row of rows) {
      if (!identifier(row?.id) || map.has(row.id))
        fail('IDs müssen eindeutig sein und mit Buchstabe oder Zahl beginnen.')
      map.set(row.id, row)
    }
    return map
  }
  if (JSON.stringify(model)?.length > 500000) fail('Das Modell ist zu groß für die Vorschau.')
  if (!name(model?.title) || !identifier(model.revision)) fail('Titel oder Revision fehlen.')
  const elements = byId(model.elements),
    edges = byId(model.relations),
    views = byId(model.views)
  if (!views.size || !elements.size) fail('Mindestens ein Element und eine Ansicht sind nötig.')
  const owner = {
    container: 'system',
    component: 'container',
    code: 'component',
    node: 'node',
    infra: 'node',
    instance: 'node'
  }
  for (const e of elements.values()) {
    if (typeof e.kind !== 'string' || !Object.hasOwn(c4Kinds, e.kind) || !name(e.label) || !name(e.description))
      fail(e.id + ' · Typ, Name oder Aufgabe fehlt.')
    if (e.parent != null && !identifier(e.parent)) fail('Ungültige Grenze.')
    if (e.parent || (owner[e.kind] && e.kind !== 'node')) {
      if (!owner[e.kind] || elements.get(e.parent)?.kind !== owner[e.kind])
        fail(e.id + ' · Ungültige übergeordnete Ebene.')
    }
    if (e.ref && e.kind !== 'instance') fail('Nur eine Instanz darf auf ein System oder einen Container verweisen.')
    if (e.kind === 'instance' && !['system', 'container'].includes(elements.get(e.ref)?.kind))
      fail(e.id + ' · Instanz braucht ein System oder einen Container.')
    if (['container', 'component', 'code', 'node', 'infra'].includes(e.kind) && !name(e.technology))
      fail(e.id + ' · Technik fehlt.')
    if (e.technology != null && !name(e.technology)) fail('Technik muss Text sein.')
    if (
      e.source != null &&
      (!name(e.source) || !/^src\/[a-zA-Z0-9_./-]+:[1-9]\d*$/.test(e.source) || e.source.includes('..'))
    )
      fail(e.id + ' · Quellstelle muss unter src/ liegen und eine Zeile nennen.')
    let p = e
    for (let depth = 0; p.parent; depth++) {
      if (depth >= elements.size) fail('Kreis in den Grenzen.')
      p = elements.get(p.parent)
      if (!p) fail('Übergeordneter Knoten fehlt.')
    }
  }
  for (const r of edges.values()) {
    if (!elements.has(r.from) || !elements.has(r.to) || !name(r.label) || !name(r.protocol))
      fail(r.id + ' · Quelle, Ziel, Beschriftung und Protokoll prüfen.')
  }
  for (const v of views.values()) {
    if (
      typeof v.kind !== 'string' ||
      !Object.hasOwn(viewNames, v.kind) ||
      !name(v.title) ||
      !Array.isArray(v.members) ||
      !v.members.length ||
      new Set(v.members).size !== v.members.length ||
      !Array.isArray(v.links) ||
      v.links.length > 100
    )
      fail(v.id + ' · Ansicht, Elemente und Verbindungen prüfen.')
    if (v.scope !== undefined && !elements.has(v.scope)) fail(v.id + ' · Unbekannte Grenze.')
    if (v.kind === 'landscape' && v.scope !== undefined) fail('Die Landschaft umfasst das gesamte Modell.')
    const scope = elements.get(v.scope)?.kind
    const expected = {
      context: ['system'],
      container: ['system'],
      component: ['container'],
      code: ['component'],
      deployment: ['node'],
      dynamic: ['container', 'system']
    }
    if (expected[v.kind] && !expected[v.kind].includes(scope)) fail(v.id + ' · Unpassender Geltungsbereich.')
    if (v.kind !== 'dynamic' && new Set(v.links).size !== v.links.length)
      fail('Doppelte Verbindung nur im Ablauf möglich.')
    if (v.kind === 'dynamic' && !v.links.length) fail('Der Ablauf braucht mindestens einen Schritt.')
    if (v.environment != null && !name(v.environment)) fail('Ungültige Umgebung.')
    if (v.kind === 'deployment' && !name(v.environment)) fail(v.id + ' · Umgebung fehlt.')
    const allowed = {
      context: ['person', 'system'],
      landscape: ['person', 'system'],
      container: ['person', 'system', 'container'],
      component: ['person', 'system', 'container', 'component'],
      code: ['code'],
      dynamic: ['person', 'system', 'container', 'component'],
      deployment: ['instance', 'infra']
    }
    if (
      ['container', 'component', 'code'].includes(v.kind) &&
      !v.members.some((id) => elements.get(id)?.kind === v.kind)
    )
      fail(v.id + ' · Das zentrale Element der Ebene fehlt.')
    if (v.kind === 'context' && !v.members.includes(v.scope)) fail('Das zentrale System fehlt im Kontext.')
    for (const id of v.members) {
      const e = elements.get(id)
      if (!e || !allowed[v.kind].includes(e.kind)) fail(v.id + ' · Element ' + id + ' passt nicht zur Ansicht.')
      if (v.kind === 'dynamic' && e.kind === 'component' && e.parent !== v.scope)
        fail('Die Komponente gehört nicht zum gewählten Ablaufbereich.')
      if (e.kind === v.kind && e.parent !== v.scope) fail(id + ' · Element liegt außerhalb der Grenze.')
      if (v.kind === 'deployment') {
        let p = e
        while (p && p.id !== v.scope) p = elements.get(p.parent)
        if (!p) fail(id + ' · Instanz liegt außerhalb der Umgebung.')
      }
    }
    for (const rid of v.links) {
      const r = edges.get(rid)
      if (!r || !v.members.includes(r.from) || !v.members.includes(r.to))
        fail(v.id + ' · Verbindung ' + rid + ' hat ein unbekanntes oder unsichtbares Ende.')
    }
  }
  return true
}
