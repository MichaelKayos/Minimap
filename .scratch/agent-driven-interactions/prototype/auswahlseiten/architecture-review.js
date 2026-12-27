// Befunde aus dem lokalen Modell. Änderungen an Code und Repository bleiben simuliert.
function reviewModel(model) {
  validateC4(model)
  const issues = []
  const used = new Set(model.views.flatMap((v) => v.members))
  const visible = new Set(model.views.flatMap((v) => v.links))

  for (const e of model.elements) {
    if (!used.has(e.id) && e.kind !== 'node') issues.push([e.id, 'In keiner Sicht sichtbar'])
    if (['system', 'code', 'container', 'component'].includes(e.kind) && !e.source)
      issues.push([e.id, 'Quellstelle fehlt'])
    if (e.source && model.revision !== globalThis.c4Example.revision)
      issues.push([e.id, 'Quellstand nicht verifiziert'])
  }
  for (const r of model.relations) {
    if (!visible.has(r.id)) issues.push([r.id, 'Beziehung wird nirgends gezeigt'])
    if (/^(nutzt|verwendet|uses|ruft auf)$/i.test(r.label.trim())) issues.push([r.id, 'Aktion genauer beschreiben'])
  }
  for (const v of model.views) {
    if (v.members.length > 12) issues.push([v.id, 'Ausschnitt mit weniger Elementen anbieten'])
    if (v.kind === 'dynamic' || v.kind === 'deployment') continue
    const edges = v.links.map((k) => model.relations.find((r) => r.id === k))
    const visited = new Set(),
      open = new Set()
    function loop(id) {
      if (open.has(id)) return true
      if (visited.has(id)) return false
      visited.add(id)
      open.add(id)
      const found = edges.some((e) => e.from === id && loop(e.to))
      open.delete(id)
      return found
    }
    if (v.members.some(loop)) issues.push([v.id, 'Zyklus in dieser Sicht · fachlich prüfen'])
  }
  return issues
}
function modelDiff(before, after) {
  const delta = []
  if (before.title !== after.title || before.revision !== after.revision)
    delta.push('Modellstand · ' + after.title + ' · ' + after.revision)
  for (const group of ['elements', 'relations', 'views']) {
    const old = new Map(before[group].map((e) => [e.id, e])),
      now = new Map(after[group].map((e) => [e.id, e]))
    for (const [id, e] of old) if (!now.has(id)) delta.push('Entfernt · ' + e.id + ' · ' + (e.label || e.title))
    for (const [id, e] of now) {
      const prior = old.get(id)
      if (!prior) delta.push('Neu · ' + e.id + ' · ' + (e.label || e.title))
      else {
        const changed = [...new Set([...Object.keys(e), ...Object.keys(prior)])].filter(
          (k) => JSON.stringify(e[k]) !== JSON.stringify(prior[k])
        )
        if (changed.length)
          delta.push(
            'Geändert · ' +
              id +
              ' · ' +
              changed.map((k) => k + ' (' + String(prior[k] ?? '–') + ' → ' + String(e[k] ?? '–') + ')').join(', ')
          )
      }
    }
  }
  return delta
}
function architectureReview() {
  const m = s.map,
    v = mapView()
  if (m.panel === 'versions') {
    const base = m.versions[m.compare]
    const diff = modelDiff(base, m.model)
    return (
      '<section class="flowList stack"><h2>Version ' +
      (m.editCount + 1) +
      ' vergleichen</h2><label>Ausgangsstand <select id="baseVersion">' +
      m.versions
        .map(
          (x, i) =>
            '<option value="' +
            i +
            '" ' +
            (m.compare === i ? 'selected' : '') +
            '>Version ' +
            (i + 1) +
            ' · ' +
            esc(x.title) +
            '</option>'
        )
        .join('') +
      '</select></label>' +
      (diff.length
        ? '<ul>' + diff.map((line) => '<li>' + esc(line) + '</li>').join('') + '</ul>'
        : '<p>Keine Unterschiede in den Modelldaten.</p>') +
      '<small>Verglichen werden Modellstände. Änderungen im laufenden System sind damit nicht belegt.</small>' +
      btn('visualMapRestore', 'Als neue Version wiederherstellen', '', diff.length ? '' : 'disabled') +
      '</section>'
    )
  }
  if (m.panel === 'review') {
    const issues = reviewModel(m.model)
    return (
      '<section class="flowList stack"><h2>Modellprüfung · ' +
      issues.length +
      ' Hinweise</h2><p>' +
      m.model.elements.length +
      ' Elemente · ' +
      m.model.relations.length +
      ' Beziehungen · ' +
      m.model.views.length +
      ' Sichten</p>' +
      '<small>ID-Verweise und Grenzen sind gültig. Quelltext und tatsächliches Laufzeitverhalten wurden nicht automatisch geprüft.</small>' +
      issues
        .map(
          ([id, text], i) =>
            '<label class="row"><input type="checkbox" data-issue="' +
            i +
            '" ' +
            (m.checked.includes(i) ? 'checked' : '') +
            '><span>' +
            esc(text) +
            ' · <code>' +
            esc(id) +
            '</code></span></label>'
        )
        .join('') +
      (issues.length ? btn('visualMapTask', 'Auftrag aus Auswahl vorbereiten') : '') +
      '<p class="error" role="alert" id="issueError"></p>' +
      (m.lastTask
        ? '<details><summary>Letzter Auftrag · Simulation</summary><pre>' + esc(m.lastTask) + '</pre></details>'
        : '') +
      '</section>'
    )
  }
  return ''
}
function c4ReviewActions(action) {
  const m = s.map
  if (action === 'visualMapReview' || action === 'visualMapVersions' || action === 'visualMapDiagram') {
    m.panel = action === 'visualMapReview' ? 'review' : action === 'visualMapVersions' ? 'versions' : 'diagram'
    render(true)
    return true
  }
  if (action === 'visualMapRestore' || action === 'visualMapUndo') {
    const base = action === 'visualMapUndo' ? m.previous : m.versions[m.compare]
    if (!base) return true
    const chosen = base.views.find((v) => v.id === m.view) || base.views[0]
    acceptMap(structuredClone(base), chosen.id, m.node)
    return true
  }
  if (action === 'visualMapTask') {
    const issues = reviewModel(m.model)
    if (!m.checked.length) {
      $('#issueError').textContent = 'Markiere mindestens einen Hinweis.'
      return true
    }
    s.modelTask =
      'Prüfe ' +
      m.model.title +
      ' · Version ' +
      (m.editCount + 1) +
      '\n' +
      m.checked.map((i) => '- ' + issues[i].join(' · ')).join('\n')
    pop(
      'Auftrag an Technik prüfen',
      area('modelTask', 'Arbeitsauftrag') +
        '<p>Nur der gezeigte Text und der Modellbezug gehen in die Simulation. Es wird kein Ticket angelegt.</p>',
      btn('visualMapTaskSend', 'Auftrag senden', 'primary')
    )
    return true
  }
  if (action === 'visualMapTaskSend') {
    if (!s.modelTask.trim()) {
      notice('Leerer Auftrag verworfen')
      return true
    }
    m.lastTask = s.modelTask
    s.chat[3].push({
      text: s.modelTask,
      reply: 'Prüfauftrag vorgemerkt · Simulation',
      payload: {
        revision: m.model.revision,
        version: m.editCount + 1,
        viewId: m.view,
        findings: m.checked.map((i) => reviewModel(m.model)[i]),
        text: s.modelTask
      }
    })
    render(true)
    return true
  }
  if (action === 'visualMapPropose') {
    const next = structuredClone(m.model)
    const node = next.elements.find((e) => e.id === m.node)
    const previous = node.description
    node.description =
      'Verantwortet „' + node.label.slice(0, 90) + '“ im Ablauf „' + mapView().title.slice(0, 90) + '“.'
    if (previous === node.description)
      node.description = node.label.slice(0, 90) + ' · Beispiel für eine präzisere Aufgabe.'
    s.proposal = next
    pop(
      'Änderungsvorschlag · Simulation',
      '<p>Der Beispielagent schlägt eine neue Beschreibung vor. Du kannst sie vor der Übernahme bearbeiten.</p><small>Bisher</small><p>' +
        esc(previous) +
        '</p>' +
        area('proposedText', 'Neue Beschreibung') +
        '<small>Betroffene Sichten · ' +
        esc(
          next.views
            .filter((v) => v.members.includes(node.id))
            .map((v) => v.title)
            .join(', ')
        ) +
        '</small>',
      btn('visualMapAccept', 'In Modell übernehmen', 'primary')
    )
    s.proposedText = node.description
    $('[data-key=proposedText]').value = s.proposedText
    return true
  }
  if (action === 'visualMapAccept') {
    if (!s.proposedText.trim() || s.proposedText.length > 2000) {
      notice('Beschreibung muss 1 bis 2000 Zeichen lang sein.')
      return true
    }
    s.proposal.elements.find((e) => e.id === m.node).description = s.proposedText.trim()
    validateC4(s.proposal)
    acceptMap(s.proposal, m.view, m.node)
    return true
  }
  if (action === 'visualMapReport') {
    const report =
      '<!doctype html><html lang="de"><meta charset="utf-8"><title>' +
      esc(m.model.title) +
      '</title><style>body{max-width:780px;padding:24px;margin:auto;font:16px/1.5 system-ui;background:#111419;color:#ebeff5;overflow-wrap:anywhere}svg{max-width:100%;height:auto}</style><h1>' +
      esc(m.model.title) +
      '</h1><p>Modellstand ' +
      esc(m.model.revision) +
      ' · Version ' +
      (m.editCount + 1) +
      ' · Keine Laufzeitprüfung</p>' +
      c4Graphic(true).replaceAll('role="button" tabindex="0"', 'role="group"') +
      '<h2>Elemente</h2>' +
      mapView()
        .members.map((id) => '<p><b>' + esc(mapNode(id).label) + '</b> · ' + esc(mapNode(id).description) + '</p>')
        .join('') +
      '<h2>Modellweite Hinweise</h2><ul>' +
      reviewModel(m.model)
        .map((row) => '<li>' + esc(row.join(' · ')) + '</li>')
        .join('') +
      '</ul></html>'
    downloadVisual('c4-bericht.html', 'text/html', report)
    return true
  }
  return false
}
document.addEventListener('change', (event) => {
  if (event.target.id === 'baseVersion') {
    s.map.compare = Number(event.target.value)
    render(true)
  }
  if (event.target.dataset.issue != null)
    s.map.checked = Array.from(document.querySelectorAll('[data-issue]:checked'), (el) => Number(el.dataset.issue))
})
