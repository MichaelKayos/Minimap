import { sessionStart } from './session-start'

/** Fortsetzung in einem neuen Chat (M15, Ticket 70; D07, D22, D37, D41). */
export const nativeContinuation = {
  action: 'In neuem Chat fortsetzen',
  title: 'In neuem Chat fortsetzen',
  target: 'Ziel',
  workContext: 'Arbeitsstand',
  withoutContext: 'Ohne Arbeitsstand',
  text: 'Übergabe',
  version: (title: string, revision: number) => `${title} · V${revision}`,
  loaded: (count: number) => `Nachgeladen · ${count === 1 ? '1 Quelle' : `${count} Quellen`} · nicht übernommen`,
  empty: 'Kein Grundkontext',
  reload: 'Grundkontext neu laden',
  open: 'Neuen Entwurf öffnen',
  confirm: 'Bestätigen',
  cancel: 'Abbrechen',
  failures: {
    unavailable: 'Nicht verfügbar',
    open: 'Entwurf nicht geöffnet',
    bind: 'Übergabe nicht gebunden',
    changed: 'Arbeitsstand geändert · neu prüfen'
  },
  /** Aus einer Session, die man nur liest (remote-control/07). */
  fromSession: {
    ...sessionStart,
    parts: 'Aus dem Verlauf mitgeben',
    part: { ask: 'Letzte Nachricht', latest: 'Letzte Antwort', files: 'Geänderte Dateien' }
  },
  label: 'Übergabe',
  states: {
    ready: 'Bereit',
    blocked: 'Gesperrt',
    pending: 'Wird gesendet',
    sent: 'Übermittelt',
    unclear: 'Übermittlung ungewiss'
  },
  causes: {
    private: 'Abschnitt privat',
    revoked: 'Freigabe widerrufen',
    'identity-changed': 'Konto gewechselt',
    paused: 'Arbeitsstand pausiert',
    closed: 'Arbeitsstand abgeschlossen',
    changed: 'Inhalt geändert',
    'source-missing': 'Übergabe gelöscht',
    other: 'Kein Zugriff'
  },
  remove: 'Entfernen',
  recheck: 'Neu prüfen',
  show: 'Text'
}
