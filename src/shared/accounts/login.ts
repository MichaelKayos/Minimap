/**
 * An- und Abmelden im Terminal (mehrere-konten/07, Q6, Q17): Minimap öffnet nur den Befehl der CLI im Ordner des Kontos
 * und liest danach den Zustand neu. Was der Nutzer dort sieht und tippt, liest und speichert Minimap nicht. Der Vertrag
 * gilt je Instanz, gleich welcher Anbieter dahintersteht; den Befehl gibt der Anbieter (`ports/account-login.ts`).
 */
export const LOGIN_ACTIONS = ['sign-in', 'sign-out'] as const
export type LoginAction = (typeof LOGIN_ACTIONS)[number]

/** Womit sich ein Konto anmeldet (D14): mit dem Abo oder über die Console des Anbieters (Abrechnung nach API). */
export const LOGIN_METHODS = ['subscription', 'console'] as const
export type LoginMethod = (typeof LOGIN_METHODS)[number]

/** Was die installierte CLI laut `--help` anbietet (D11); ohne `methods` hat sie keinen Anmeldebefehl. */
export interface LoginOptions {
  methods: LoginMethod[]
  signOut: boolean
}

export const LOGIN_REASONS = [
  'unknown-account',
  /** Die CLI bietet den Befehl oder die Art der Anmeldung nicht an. */
  'not-offered',
  /** Die Hilfe der CLI ließ sich nicht lesen, etwa weil sie fehlt. */
  'unreadable',
  'sessions-running',
  /** Ob eine Session läuft, ließ sich nicht feststellen; dann bleibt das Konto angemeldet. */
  'sessions-unknown',
  /** Für das Konto ist schon ein Terminal zum An- oder Abmelden offen. */
  'busy',
  /** Das Fenster brauchte das Terminal nicht mehr, bevor es offen war. */
  'cancelled',
  'failed'
] as const
export type LoginReason = (typeof LOGIN_REASONS)[number]
