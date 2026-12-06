# 26: Speicherfehler und Eingabehinweise sehen gleich aus

**What to build:** In den Ticket-Details haben ein gescheitertes Speichern und ein harmloser Eingabehinweis wie „nicht in diesem Ordner“ dieselbe Amber-Farbe, weil beide nur `error: true` kennen.

**Type:** bug

**Status:** needs-triage

## Was passiert

In den Ticket-Details haben ein gescheitertes Speichern und ein harmloser Eingabehinweis wie „nicht in diesem Ordner“ dieselbe Amber-Farbe, weil beide nur `error: true` kennen.

## Was passieren sollte

Ein echter Fehler (Speichern gescheitert, Konflikt mit Änderung von außen, gescheiterte Verknüpfung) ist auf einen Blick von einem Hinweis zur Eingabe (Pfad außerhalb, nicht unterstützt) zu unterscheiden, etwa Rot gegen Amber. Dafür braucht der Hinweis im Store eine Stufe statt nur `error`.

## Schritte zum Nachstellen

1. Im Ticket als Dateireferenz `../draussen.md` hinzufügen: Hinweis „nicht in diesem Ordner“ in Amber.
2. Die Ticket-Datei schreibgeschützt machen und die Spalte wechseln: „Speichern gescheitert“ erscheint in derselben Farbe.

## Abnahmekriterien

- [ ] Ein Test stellt den Fehler nach und läuft nach der Behebung durch.
- [ ] Mit den Schritten zum Nachstellen tritt der Fehler nicht mehr auf.

## Comments

- Gefunden beim Redesign der Ticket-Details (Commit `6e170d2`). `notify(text, true)` in `stores/workflow.ts` und `TicketDetails.vue` setzt für beide Fälle dasselbe Flag; `.ticket-notice.error` färbt amber.
