// Änderungen zuerst in einer Kopie prüfen. Die Herkunft der ursprünglichen Quellstellen bleibt erhalten.
const modelTools = { elements: 'Element', relations: 'Beziehung', views: 'Ansicht' }
function modelSelector(field, title, choices, value, optional = false) {
  return (
    '<label>' +
    title +
    '<select name="' +
    field +
    '">' +
    (optional ? '<option value="">Ohne</option>' : '') +
    choices
      .map(
        ([id, label]) =>
          '<option value="' + esc(id) + '" ' + (id === value ? 'selected' : '') + '>' + esc(label) + '</option>'
      )
      .join('') +
    '</select></label>'
  )
}
function modelField(key, title, value, required = false, locked = false) {
  return (
    '<label>' +
    title +
    '<input name="' +
    key +
    '" value="' +
    esc(value ?? '') +
    '" ' +
    (required ? 'required' : '') +
    (locked ? ' readonly' : '') +
    '></label>'
  )
}
function editModel(kind, id = '') {
  const m = s.map.model,
    rows = m[kind],
    entry = rows.find((x) => x.id === id) || {}
  const names = m.elements.map((e) => [e.id, e.label + ' · ' + e.id])
  const links = m.relations.map((r) => [r.id, r.from + ' → ' + r.to + ' · ' + r.label])
  const caption = modelTools[kind]
  const selector = modelSelector(
    'edit',
    'Bearbeiten oder neu anlegen',
    [['', '+ Neu'], ...(kind === 'relations' ? links : rows.map((x) => [x.id, (x.title || x.label) + ' · ' + x.id]))],
    id
  )
  let form = modelField('id', 'Stabile ID', id, true, !!id)
  if (kind === 'elements') {
    form +=
      '<div class="pair">' +
      modelSelector('kind', 'Typ', Object.entries(c4Kinds), entry.kind) +
      modelField('label', 'Name', entry.label, true) +
      '</div>' +
      modelField('description', 'Aufgabe', entry.description, true) +
      '<div class="pair">' +
      modelSelector('parent', 'Übergeordnete Grenze', names, entry.parent, true) +
      modelField('technology', 'Technik', entry.technology) +
      '</div>' +
      modelSelector(
        'ref',
        'Instanz von',
        m.elements.filter((e) => ['container', 'system'].includes(e.kind)).map((e) => [e.id, e.label]),
        entry.ref,
        true
      ) +
      modelField('source', 'Quellstelle (optional) · src/datei.ts:12', entry.source)
  } else if (kind === 'relations') {
    form +=
      '<div class="pair">' +
      modelSelector('from', 'Von', names, entry.from) +
      modelSelector('to', 'Nach', names, entry.to) +
      '</div>' +
      modelField('label', 'Aktion', entry.label, true) +
      modelField('protocol', 'Protokoll oder Aufrufart', entry.protocol, true)
  } else {
    const members = entry.members || [],
      order = entry.links || []
    const values = [...members, ...names.map(([key]) => key).filter((key) => !members.includes(key))]
    form +=
      modelField('title', 'Titel der Ansicht', entry.title, true) +
      modelSelector('kind', 'Sicht', Object.entries(viewNames), entry.kind) +
      modelSelector('scope', 'Fokus oder Grenze', names, entry.scope, true) +
      modelField('environment', 'Umgebung für Deployment', entry.environment) +
      '<fieldset><legend>Sichtbare Elemente</legend>' +
      values
        .map(
          (key) =>
            '<label><input type="checkbox" name="members" value="' +
            key +
            '" ' +
            (members.includes(key) ? 'checked' : '') +
            '>' +
            esc(mapNode(key).label) +
            ' · ' +
            key +
            '</label>'
        )
        .join('') +
      '</fieldset>' +
      modelField('links', 'Beziehungs-IDs in Reihenfolge, mit Komma trennen', order.join(', ')) +
      '<details><summary>Verbindungen auswählen und sortieren</summary><div id="stepList" class="stack"></div></details>'
  }
  if (!id && kind !== 'views')
    form +=
      '<fieldset><label><input type="checkbox" name="attach" checked>In die aktuelle Ansicht aufnehmen</label></fieldset>'
  pop(
    caption + ' bearbeiten',
    '<form class="c4Edit stack">' +
      selector +
      form +
      '<p class="error" role="alert"></p><div class="row">' +
      (id ? '<button name="remove" type="submit">Entfernen</button>' : '') +
      '<button class="primary" type="submit">Übernehmen</button></div></form>'
  )
  const editor = $('.c4Edit')
  if (kind === 'views') editSteps(editor, links)
  editor.elements.namedItem('edit').onchange = (e) => editModel(kind, e.target.value)
  editor.onsubmit = (e) => {
    e.preventDefault()
    const fields = new FormData(editor)
    const values = Object.fromEntries(
      [...fields]
        .map(([key, v]) => [key, v.trim()])
        .filter(([key, v]) => v && !['edit', 'members', 'attach', 'candidate'].includes(key))
    )
    const candidate = structuredClone(m),
      collection = candidate[kind]
    const current = candidate.views.find((v) => v.id === s.map.view)
    let nextView = current.id
    if (kind === 'views') {
      values.members = fields.getAll('members')
      values.links = (values.links || '')
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean)
    }
    const idx = collection.findIndex((r) => r.id === id)
    if (e.submitter?.name === 'remove') {
      if (!id) return
      collection.splice(idx, 1)
      if (kind === 'views' && id === nextView) nextView = candidate.views[0]?.id
    } else if (id) collection[idx] = values
    else {
      collection.push(values)
      if (kind === 'views') nextView = values.id
      else if (fields.has('attach')) current[kind === 'elements' ? 'members' : 'links'].push(values.id)
    }
    try {
      validateC4(candidate)
      acceptMap(candidate, nextView, kind === 'elements' ? values.id : undefined)
    } catch (error) {
      editor.querySelector('.error').textContent = error.message
    }
  }
}
function acceptMap(candidate, viewId, focus) {
  const m = s.map
  m.previous = m.model
  m.compare = m.versions.length
  m.versions.push(m.model)
  m.model = candidate
  m.panel = 'diagram'
  m.checked = []
  m.lastTask = null
  m.history = []
  m.view = viewId
  m.step = 0
  const v = mapView()
  m.node = v.members.includes(focus) ? focus : v.members[0]
  m.modified = true
  m.editCount++
  modal.close()
  render()
  notice('Modell lokal aktualisiert')
}
function modelAction(action) {
  if (action === 'modelMenu')
    return pop(
      'C4-Modell',
      btn('modelGenerate', 'Sichten aus Modell ableiten') +
        btn('modelScan', 'Aus Projekt ableiten · Simulation') +
        btn('modelElements', 'Element bearbeiten oder hinzufügen') +
        btn('modelLinks', 'Beziehung bearbeiten oder hinzufügen') +
        btn('modelViews', 'Sicht und Reihenfolge bearbeiten') +
        btn('visualMapEdit', 'JSON prüfen oder importieren') +
        btn('modelNew', 'Neues Modell …')
    )
  if (action === 'modelElements') return editModel('elements', s.map.node)
  if (action === 'modelLinks') return editModel('relations', mapLinks()[0]?.id)
  if (action === 'modelViews') return editModel('views', s.map.view)
  if (action === 'modelGenerate') return generateViews()
  if (action === 'modelScan')
    return pop(
      'Architektur aus Projekt ableiten',
      '<p>Minimap · 144876501 · Beispielanalyse</p><p>Die Vorschau verwendet hinterlegte Codebelege. Der Arbeitsordner wird nicht gelesen.</p><div class="flowList">' +
        globalThis.c4Example.elements
          .filter((x) => x.source)
          .map((x) => '<small>' + esc(x.source) + '</small>')
          .join('') +
        '</div><p>Die sieben Beispielsichten ersetzen den aktuellen Entwurf als neue Version. Systemannahmen bleiben als ungeprüft markiert.</p>',
      btn('modelImportExample', 'Beispiel übernehmen', 'primary')
    )
  if (action === 'modelImportExample') return acceptMap(structuredClone(globalThis.c4Example), 'context', 'mini')
  if (action === 'modelNew')
    return pop(
      'Neues Modell beginnen?',
      '<p>Du startest mit einem System, einer Person und ihrer Verbindung. Exportiere den bisherigen Stand, wenn du ihn behalten möchtest.</p>',
      btn('modelStart', 'Beispiel ersetzen', 'primary')
    )
  if (action === 'modelStart')
    acceptMap(
      {
        title: 'Mein System',
        revision: 'entwurf-1',
        elements: [
          { id: 'user', kind: 'person', label: 'Nutzer', description: 'Verwendet das System.' },
          { id: 'app', kind: 'system', label: 'Anwendung', description: 'Erfüllt die Aufgabe.' }
        ],
        relations: [{ id: 'use', label: 'verwendet', from: 'user', to: 'app', protocol: 'UI' }],
        views: [
          {
            id: 'start',
            kind: 'context',
            scope: 'app',
            title: 'Systemkontext',
            members: ['user', 'app'],
            links: ['use']
          }
        ]
      },
      'start',
      'app'
    )
}
function editSteps(editor, links) {
  const input = editor.elements.namedItem('links')
  const ids = () =>
    input.value
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean)
  function draw() {
    const rows = ids()
    $('#stepList').innerHTML =
      rows
        .map(
          (id, i) =>
            '<div class="row"><small class="grow">' +
            (i + 1) +
            ' · ' +
            esc(links.find((x) => x[0] === id)?.[1] || id) +
            '</small><button type="button" data-up="' +
            i +
            '" ' +
            (i === 0 ? 'disabled' : '') +
            ' aria-label="Schritt ' +
            (i + 1) +
            ' nach oben">↑</button><button type="button" data-del="' +
            i +
            '">Entfernen</button></div>'
        )
        .join('') +
      (links.length
        ? modelSelector('candidate', 'Verbindung hinzufügen', links) +
          '<button type="button" data-append>Anfügen</button>'
        : '<p>Lege zuerst eine Beziehung an.</p>')
  }
  input.oninput = draw
  $('#stepList').onclick = (e) => {
    const rows = ids(),
      el = e.target
    if (el.hasAttribute('data-append')) {
      const key = editor.elements.namedItem('candidate').value
      rows.push(key)
      const r = s.map.model.relations.find((item) => item.id === key)
      for (const field of editor.querySelectorAll('[name=members]'))
        if ([r.from, r.to].includes(field.value)) field.checked = true
    } else if (el.dataset.del != null) rows.splice(Number(el.dataset.del), 1)
    else if (el.dataset.up != null) {
      const i = Number(el.dataset.up)
      rows.splice(i - 1, 0, rows.splice(i, 1)[0])
    } else return
    input.value = rows.join(', ')
    draw()
  }
  draw()
}
function generateViews() {
  const model = s.map.model
  const candidates = []
  for (const e of model.elements) {
    const kinds = { system: ['context', 'container'], container: ['component'], component: ['code'] }[e.kind] || []
    for (const kind of kinds) {
      const focus =
        kind === 'context'
          ? [e.id]
          : model.elements.filter((x) => x.parent === e.id && x.kind === kind).map((x) => x.id)
      if (!focus.length) continue
      const permitted = {
        context: ['system', 'person'],
        container: ['system', 'person'],
        component: ['container', 'system', 'person'],
        code: []
      }[kind]
      const allowed = (id) => focus.includes(id) || (id !== e.id && permitted.includes(mapNode(id).kind))
      const relevant = model.relations.filter(
        (r) => (focus.includes(r.from) || focus.includes(r.to)) && allowed(r.from) && allowed(r.to)
      )
      const members = [...new Set([...focus, ...relevant.flatMap((r) => [r.from, r.to])])]
      candidates.push({
        kind,
        title: viewNames[kind] + ' · ' + e.label.slice(0, 120),
        scope: e.id,
        members,
        links: relevant.map((r) => r.id)
      })
    }
  }
  if (!candidates.length) return notice('Erstelle zuerst ein System mit seinem Geltungsbereich.')
  pop(
    'Sicht aus Modell ableiten',
    '<p>Die neue Sicht verwendet vorhandene Elemente und ihre direkten Verbindungen. Das bisherige Modell bleibt in der Historie.</p>' +
      modelSelector(
        'generated',
        'Ausschnitt',
        candidates.map((c, i) => [String(i), c.title + ' · ' + c.members.length + ' Elemente'])
      ) +
      '<p class="error" role="alert"></p>',
    '<button id="generate" class="primary">Sicht anlegen</button>'
  )
  $('#generate').onclick = () => {
    const next = structuredClone(model),
      view = candidates[Number($('[name=generated]').value)]
    let n = 1
    while (next.views.some((x) => x.id === 'auto-' + n)) n++
    view.id = 'auto-' + n
    next.views.push(view)
    try {
      validateC4(next)
      acceptMap(next, view.id, view.scope)
    } catch (err) {
      $('dialog .error').textContent = err.message
    }
  }
}
