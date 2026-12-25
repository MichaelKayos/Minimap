# 91: Direkte Importe aus dem Kern: design-studio und studio-assistants

**What to build:** Die Haupt-Teile von `design-studio`, `studio-assistants` importieren nichts mehr aus dem Kern: Was die Ausnahmeliste für sie noch nennt, geht über einen Host-Dienst, einen eigenen Port oder eine Operation (E140).

**Type:** task

**Blocked by:** 64, 70, 67, 68, 76, 78, 79, 83, 85, 95

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 10 · Entscheidungen 86, 137, 140

**Anforderungen:** A10

Kein Eintrag der Erlaubnisliste. Für beide gilt, was die Erhebung allgemein nennt: `publish`, `broadcaster`, `WindowPart`, `environmentPathIn`. Den Umfang zeigt erst die Ausnahmeliste; ist er mehr als eine Session, wird das Ticket je Erweiterung geteilt. E137 nennt keinen Dienst für das Senden an Fenster (`page/publish`, `page/connection-scope`, `routes/window`). Empfehlung: Was an Fenster geht, wird ein Ereignis des Katalogs oder ein eigenes Ereignis der Erweiterung, kein zwölfter Dienst.

**Wartet auf die dritte Prüfung des Entwurfs:** zweiter [Bericht](../../architecture/research/einordnung/m-zweite-pruefung-host-dienste.md), Befunde N1 bis N21. Die dritte Fassung der [Einordnung](../../architecture/research/einordnung/e-host-dienste.md) arbeitet sie und die Entscheidungen E209 bis E218 ein; die Kriterien folgen ihr. Die dritte Prüfung vom 25. Dezember 2026 hat die dritte Fassung nicht bestanden: kein P0, drei P1 ([Bericht](../../architecture/research/einordnung/o-dritte-pruefung-host-dienste.md)). Die Antworten des Nutzers stehen in E225 bis E233 und sind in der vierten Fassung eingearbeitet. Die schmale Nachprüfung gegen die drei P1 ist bestanden; das Ticket ist freigegeben (E230).

## Abnahmekriterien

- [ ] Die Ausnahmeliste aus 64 hat für `design-studio`, `studio-assistants` keinen Eintrag mehr; jeder frühere Import geht über den Weg, den die Liste als Ziel nennt.
  - Prüfung: standard · Lauf des Regeltests mit der kürzeren Liste · manual
- [ ] Braucht ein Import einen Dienst, den E137 nicht nennt, wird er nicht gebaut: Er steht mit Grund unter `## Comments`, und das Ticket bleibt dafür offen.
  - Prüfung: review · Kommentar im Ticket · manual
- [ ] Die Probe „Entfernen“ läuft für `design-studio`, `studio-assistants`.
  - Prüfung: standard · Probe „Entfernen“ je genannter Erweiterung · manual
- [ ] Das Verhalten im Fenster ist unverändert.
  - Prüfung: standard · betroffene E2E-Journeys · manual

## Comments
