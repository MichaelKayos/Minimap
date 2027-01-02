# 84: `session.ended` kommt bei Abonnenten der Agenten-API nie an

**What to build:** `events.subscribe` nimmt `session.ended` an, liefert es aber nie. Ein Agent wartet vergeblich auf das Ende einer Session.

**Type:** bug

**Status:** needs-triage

Plan: [Eventkatalog](../specs/ereigniskatalog.md) · Entscheidung K3 · Gefunden beim Bau von [79](79-eventkatalog-events-list-und-events-describe.md)

## Was passiert

`events.subscribe` nimmt `session.ended` an, liefert es aber nie. Ein Agent wartet vergeblich auf das Ende einer Session.

## Was passieren sollte

Endet eine Session im Projekt des Aufrufers, bekommt er `session.ended`, oder `events.subscribe` lehnt den Namen ab.

## Schritte zum Nachstellen

1. `minimap events subscribe --names '["session.ended"]'` in einem offenen Projekt starten.
2. In diesem Projekt eine Session beenden.
3. Im Strom erscheint nichts.

## Ursache

Die Liste `sessionEvents` ist für Aufrufer freigegeben (`forCallers` in `src/shared/contract/events/session.ts`). Der Strom liefert aber nur, was in `environment` den Ordner des Aufrufers nennt (`src/main/agent-api/events/handlers.ts`), und dieses Feld hat `session.ended` nicht. Für native Sessions kennt die Quelle die Umgebung beim Ende; für Sessions aus `claude agents` nur, wenn die Abfrage den Arbeitsordner noch mitgibt (`src/main/sessions/session-events.ts`). `chat.subscribe` und Autopiloten hören das Ereignis, aber aus jedem Projekt, aus demselben Grund.

`events.describe` sagt die Lücke bis dahin in `note`.

## Abnahmekriterien

- [ ] Ein Test stellt den Fehler nach und besteht nach der Behebung.
  - Prüfung: critical · Test durch das Tor mit dem echten Sink
- [ ] Endet eine Session im Projekt des Aufrufers, kommt `session.ended` in seinem Strom an; eine aus einem anderen Projekt nicht.
  - Prüfung: critical · Test je Art der Session (`cli`, `native`)
- [ ] `chat.subscribe` und Autopiloten hören nur Sessions des eigenen Projekts, oder es ist anders entschieden und steht in `docs/ereignisse.md`.
  - Prüfung: standard · Test
- [ ] `note` an `session.ended` ist weg, und die neue Nutzlast steht in `docs/breaking-changes.md`.
  - Prüfung: standard · vorhandener Test in `tests/unit/main/app/event-uses.test.ts`

## Comments

- 2027-01-01: Angelegt aus Paket 6. Empfehlung für die Triage: `environment` als freiwilliges Feld ergänzen, wie bei `session.status-changed`; das ist nur hinzugefügt. Die Nummern 82 und 83 sind auf `integration/remote-factory` vergeben.
