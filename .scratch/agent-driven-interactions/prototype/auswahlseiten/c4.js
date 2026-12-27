function newMap() {
  return {
    model: structuredClone(globalThis.c4Example),
    view: 'context',
    node: 'mini',
    step: 0,
    zoom: 1,
    history: [],
    planned: false,
    previous: null,
    editCount: 0,
    versions: [],
    compare: 0,
    panel: 'diagram',
    checked: []
  }
}
const mapView = () => s.map.model.views.find((v) => v.id === s.map.view)
const mapNode = (id) => s.map.model.elements.find((e) => e.id === id)
const mapLinks = () => mapView().links.map((id) => s.map.model.relations.find((r) => r.id === id))
const currentNode = () => mapNode(s.map.node)
function ancestry(e) {
  const names = []
  while (e.parent) {
    e = mapNode(e.parent)
    names.unshift(e.label)
  }
  return names.join(' / ')
}
function c4Graphic(exporting = false) {
  const v = mapView(),
    members = v.members.map(mapNode),
    links = mapLinks()
  const selected = currentNode().id
  // Für Ketten genügt eine Achse. Bei Querverbindungen bekommt jede Kante eine eigene Spur.
  const index = (id) => v.members.indexOf(id)
  const chain =
    links.length === members.length - 1 &&
    links.every((r, i) => Math.min(index(r.from), index(r.to)) === i && Math.abs(index(r.from) - index(r.to)) === 1)
  const width = chain ? 440 : Math.max(490, 300 + links.length * 34)
  const extent = members.length * 154 + 52
  const height = extent + (exporting ? 86 + links.length * 27 : 0)
  const short = (str, n) => esc(str.length > n ? str.slice(0, n - 1) + '…' : str)
  const center = (i) => 102 + i * 154
  const borderSets = new Map()
  for (const [i, e] of members.entries()) {
    let parent = e.parent
    while (parent) {
      if (!borderSets.has(parent)) borderSets.set(parent, [])
      borderSets.get(parent).push(i)
      parent = mapNode(parent).parent
    }
  }
  const borders = Array.from(borderSets, ([id, indices]) => {
    const min = indices[0],
      max = indices.at(-1)
    if (max - min + 1 !== indices.length) return ''
    const inset = mapNode(id).parent ? 10 : 4
    return (
      '<rect x="' +
      inset +
      '" y="' +
      (center(min) - 75 + inset) +
      '" width="' +
      (width - 2 * inset) +
      '" height="' +
      ((max - min) * 154 + 150 - 2 * inset) +
      '" fill="none" stroke="#45536b" stroke-dasharray="5 5" rx="8"/>'
    )
  }).join('')
  const lead = exporting
    ? '<text x="16" y="21" fill="#c6cedb" font-size="13">' + short(viewNames[v.kind] + ' · ' + v.title, 54) + '</text>'
    : ''
  const legend = exporting
    ? '<text x="14" y="' +
      (extent + 15) +
      '" fill="#ebeff5">Pfeil · Richtung     Gestrichelt · Grenze     Hell · Auswahl</text><text x="14" y="' +
      (extent + 39) +
      '" fill="#c6cedb">' +
      short(s.map.model.title + ' · ' + s.map.model.revision, 54) +
      '</text>' +
      links
        .map(
          (r, i) =>
            '<text x="14" y="' +
            (extent + 69 + i * 27) +
            '" fill="#ebeff5">' +
            (i + 1) +
            ' · ' +
            short(r.from + ' → ' + r.to + ' · ' + r.label + ' · ' + r.protocol, 53) +
            '</text>'
        )
        .join('')
    : ''
  const graph = links
    .map((r, i) => {
      const start = center(index(r.from)),
        end = center(index(r.to))
      const active = v.kind === 'dynamic' ? i === s.map.step : r.from === selected || r.to === selected
      const ink = active ? '#b7ceff' : '#8996aa'
      const x = 296 + i * 34,
        reverse = start > end
      const path = chain
        ? 'M139 ' + (start + (reverse ? -53 : 53)) + ' V' + (end + (reverse ? 59 : -59))
        : 'M260 ' + (start - 12) + ' H' + x + ' V' + (end + 12) + ' H266'
      const y = (start + end) / 2
      return (
        '<g><title>' +
        esc(r.label + ' · ' + r.protocol) +
        '</title><path d="' +
        path +
        '" stroke="' +
        ink +
        '" fill="none" stroke-width="2" marker-end="url(#arrowHead)"/>' +
        (chain
          ? '<text x="156" y="' +
            (y + 5) +
            '" fill="' +
            ink +
            '" font-size="14">' +
            (i + 1) +
            ' · ' +
            short(r.label, 23) +
            ' · ' +
            short(r.protocol, 12) +
            '</text>'
          : '<circle cx="' +
            x +
            '" cy="' +
            y +
            '" r="12" fill="#23344e"/><text x="' +
            x +
            '" y="' +
            (y + 5) +
            '" text-anchor="middle" fill="#ebeff5">' +
            (i + 1) +
            '</text>') +
        '</g>'
      )
    })
    .join('')
  const boxes = members
    .map((e, i) => {
      const y = center(i),
        active = e.id === selected
      const type = c4Kinds[e.kind] + (e.technology ? ' · ' + e.technology : '')
      const title = e.label + ' · ' + type + ' · ' + e.description
      const sub = ancestry(e).split(' / ')
      const first = e.description.slice(0, 32).replace(/ [^ ]*$/, '')
      const lines = e.description.length > 32 ? [first, e.description.slice(first.length).trim()] : [e.description]
      return (
        '<g class="mapNode" role="button" tabindex="0" data-id="' +
        e.id +
        '" aria-label="' +
        esc(title) +
        '" aria-pressed="' +
        active +
        '"><title>' +
        esc(title) +
        '</title><rect x="18" y="' +
        (y - 53) +
        '" width="242" height="106" rx="' +
        (e.kind === 'person' ? 28 : 8) +
        '" fill="' +
        (active ? '#23344e' : '#1a1f27') +
        '" stroke="' +
        (active ? '#b7ceff' : '#53647d') +
        '" stroke-width="' +
        (active ? 2 : 1) +
        '" />' +
        '<text x="139" y="' +
        (y - 32) +
        '" fill="#b7ceff" font-size="13" text-anchor="middle">' +
        short(type, 32) +
        '</text>' +
        '<text x="139" y="' +
        (y - 9) +
        '" fill="#ebeff5" font-size="16" font-weight="650" text-anchor="middle">' +
        short(e.label, 25) +
        '</text>' +
        lines
          .map(
            (line, k) =>
              '<text x="139" y="' +
              (y + 13 + k * 17) +
              '" fill="#c6cedb" font-size="13" text-anchor="middle">' +
              short(line, 32) +
              '</text>'
          )
          .join('') +
        (chain
          ? sub
              .map(
                (line, k) =>
                  '<text x="278" y="' +
                  (y - 5 + 17 * k) +
                  '" fill="#a4afbf" font-size="13">' +
                  short(line, 20) +
                  '</text>'
              )
              .join('')
          : '') +
        '</g>'
      )
    })
    .join('')
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
    width +
    '" height="' +
    height +
    '" viewBox="0 0 ' +
    width +
    ' ' +
    height +
    '" role="group" aria-label="' +
    esc(v.title) +
    '" font-family="Segoe UI, sans-serif" font-size="14"><title>' +
    esc(v.title) +
    '</title><defs><marker id="arrowHead" markerWidth="7" markerHeight="7" orient="auto" refX="5" refY="3"><path d="M0 0 L6 3 L0 6 Z" fill="#b7ceff"/></marker></defs><rect width="100%" height="100%" rx="8" fill="#13171d"/>' +
    lead +
    borders +
    graph +
    boxes +
    legend +
    '</svg>'
  )
}
function mapDetails() {
  const v = mapView(),
    e = currentNode(),
    next = s.map.model.views.filter((x) => x.scope === e.id && x.kind !== v.kind && x.kind !== 'dynamic')
  const file = e.source?.split(':')
  const viewStep = v.kind === 'dynamic' ? mapLinks()[s.map.step] : null
  const evidence =
    file && /^[0-9a-f]{40}$/.test(s.map.model.revision)
      ? '<a href="https://github.com/MichaelKayos/Minimap/blob/' +
        s.map.model.revision +
        '/' +
        esc(file[0]) +
        '#L' +
        file[1] +
        '" rel="noopener noreferrer" target="_blank">' +
        esc(file[0].split('/').at(-1)) +
        ':' +
        file[1] +
        ' ↗</a>'
      : ''
  return (
    '<section class="nodeInfo stack"><small>' +
    c4Kinds[e.kind] +
    (e.technology ? ' · ' + esc(e.technology) : '') +
    '</small><h2>' +
    esc(e.label) +
    '</h2><p>' +
    esc(e.description) +
    '</p>' +
    (e.parent ? '<p>Grenze · ' + esc(ancestry(e)) + '</p>' : '') +
    (e.ref ? '<p>Instanz von ' + esc(mapNode(e.ref).label) + '</p>' : '') +
    (file ? evidence || esc(e.source) : '<small>Modellannahme · ohne Codebeleg</small>') +
    next.map((x) => btn('visualMapView:' + x.id, viewNames[x.kind] + ' öffnen →')).join('') +
    (viewStep ? '<p>Schritt ' + (s.map.step + 1) + ' · ' + esc(viewStep.label) + '</p>' : '') +
    btn('visualMapAsk', 'Rückfrage zum Element', 'quiet') +
    btn('visualMapPropose', 'Änderung vorschlagen', 'quiet') +
    '<small>Direkte Verbindungen</small>' +
    mapLinks()
      .map((r, i) =>
        [r.from, r.to].includes(e.id)
          ? btn(
              'visualMapEdge:' + i,
              i +
                1 +
                ' · ' +
                esc(r.label) +
                (r.from === e.id ? ' → ' : ' ← ') +
                esc(mapNode(r.from === e.id ? r.to : r.from).label),
              'quiet'
            )
          : ''
      )
      .join('') +
    impactDetails(e) +
    '</section>'
  )
}
function impactDetails(e) {
  const links = mapLinks()
  function traverse(from, to) {
    const seen = new Set([e.id])
    for (const key of seen) for (const edge of links) if (edge[from] === key) seen.add(edge[to])
    seen.delete(e.id)
    return [...seen].map((id) => esc(mapNode(id).label)).join(', ') || 'Keine'
  }
  return (
    '<details><summary>Abhängigkeiten verfolgen</summary><p>Erreicht über Pfeile · ' +
    traverse('from', 'to') +
    '</p><p>Erreichbar von · ' +
    traverse('to', 'from') +
    '</p><small>Nur die aktuelle Sicht. Kein Nachweis einer tatsächlichen Auswirkung.</small></details>'
  )
}
function architecture() {
  const v = mapView(),
    m = s.map,
    links = mapLinks()
  if (m.planned) return '<div>' + btn('visualMapMode', '← C4-Modell') + '</div>' + plannedArchitecture()
  const options = m.model.views
    .map(
      (x) =>
        '<option value="' +
        x.id +
        '" ' +
        (x === v ? 'selected' : '') +
        '>' +
        viewNames[x.kind] +
        ' · ' +
        esc(x.title) +
        '</option>'
    )
    .join('')
  const labels = links
    .map(
      (r, i) =>
        '<li>' +
        esc(mapNode(r.from).label) +
        ' → ' +
        esc(mapNode(r.to).label) +
        ' · ' +
        esc(r.label) +
        ' (' +
        esc(r.protocol) +
        ')</li>'
    )
    .join('')
  const intro =
    header(
      v.title,
      v.environment
        ? 'Umgebung · ' + esc(v.environment)
        : v.scope
          ? 'Fokus · ' + esc(mapNode(v.scope).label)
          : 'Überblick über die beteiligten Systeme.',
      '<div class="eyebrow">C4 · ' +
        esc(m.model.title) +
        ' · ' +
        esc(m.model.revision.slice(0, 9)) +
        (m.modified ? ' · Lokaler Entwurf' : '') +
        '</div>'
    ) +
    '<div class="row"><div class="segments">' +
    btn('visualMapDiagram', 'Schaubild', m.panel === 'diagram' ? 'active' : 'quiet') +
    btn('visualMapReview', 'Prüfung', m.panel === 'review' ? 'active' : 'quiet') +
    btn(
      'visualMapVersions',
      'Versionen · ' + (m.editCount + 1),
      m.panel === 'versions' ? 'active' : 'quiet',
      m.versions.length ? '' : 'disabled'
    ) +
    '</div>' +
    btn('visualMapReport', 'Bericht speichern', 'quiet push') +
    '</div>'
  if (m.panel !== 'diagram') return intro + architectureReview()
  return (
    intro +
    '<div class="row mapTools">' +
    btn('visualMapBack', 'Zurück', 'quiet', m.history.length ? '' : 'disabled') +
    '<select class="grow" id="viewPicker" aria-label="C4-Ansicht">' +
    options +
    '</select>' +
    btn('visualMapMinus', '−', '', 'aria-label="Verkleinern"') +
    btn('visualMapFit', Math.round(m.zoom * 100) + ' %', 'quiet', 'title="Zoom zurücksetzen"') +
    btn('visualMapPlus', '+', '', 'aria-label="Vergrößern"') +
    '</div>' +
    (v.kind === 'dynamic'
      ? '<div class="row">' +
        btn('visualMapPrev', 'Vorheriger Schritt', '', m.step ? '' : 'disabled') +
        '<span>Schritt ' +
        (m.step + 1) +
        ' von ' +
        links.length +
        '</span>' +
        btn('visualMapNext', 'Weiter', 'push', m.step + 1 === links.length ? 'disabled' : '') +
        '</div>'
      : '') +
    '<div class="mapGrid"><div class="drawing" tabindex="0" aria-label="Schaubild, mit Pfeiltasten scrollen"><div style="width:' +
    m.zoom * 100 +
    '%">' +
    c4Graphic() +
    '</div></div>' +
    mapDetails() +
    '</div>' +
    '<small>Gestrichelte Rahmen markieren Grenzen, Pfeile die Richtung. Der helle Rahmen markiert die Auswahl. Die Nummern verweisen auf die Beziehungsliste.</small>' +
    '<details><summary>Elemente und Verbindungen als Text</summary><ul>' +
    v.members
      .map(
        (id) =>
          '<li>' +
          esc(mapNode(id).label) +
          ' · ' +
          c4Kinds[mapNode(id).kind] +
          ' · ' +
          esc(mapNode(id).description) +
          '</li>'
      )
      .join('') +
    '</ul><ol>' +
    labels +
    '</ol></details>' +
    '<details><summary>MCP-Aufruf für diese Fassung</summary>' +
    data({
      requestKey: 'architecture-' + m.model.revision.slice(0, 30) + '-' + m.editCount,
      content: { ...m.model, type: 'architecture' }
    }) +
    '</details>' +
    '<div class="row">' +
    btn('visualMapEdit', 'JSON importieren', 'quiet') +
    btn('visualMapMode', 'Geplanten MCP-Weg ansehen', 'quiet') +
    btn('visualMapSvg', 'SVG speichern', 'quiet') +
    btn('visualMapJson', 'Modell speichern', 'quiet') +
    '</div>'
  )
}
function mapFooter() {
  return s.map.planned
    ? btn('permission', 'Datenquelle prüfen')
    : btn('visualMapUndo', 'Letzte Änderung zurück', 'quiet', s.map.previous ? '' : 'disabled') +
        btn('modelMenu', 'Modell bearbeiten', 'push primary')
}
function mapEdit() {
  pop(
    'C4-Modell bearbeiten',
    '<p>Füge ein eigenes Modell ein oder ändere Elemente, Beziehungen und Ansichten. Die Prüfung läuft lokal.</p><textarea id="modelJson" spellcheck="false" aria-label="C4-Modell als JSON"></textarea><p id="modelError" role="alert" class="error"></p>',
    btn('visualMapCheck', 'Prüfen') + btn('visualMapApply', 'Anwenden', 'primary')
  )
  $('#modelJson').value = JSON.stringify(s.map.model, null, 2)
}
function mapAction(action, arg) {
  const m = s.map,
    v = mapView(),
    e = currentNode(),
    scroll = $('.drawing')?.scrollTop || 0
  if (c4ReviewActions(action)) return
  if (action === 'visualMapEdit') return mapEdit()
  if (action === 'visualMapCheck' || action === 'visualMapApply') {
    try {
      const next = JSON.parse($('#modelJson').value)
      if (next.type === 'architecture') delete next.type
      validateC4(next)
      if (action === 'visualMapCheck') {
        $('#modelError').textContent = 'Modell gültig · ' + next.views.length + ' Ansichten'
        return
      }
      acceptMap(next, next.views[0].id)
      return
    } catch (err) {
      $('#modelError').textContent = err.message
      return
    }
  }
  if (action === 'visualMapMode') m.planned = !m.planned
  if (action === 'visualMapView') {
    m.history.push({ view: v.id, node: m.node, step: m.step })
    m.view = arg
    m.step = 0
    const view = mapView()
    m.node =
      view.kind === 'dynamic'
        ? mapLinks()[0].from
        : view.members.includes(view.scope)
          ? view.scope
          : view.members
              .map(mapNode)
              .find((item) => item.kind === view.kind && m.model.views.some((child) => child.scope === item.id))?.id ||
            view.members[0]
  }
  if (action === 'visualMapBack' && m.history.length) Object.assign(m, m.history.pop())
  if (action === 'visualMapNode') m.node = arg
  if (action === 'visualMapEdge') {
    const r = mapLinks()[Number(arg)]
    m.node = r.from === m.node ? r.to : r.from
  }
  if (action === 'visualMapPrev' || action === 'visualMapNext') {
    m.step += action === 'visualMapNext' ? 1 : -1
    m.node = mapLinks()[m.step].from
  }
  if (action === 'visualMapPlus') m.zoom = Math.min(2, m.zoom + 0.25)
  if (action === 'visualMapMinus') m.zoom = Math.max(0.5, m.zoom - 0.25)
  if (action === 'visualMapFit') m.zoom = 1
  if (action === 'visualMapAsk') {
    s.mapQuestion = ''
    return pop(
      'Rückfrage zu ' + esc(e.label),
      area('mapQuestion', 'Was möchtest du klären?') +
        '<small>Die Simulation übermittelt Element-ID und Ansicht an Technik.</small>',
      btn('visualMapSend', 'Frage senden', 'primary')
    )
  }
  if (action === 'visualMapSend') {
    if (!s.mapQuestion?.trim()) return notice('Keine Frage gesendet.')
    s.chat[3].push({
      text: e.label + ' · ' + s.mapQuestion,
      reply: 'Frage zum Modell vorgemerkt.',
      payload: { elementId: e.id, viewId: v.id, revision: m.model.revision, text: s.mapQuestion }
    })
    render(true)
    notice('Frage an Technik gesendet · Simulation')
    return
  }
  if (action === 'visualMapJson' || action === 'visualMapSvg') {
    const svg = action === 'visualMapSvg'
    const url = URL.createObjectURL(
      new Blob([svg ? c4Graphic(true) : JSON.stringify(m.model, null, 2)], {
        type: svg ? 'image/svg+xml' : 'application/json'
      })
    )
    const a = document.createElement('a')
    a.href = url
    a.download = 'minimap-' + v.id + (svg ? '.svg' : '.json')
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    return
  }
  render(true)
  const box = $('.drawing')
  if (box) {
    box.scrollTop = action === 'visualMapView' ? 0 : scroll
    if (['visualMapNode', 'visualMapNext', 'visualMapPrev', 'visualMapEdge'].includes(action)) {
      const target = $('.mapNode[aria-pressed=true]')
      target.focus({ preventScroll: true })
      target.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    }
  }
}
document.addEventListener('change', (e) => {
  if (e.target.id === 'viewPicker') mapAction('visualMapView', e.target.value)
})
document.addEventListener('click', (e) => {
  const el = e.target.closest('.mapNode')
  if (el) mapAction('visualMapNode', el.dataset.id)
})
document.addEventListener('keydown', (e) => {
  if (e.target.matches('.mapNode') && ['Enter', ' '].includes(e.key)) {
    e.preventDefault()
    mapAction('visualMapNode', e.target.dataset.id)
  }
})
