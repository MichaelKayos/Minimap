# 58: Gemeinsames Schema für das ausgewählte Kontextpaket

**What to build:** Ein Schema in `src/shared/agent-inbox/` für das ausgewählte Kontextpaket (Quellen mit Version, gewählte Einträge, Ziel, Grenze in Bytes, Ausschlussliste), damit Inbox, Delegation, Todos, Whiteboards und Arbeitsstände dieselbe Form nutzen.

**Type:** task

**Status:** needs-triage — zurückgestellt, bis agents-actors-and-personas/71 ein Paket braucht

[agent-harness/04](../../agent-harness/issues/04-gemeinsame-bausteine.md) (Baustein B) · [Ergebnis](../../agent-harness/research/bausteine/ergebnis.md), Abschnitte 1 B und 3 · `handoff` und 64-KiB-Grenze der Inbox (`.scratch/agent-inbox/spec.md`)

Entscheidung des Nutzers am 2026-12-19: Folgeticket statt PR-Kommentar. Die Recherche fand sieben Inhaltslisten (#100 Grundkontext, #111, #61, #79, #75, #72, Inbox). Einig sind alle nur in der Ausschlussliste: keine Session, kein Konto, keine Rechte, keine absoluten Pfade. Die Inbox ist das Ziel von #61, #79 und des Workflows; ihr `handoff` ist die einzige gebaute Fassung.

## Abnahmekriterien

- [ ] Ein Valibot-Schema in `src/shared/agent-inbox/` beschreibt das Paket: Quellen mit Version, gewählte Einträge, Ziel, Grenze in Bytes. Die Ausschlussliste (Session, Konto, Rechte, absolute Pfade) ist Teil des Schemas: Ein Paket mit einem dieser Felder ist ungültig.
  - Prüfung: standard · Unit-Test: gültig, jedes ausgeschlossene Feld, Grenze · manual
- [ ] Der `handoff` der Inbox nutzt das Schema; die 64-KiB-Grenze und die 50 Nachrichten bleiben, die Grenze für Antworten in #111 (3600 Zeichen) ist als Wert des Schemas oder als Ausnahme vermerkt.
  - Prüfung: review · Unit-Test des `handoff`, Vermerk zu #111 · manual
- [ ] Eine Tabelle ordnet die sieben Fassungen dem Schema zu (Feld, fehlt, weicht ab); die offenen PRs können vor dem Bau darauf zeigen.
  - Prüfung: review · Tabelle im Ticket · manual

## Comments

- 2026-12-20, Triage: zurückgestellt, bis ein verbrauchender Draft-PR gemergt ist. Regel der Triage für die gemeinsamen Schemas: gebaut wird nur, wo schon mindestens zwei Verbraucher gebaut sind. Gebaut ist heute nur der `handoff` der Inbox; die übrigen Fassungen stehen in offenen PRs.
- 2026-12-23: Der Auslöser „ein verbrauchender Draft-PR gemergt“ ist eingetreten. #100 hat aber eine eigene Form gebaut: `BaseContext` in `src/shared/work-contexts/base-context.ts` nimmt Abschnitte eines Arbeitsstands mit, keine Quellen mit Version und Grenze. Das Ticket bleibt zurückgestellt, mit neuem Grund (abgeleitet): Entschieden wird, wenn der mitgelieferte Agent ([agents-actors-and-personas/71](../../agents-actors-and-personas/issues/71-mitgelieferter-agent.md)) ein Kontextpaket braucht. Dann zeigt sich, ob `handoff` und `BaseContext` als Vorlage reichen.
