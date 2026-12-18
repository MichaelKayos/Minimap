export function session(name: string, answer: string, model = 'Claude Sonnet', folder = 'Minimap', fresh = false) {
  return { name, answer, model, folder, fresh, roleTitle: '' }
}
export type Target = ReturnType<typeof session>
export type Voice = { target: Target; status: string; retried?: boolean }
export type Job = {
  question: string
  voices: Voice[]
  agent: boolean
  summary: string
  council: boolean
  automatic: boolean
  included?: number
  previous?: string[]
}
export function examples(load: boolean) {
  return [
    session(
      'Migration',
      'Die Datenübernahme läuft durch. Für Freitag fehlt mir noch ein erfolgreicher Rollback mit dem letzten Backup.',
      'Codex',
      'migration'
    ),
    session(
      'Frontend',
      'Der neue Checkout ist hinter einem Feature-Flag. Wir können ihn bei Problemen sofort abschalten.',
      'Claude Sonnet',
      'checkout'
    ),
    session(
      'Release Engineering',
      'Ich würde am Freitag zunächst 10 % freischalten und die Fehlerrate eine Stunde lang beobachten.',
      'Codex',
      'release'
    ),
    ...Array.from({ length: load ? 24 : 0 }, (_, i) =>
      session('Weitere Prüfung ' + (i + 1), 'Die Prüfung ist abgeschlossen.')
    )
  ]
}
export function recruit(role: string, model: string, folder: string, preset = '') {
  if (preset === 'orchestrator')
    return session(
      role.trim(),
      'Mein Plan sieht zwei parallele Prüfungen vor. Migration prüft den Rollback, QA den Checkout. Erst danach kann Release Engineering den Rollout vorbereiten. Ich habe noch keine Aufträge vergeben.',
      model,
      folder,
      true
    )
  if (preset === 'chiefOfStaff')
    return session(
      role.trim(),
      'Meine Empfehlung ist, erst den Rollback nachzuweisen. Danach können wir über einen gestaffelten Start entscheiden. Offen ist, wer am Freitag die Freigabe erteilt.',
      model,
      folder,
      true
    )
  return session(
    role.trim(),
    /qa|test/i.test(role)
      ? 'Die Smoke-Tests sind grün. Ich empfehle einen gestaffelten Start, sobald der Rückweg geprüft ist.'
      : 'Ich empfehle eine Probe mit einem kleinen Nutzerkreis. Vor der Freigabe sollten wir den Rückweg dokumentieren.',
    model,
    folder,
    true
  )
}
