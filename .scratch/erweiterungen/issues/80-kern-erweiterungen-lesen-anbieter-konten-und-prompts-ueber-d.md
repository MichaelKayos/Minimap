# 80: Kern-Erweiterungen lesen Anbieter, Konten und Prompts über den Katalog

**What to build:** `git` und `inbox` lesen Richtlinie, Anbieter, Konten und Prompttexte über Operationen statt über `core`; der Commit-Vorschlag von Git läuft als Lauf mit einem Turn über den Harness.

**Type:** task

**Blocked by:** agenten-zugriff/48, kosten/21, kosten/22, agent-harness/14, agent-harness/13, 77, app-rahmen/128, git/17, git/18, 95

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 10 · Entscheidungen 86, 119, 137, 161, 162, 183

**Anforderungen:** A10

Einträge, die dieses Ticket entfernt (8 von 122 in `tests/lint/core-glieder-erlaubt.ts`, Stand dieses Branches): `git`: `setupAllowed`, `unattendedAccount`, `claudeCalls`, `prompts`; `inbox`: `policy`, `providers`, `unattendedAccount`, `prompts`. Ziel je Eintrag: [Tabelle der Einordnung](../../architecture/research/einordnung/e-host-dienste.md). Vor dem Bau wird gegen `main` neu gezählt; ein Eintrag ohne Ziel hält das Ticket an (E209). Prompttexte liest heute der Eintrag `prompts.texts` des Fenstervertrags (Gruppe EI-2 in [Einstellungen](../../architecture/research/einordnung/c-einstellungen.md)); app-rahmen/128 baut ihn als Operation. Die Felder aus Lücke L9 trägt keine der Operationen heute ganz (`src/shared/contract/providers.ts:15-19`, `src/main/providers/unattended-account.ts:25-33`); die Feldnamen sind Vorschläge der Einordnung.

**Wartet auf die dritte Prüfung des Entwurfs:** zweiter [Bericht](../../architecture/research/einordnung/m-zweite-pruefung-host-dienste.md), Befunde N1 bis N21. Die dritte Fassung der [Einordnung](../../architecture/research/einordnung/e-host-dienste.md) arbeitet sie und die Entscheidungen E209 bis E218 ein; die Kriterien folgen ihr. Die dritte Prüfung vom 25. Dezember 2026 hat die dritte Fassung nicht bestanden: kein P0, drei P1 ([Bericht](../../architecture/research/einordnung/o-dritte-pruefung-host-dienste.md)). Die Antworten des Nutzers stehen in E225 bis E233 und sind in der vierten Fassung eingearbeitet. Die schmale Nachprüfung gegen die drei P1 ist bestanden; das Ticket ist freigegeben (E230).

## Abnahmekriterien

- [ ] Jede Methode, die eine Erweiterung bisher über eines der Glieder aus dem Hinweis rief, ist eine Operation im Katalog (Bereiche Anbieter und Prompts) und steht unter `calls` in den Daten der Erweiterung (E162, E183). Ein Handler ruft sie über `context.call` mit dem Aufrufer seiner Anfrage; nur Arbeit ohne Anfrage (Takt, Start, Beobachter) ruft als `plugin` und nennt die Umgebung je Aufruf (E161, E217). Einen Grund des Tors reicht der Handler unverändert als eigene Antwort weiter und ruft, was abgewiesen werden kann, vor seinem ersten Schreiben (E210; Abschnitt 3 der Einordnung, „Weiterruf durchs Tor“). Welche Operation welchen Eintrag ersetzt und welches Ticket sie baut, steht in Abschnitt 9 der Einordnung; eine Operation, die dort nicht steht, legt dieses Ticket nicht an, sie steht als Frage unter `## Comments`.
  - Prüfung: critical · Test je Operation mit dem Aufrufer der Anfrage (Fenster und `minimap-agent`) und mit einem Takt als `plugin`; Test: Eine Operation außerhalb von `calls` wird abgewiesen; Test: Ein Grund des Tors kommt unverändert beim Aufrufer an, und nichts ist halb geschrieben · manual
- [ ] Der Commit-Vorschlag ist ein Lauf mit einem Turn über `sessions.runTurn` (77; den Lauf baut agent-harness/14); `git` startet kein `claude -p` mehr selbst.
  - Prüfung: critical · Test: Vorschlag anfordern, ein Eintrag im Register der Läufe · manual
- [ ] Die Regeln des Ordners um einen Turn der Inbox (Richtlinie, gesperrtes Konto, Automatik) prüft das Tor; `inbox` legt sie nicht mehr selbst um den Turn.
  - Prüfung: critical · Test: Turn in einem Ordner ohne Vertrauen startet nicht · manual
- [ ] Ob „Vorbereiten“ Befehle aus dem Repo ausführen darf, prüft der Kern hinter `git.prepareWorktree` aus der Richtlinie von Stamm und Ordner (heute `setupPolicy` in `src/main/ipc/routes/setup-policy.ts`); Git liest sie nicht mehr selbst, und ohne Antwort gilt nein.
  - Prüfung: critical · Test mit unlesbarer Richtlinie · manual
- [ ] Prompttexte liest die Erweiterung über `prompts.texts` und füllt die Bausteine mit `viewTexts` aus `src/shared/prompts/text-of.ts`; das Ergebnis ist dasselbe wie `prompts.filled` heute.
  - Prüfung: standard · Test: Eine Abweichung des Nutzers wirkt im Commit-Vorschlag und im Turn der Inbox · manual
- [ ] Die Felder, für die die Tabelle „L9 je Feld“ der Einordnung dieses Ticket nennt, sind ergänzt: `hold` je Konto in `providers.preferences` und `stopIn` für einen abweichenden Arbeitsordner. Anmeldestand und Standardkonto liest die Inbox aus den bestehenden Operationen und bildet sie selbst ab; `providers.agent(id)` entfällt, weil `sessions.runTurn` den Zug mit der `instanceId` startet. Ein Feld, das keine Operation tragen soll, steht als benannte Lücke unter `## Comments` und hält den Eintrag an, der es liest.
  - Prüfung: critical · Test je Feld; Abgleich der Tabelle mit dem Vertrag im Ticket · manual
- [ ] Die Einträge aus dem Hinweis stehen nicht mehr in `tests/lint/core-glieder-erlaubt.ts`, gezählt gegen `main` beim Start des Tickets; kein neuer kommt dazu. Hält die Erweiterung dann einen Eintrag, für den die Einordnung kein Ziel nennt, hält das Ticket an und nennt ihn unter `## Comments` (E209).
  - Prüfung: standard · Regeltest `tests/lint/core-glieder.test.ts` läuft mit der kürzeren Liste; Zählung je Erweiterung im Ticket · manual
- [ ] Die Probe „Entfernen“ läuft für `git`, `inbox`, und das Verhalten im Fenster ist unverändert.
  - Prüfung: standard · Probe „Entfernen“ je genannter Erweiterung; betroffene E2E-Journeys · manual

## Comments
