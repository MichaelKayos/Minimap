---
stage: verify
---

# 79: Eventkatalog mit `events.list` und `events.describe`

**What to build:** Ein Agent findet jedes Ereignis geordnet nach Gruppe und Bereich und liest zu einem Namen Schema, Beispiel, Filterfelder und Verwendung.

**Type:** task

**Status:** ready-for-agent

Plan: [Eventkatalog](../specs/ereigniskatalog.md) · Entscheidungen K1 bis K3

**Anforderungen:** A1, A2, A3, A5

Vorbild sind `catalog.list` und `catalog.describe` (`src/shared/agent-api/operations/find-out-what-minimap-can-do.ts`). Quelle sind die Definitionen, aus denen `src/shared/extension-tools/catalog.ts` schon `list_events` und die Doku speist.

## Abnahmekriterien

- [x] `events.list` nennt jedes Ereignis des Kerns, der laufenden Kern-Erweiterungen und der laufenden Nutzer-Erweiterungen genau einmal.
  - Prüfung: critical · Test gegen die Definitionen
  - Beleg: test · `event-catalog.test.ts` vergleicht die Liste mit `coreEvents` und einem Manifest, je Name einmal; `extension-events.test.ts` (Routen) zeigt, welche Nutzer-Erweiterungen in einer Umgebung laufen: abgeschaltete, fehlgeschlagene und die anderer Projekte fehlen; `serve-core.own-events.test.ts` geht mit zwei Projekten durch den echten Zusammenbau · 90fadb42b8
- [x] Jedes Ereignis des Kerns und der Kern-Erweiterungen hat eine Gruppe; fehlt sie, scheitert der Typ. Nutzer-Erweiterungen stehen in `extensions`.
  - Prüfung: critical · Typ-Test
  - Beleg: test · `inGroup` in `src/shared/contract/events/define.ts`; `ereignisse-der-erweiterungen.test.ts` hält mit `@ts-expect-error` fest, dass ein Ereignis ohne Gruppe weder in `definePlugin` noch in den Katalog passt; `event-catalog.test.ts` prüft `extensions` · 90fadb42b8
- [x] Die Reihenfolge ist fest: Gruppe, Bereich, Name. Gruppe, Bereich, Verwendung und Suchwort grenzen ein.
  - Prüfung: standard · Test
  - Beleg: test · `event-catalog.test.ts`, Folge unabhängig von der Folge der Quellen, jede der vier Eingrenzungen einzeln und zusammen · 90fadb42b8
- [x] `events.describe` liefert Schema, Beispiel, Filterfelder mit möglichen Werten und Besitzer; ein unbekannter Name antwortet `not-found`.
  - Prüfung: critical · Test: jedes Beispiel passt zu seinem Schema
  - Beleg: test · `event-catalog.test.ts` je Ereignis: Schema wie in `list_events`, Beispiel besteht das prüfende Schema, Besitzer, Filterfelder; `event-uses.test.ts`: `not-found` durch das Tor · 90fadb42b8
- [x] Die Verwendung stimmt mit dem überein, was `events.subscribe`, `chat.subscribe` und `autopilots.propose` annehmen.
  - Prüfung: critical · Test über alle Ereignisse
  - Beleg: test · `event-uses.test.ts` fragt zu jedem Ereignis die drei echten Prüfungen (Tor, Wecken eines Chats, Vorschlag eines Autopiloten), mit und ohne Filter, und prüft die Verwendung für einen fremden Client und einen eigenen Lauf · 90fadb42b8
- [x] Ein gesperrtes Ereignis steht im Katalog, und `events.subscribe` nimmt es weiterhin nicht an.
  - Prüfung: critical · Test
  - Beleg: test · `event-uses.test.ts` mit `access.granted`: beschrieben, `events.subscribe` antwortet `invalid-input` · 90fadb42b8
- [x] Beide gehen über MCP und CLI. `docs/ereignisse.md` folgt derselben Gliederung und entsteht weiter aus den Definitionen.
  - Prüfung: standard · Test der Doku
  - Beleg: test · `face-parity.test.ts` über Tor, CLI, HTTP-MCP und stdio-MCP; `serve-core.events.test.ts` am Kern ohne Fenster; `event-catalog-doc.test.ts` vergleicht Gliederung und Zeilen der Doku mit `events.list` · 90fadb42b8
- [x] Die Antwort von `events.list` ohne Filter ist kürzer als die heutige von `autopilots.events`.
  - Prüfung: standard · Messung im Test
  - Beleg: test · `event-catalog.test.ts`; gemessen 10.379 gegen 12.359 Zeichen bei 62 Ereignissen · 90fadb42b8

## Comments

- 2027-01-01: Gebaut auf `feature/eventkatalog-und-katalogsuche`, `AGENT_API_VERSION` 1.26. Die Antwort ist nach Gruppe und Bereich geschachtelt, statt beides an jedem Ereignis zu wiederholen; nur so ist sie kürzer als `autopilots.events`.
- 2027-01-01, bekannte Lücke: `session.ended` nimmt `events.subscribe` an, liefert es aber nie, weil die Nutzlast keine Umgebung nennt. Der Katalog zeigt `subscribe` und sagt die Lücke in `note`; Ticket 84.
- 2027-01-01, Grenze: „Läuft“ heißt für eine Nutzer-Erweiterung bereit, an und nicht fehlgeschlagen, wie beim Senden ihrer Ereignisse. In einem Ordner, den kein Fenster zeigt, hat Minimap sie noch nicht gelesen; ihre Ereignisse fehlen dort.
- 2027-01-01, nicht geprüft: Windows und macOS. Die Häkchen stützen sich auf örtliche Läufe; der CI-Lauf des Entwurfs stand noch aus.
- 2027-01-01, nach der unabhängigen Durchsicht: Die Verwendung nennt nur, was es für den Aufrufer gibt, denn K3 fragt, „wofür ein Agent es verwenden kann“, und `chat.subscribe` haben nur eigene Läufe. Ob ein eigener Lauf im Terminal einen Chat hat, weiß der Katalog nicht; die Beschreibung nennt diese Einschränkung. `requires` nennt Pflichtfilter je Verwendung.
