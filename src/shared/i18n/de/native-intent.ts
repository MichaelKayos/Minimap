/** Absichten im Composer neben der Nachricht (native-agent-sessions/47): eigene Antwort, Rückfrage, Bitte. */
export const nativeIntent = {
  kind: { own: 'Eigene Antwort', ask: 'Rückfrage', request: 'Interaktiv darstellen' },
  /** Zurück zum Nachrichtenentwurf, der unverändert geblieben ist. */
  toMessage: 'Zur Nachricht',
  act: { own: 'Übernehmen', ask: 'Rückfrage senden', request: 'Anfrage senden' },
  placeholder: { own: 'Eigene Antwort eingeben', ask: 'Was möchtest du klären?' },
  /** Eine eigene Antwort bleibt lokal. */
  localOnly: 'Nur im Entwurf',
  /** Über der Vorschau: genau das geht an die Session. */
  released: 'Wird gesendet',
  failed: 'Nicht gesendet',
  heading: (kind: string, subject: string) => `${kind} · ${subject}`
}

export type NativeIntentMessages = typeof nativeIntent
