// Das Steuern im Leitstand: Antworten auf Fragen, Tempo, eine Nachricht und das PDF. Im Artefakt speichert die Seite in
// ihrer Datenbank (`capabilities: db`, nur der Besitzer), wo der Art-Director es liest und mit `gelesen` quittiert. Ohne
// Datenbank, etwa als Datei im Browser, gibt die Seite denselben Satz zum Kopieren aus.

/**
 * Läuft in der Seite; ohne Module und ohne fremde Quellen, darum steht alles in dieser einen Funktion.
 * @param {Record<string, any>} texts
 */
export function control(texts) {
  const { document, localStorage, claude, fetch } = /** @type {any} */ (globalThis)
  const use = (name) => (claude?.use ? claude.use(name).catch(() => null) : Promise.resolve(null))
  const store = use('db')
  const soon = (promise) => Promise.race([promise, new Promise((done) => setTimeout(done, 10_000, null))])
  const say = (box, text) => (box.querySelector('.said').textContent = text)
  const when = (at) => new Date(at).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' })

  function arrived({ gelesen, ergebnis }) {
    if (!gelesen) return texts.later
    return ergebnis ? texts.arrivedWith.replace('{}', () => ergebnis) : texts.arrived
  }
  const describe = (saved) =>
    texts.saved.replace(/\{(at|text)\}/g, (_, key) => (key === 'at' ? when(saved.at) : saved.text)) + arrived(saved)

  async function save(box, path, entry) {
    say(box, texts.saving)
    const db = await soon(store)
    const saved = { ...entry, at: new Date().toISOString() }
    try {
      if (!db) throw new Error('ohne Datenbank')
      await db.doc(path).set(saved)
      say(box, describe(saved))
      return true
    } catch {
      const sentence = [entry.question, entry.text].filter(Boolean).join(' ')
      say(
        box,
        texts.notSaved.replace('{}', () => sentence)
      )
      return false
    }
  }

  /** Was schon gespeichert ist; eine Antwort auf eine frühere Fassung der Frage zählt nicht. */
  async function show(box, path, matches, found) {
    const db = await soon(store)
    if (!db) return
    db.doc(path).onSnapshot(
      (snap) => {
        const saved = snap.exists ? snap.data() : undefined
        if (!saved || !matches(saved)) return
        say(box, describe(saved))
        found?.(saved)
      },
      () => {}
    )
  }

  /** Ein angefangener Text überlebt das Neuladen, wenn der Leitstand neu erscheint. */
  function keepDraft(field) {
    try {
      field.value = localStorage.getItem(field.id) ?? ''
      field.addEventListener('input', () => localStorage.setItem(field.id, field.value))
    } catch {
      // Ohne Speicher im Browser geht nur der Entwurf verloren.
    }
  }
  const forget = (field) => {
    field.value = ''
    try {
      localStorage.removeItem(field.id)
    } catch {
      // Wie oben.
    }
  }

  function steerQuestion(box) {
    const { question: id, text: question, recommendation } = box.dataset
    const [field, send] = [box.querySelector('textarea'), box.querySelector('[data-choice=senden]')]
    const open = () => (field.hidden = send.hidden = false)
    keepDraft(field)
    if (field.value) open()
    show(box, `answers/${id}`, (saved) => saved.question === question)
    const answer = (entry) => save(box, `answers/${id}`, { question, ...entry })
    const actions = {
      anders: () => {
        open()
        field.focus()
      },
      empfehlung: () => answer({ choice: 'empfehlung', recommendation, text: texts.accepted }),
      senden: async () => {
        const text = field.value.trim()
        if (text && (await answer({ choice: 'eigene', text }))) forget(field)
      }
    }
    box.addEventListener('click', ({ target }) => actions[target.closest('button')?.dataset.choice]?.())
  }

  function steerPace(steer, wish) {
    const press = (value) => {
      for (const one of steer.querySelectorAll('[aria-pressed]'))
        one.setAttribute('aria-pressed', String(one.dataset.steer === value))
    }
    keepDraft(wish)
    show(
      steer,
      'steuerung/tempo',
      () => true,
      (saved) => press(saved.value)
    )
    const send = async () => {
      const text = wish.value.trim()
      if (text && (await save(steer, `nachrichten/${Date.now()}`, { text }))) forget(wish)
    }
    steer.addEventListener('click', async ({ target }) => {
      const button = target.closest('button')
      const value = button?.dataset.steer
      if (value === 'wunsch') return send()
      if (value && (await save(steer, 'steuerung/tempo', { value, text: button.textContent }))) press(value)
    })
  }

  /** Als Datei ist der Knopf ein einfacher Link; im Artefakt gibt nur `downloads` eine Datei heraus. */
  async function offerPdf(link) {
    if (!claude?.use) return
    link.hidden = true
    const downloads = await use('downloads')
    if (!downloads) return
    link.hidden = false
    link.addEventListener('click', async (event) => {
      event.preventDefault()
      try {
        const answer = await fetch(link.getAttribute('href'))
        if (answer.ok) await downloads.save({ filename: link.download, data: await answer.blob() })
      } catch {
        // Der Nutzer hat abgelehnt oder die Datei fehlt gerade: Die Seite bleibt, wie sie ist.
      }
    })
  }

  for (const box of document.querySelectorAll('[data-question]')) steerQuestion(box)
  steerPace(document.getElementById('steuern'), document.getElementById('text-wunsch'))
  const pdf = document.querySelector('.pdf')
  if (pdf) offerPdf(pdf)
}

/** Das Skript samt `<script>`; die Texte kommen aus der Tabelle der Beschriftungen. */
export const script = (texts) =>
  `<script>{(${control.toString()})(${JSON.stringify(texts).replace(/</g, String.raw`\u003c`)})}</script>`
