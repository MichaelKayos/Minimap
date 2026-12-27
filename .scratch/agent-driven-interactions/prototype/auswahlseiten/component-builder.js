// Nur validierte Bausteine im Katalog speichern. Nutzereingaben bleiben im Sessionentwurf.
const registryKey = 'minimap.examples.components.v1'
function readComponents() {
  try {
    const saved = JSON.parse(localStorage.getItem(registryKey) || '[]')
    if (!Array.isArray(saved)) return []
    return saved.map(validateDefinition)
  } catch {
    return []
  }
}
const components = readComponents()
const getComponent = (key) => components.find((c) => definitionKey(c) === key)
function componentMenu(prefix) {
  return (
    '<div class="row"><h2 class="grow">Eigene Komponenten</h2>' +
    btn('kitNew', 'Komponente erstellen') +
    '</div>' +
    (components.length
      ? '<div class="dailyList">' +
        [...components]
          .reverse()
          .map((c) =>
            btn(
              prefix + ':' + definitionKey(c),
              icon('grid') +
                '<span><strong>' +
                esc(c.title) +
                '</strong><small>' +
                c.id +
                ' · Version ' +
                c.version +
                '</small></span><span>›</span>',
              'quiet'
            )
          )
          .join('') +
        '</div>'
      : '<p>Eigene Formulare aus geprüften Feldern zusammensetzen oder eine Agentendefinition einfügen.</p>')
  )
}
function componentForm(def, d) {
  return (
    '<label class="dayField">Gegenstand dieser Verwendung<input data-day="subject" placeholder="z. B. Pilotstart am Montag" value="' +
    esc(d.subject || '') +
    '"></label>' +
    def.fields
      .map((f) => {
        const key = 'part_' + f.id,
          title = esc(f.label) + (f.optional ? ' (optional)' : '')
        if (f.kind === 'choice' || f.kind === 'many')
          return (
            '<fieldset class="kitChoice"><legend>' +
            title +
            '</legend>' +
            f.options
              .map((o) => {
                const many = f.kind === 'many',
                  attr = many ? key + '::' + o.id : key
                return (
                  '<label class="option"><input type="' +
                  (many ? 'checkbox' : 'radio') +
                  '" data-day="' +
                  attr +
                  '" name="' +
                  attr +
                  '" value="' +
                  o.id +
                  '" ' +
                  ((many ? d[attr] : d[attr] === o.id) ? 'checked' : '') +
                  '>' +
                  esc(o.label) +
                  '</label>'
                )
              })
              .join('') +
            '</fieldset>'
          )
        if (f.kind === 'number')
          return (
            '<label class="dayField">' +
            title +
            '<input type="number" step="any" data-day="' +
            key +
            '" value="' +
            esc(d[key] ?? '') +
            '"></label>'
          )
        return dayField(d, key, title, '', f.kind === 'notes')
      })
      .join('')
  )
}
function componentRequest(def, d) {
  return {
    requestKey: 'example-' + def.version,
    content: {
      type: 'component',
      componentId: def.id,
      version: def.version,
      inputs: { subject: d.subject?.trim() || def.title }
    }
  }
}
function componentBuilder(def) {
  const form = def
    ? { ...def, version: Math.max(...components.filter((c) => c.id === def.id).map((c) => c.version)) + 1 }
    : starterDefinition
  const body =
    '<p>Prüfe das Formular vor der Übernahme. Gespeicherte Versionen bleiben unverändert.</p><details id="kitConfig"><summary>Agentendefinition einfügen oder bearbeiten</summary><label class="dayField">JSON oder define_component-Aufruf<textarea id="kitSource" spellcheck="false">' +
    esc(JSON.stringify(form, null, 2)) +
    '</textarea></label>' +
    '<div class="row">' +
    btn('kitAdd', 'Feld ergänzen', 'quiet') +
    btn('kitCheck', 'Vorschau prüfen', 'push') +
    '</div></details><p id="kitError" role="alert"></p><div id="kitPreview"></div><small>Gespeichert wird nur die Definition in diesem Browser. Keine Antworten oder Sessiondaten einfügen.</small>'
  pop('Komponente erstellen', body, btn('kitSave', 'Speichern und verwenden', 'primary'))
  componentAction('kitCheck')
  $('#kitSource').oninput = () => {
    $('#kitPreview').replaceChildren()
    $('#kitError').textContent = ''
    $('[data-act=kitSave]').disabled = true
  }
}
function componentAction(a) {
  if (a === 'kitNew') return componentBuilder()
  if (a === 'kitVersion') return componentBuilder(getComponent(dayState().selected))
  if (a === 'kitExport')
    return downloadVisual(
      'komponente.json',
      'application/json',
      JSON.stringify(getComponent(dayState().selected), null, 2)
    )
  try {
    const source = JSON.parse($('#kitSource').value)
    const def = source?.name === 'define_component' ? source.arguments?.definition : source
    if (a === 'kitAdd') {
      def.fields.push({ id: 'field' + (def.fields.length + 1), label: 'Weitere Angabe', kind: 'text', optional: true })
      $('#kitSource').value = JSON.stringify(def, null, 2)
      $('#kitSource').oninput()
      $('#kitSource').focus()
      $('#kitSource').scrollTop = $('#kitSource').scrollHeight
      return
    }
    validateDefinition(def)
    if (a === 'kitCheck') {
      $('[data-act=kitSave]').disabled = false
      $('#kitConfig').open = false
      $('#kitConfig summary').focus({ preventScroll: true })
      $('#kitError').textContent = def.id + ' · Version ' + def.version + ' · ' + def.fields.length + ' Felder'
      $('#kitPreview').innerHTML =
        '<div class="stack"><strong>' +
        esc(def.title) +
        '</strong><fieldset disabled class="stack kitChoice">' +
        componentForm(def, {}) +
        '</fieldset><details><summary>MCP · Speichern und verwenden</summary>' +
        data({
          name: 'define_component',
          arguments: { requestKey: 'save-' + def.version, action: 'save', definition: def }
        }) +
        data({ name: 'create_interaction', arguments: componentRequest(def, {}) }) +
        '</details></div>'
      modal.scrollTop = 0
      return
    }
    const registered = registerDefinition(components, def)
    if (!components.includes(registered)) {
      localStorage.setItem(registryKey, JSON.stringify([...components, registered]))
      components.push(registered)
    }
    modal.close()
    modal.replaceChildren()
    dayAction(inConversation() ? 'dayChoose' : 'dayPreviewTool', definitionKey(def))
  } catch (err) {
    $('#kitConfig').open = true
    $('[data-act=kitSave]').disabled = true
    $('#kitError').textContent = err.name === 'SyntaxError' ? 'Das JSON ist unvollständig oder ungültig.' : err.message
    $('#kitPreview').replaceChildren()
    $('#kitError').scrollIntoView({ block: 'nearest' })
  }
}
