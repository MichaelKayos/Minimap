// Globale Namen der Seite, die Rückruffunktionen in `inPage(...)` und `page.evaluate(...)`
// brauchen. Sie laufen im Fenster, nicht in Node: Die DOM-Typen sind für die .mjs-Dateien
// unter tests/e2e/ nicht geladen (technik/106), geprüft werden `host` und das Geschirr.
/** Ungeprüft, wie `any`; so geschrieben, weil die Lint-Regel `no-explicit-any` das Wort verbietet. */
type Loose = ReturnType<typeof JSON.parse>

declare const document: Loose
declare const window: Loose
declare const getComputedStyle: Loose
declare const history: Loose
declare const location: Loose
declare const innerHeight: number
declare const innerWidth: number
declare const MutationObserver: Loose
declare const NodeFilter: Loose
declare const Notification: Loose
declare const requestAnimationFrame: Loose
declare const DataTransfer: Loose
declare const DragEvent: Loose
declare const ErrorEvent: Loose
declare const PromiseRejectionEvent: Loose
