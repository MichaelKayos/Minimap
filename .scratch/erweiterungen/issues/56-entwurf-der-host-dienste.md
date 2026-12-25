# 56: Entwurf der Host-Dienste

**What to build:** Der Nutzer entscheidet über den Entwurf der Host-Dienste: den kleinen, typisierten Satz technischer Dienste, den ein Plugin in seinen Daten anfordert und der Host gewährt, für Kern- und Nutzer-Plugins gleich.

**Type:** grilling

**Status:** resolved

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 10 · Entscheidungen 86, 107, 209, 218, 137, 138, 139, 140, 161, 162, 163, 164, 165, 166, 183, 189, 190, 191, 192, 193, 194, 210, 211, 212, 213, 214, 215, 216, 217, 225, 226, 227, 228, 230, 231, 232, 233, 237

**Anforderungen:** A10

ADR `0021-eine-plugin-api-fuer-kern-und-nutzer`. Bestehend: erweiterungen/38 (blockiert von 31), 35, 48 bis 51, kern-und-ports/02 bis 09.

## Abnahmekriterien

- [x] Der Plan nennt jeden Host-Dienst mit Schnittstelle (aus `files`, `appFiles`, `watcher`, `log`, `platform`, `system`, `pty`, `settings`, `scopes`, `registry`, `ports.*`), wie ein Manifest ihn anfordert und wer ihn gewährt.
  - Prüfung: review · Abschnitt „Plugin-Modell“ im Plan mit Entscheidungsnummern · manual
  - Beleg: manuell · Plan, Abschnitt „Plugin-Modell“ (E137 bis E140, E161 bis E166, E189 bis E194); Schnittstellen je Dienst in Abschnitt 3 der [Erhebung](../../architecture/research/einordnung/e-host-dienste.md)
- [x] Der Plan nennt, wie ein Manifest Rechte auf Operationen des Katalogs nennt (Art `plugin`), was aus den Einzweck-Plätzen (`studioFrame`, `openQuestion`, `askAutopilotQuestion`) wird und wie die Interzeptoren der Workflows ein Dienst des Hosts werden.
  - Prüfung: review · Abschnitt im Plan · manual
  - Beleg: manuell · Plan, Abschnitt „Ein Tor, ein Rechtemodell“ (E161, E162, E183, E210, E217); Einzweck-Plätze und Interzeptoren in der Erhebung, Abschnitte 5 bis 8, mit E163, E164 und E166; die Plätze der Oberfläche übernimmt 86 aus dem Entwurf von Pull Request #357, Ticket 13 (E147)
- [x] Je Eintrag der Erlaubnisliste (`tests/lint/core-glieder-erlaubt.ts`, 122 Einträge auf diesem Branch, 123 nach Pull Request #351; vor dem Bau neu gezählt gegen `main`, E209) steht das Ziel: Operation, Host-Dienst oder bleibt mit Entscheidung des Nutzers.
  - Prüfung: review · Tabelle im Plan · manual
  - Beleg: manuell · Tabelle je Eintrag in Abschnitt 1 der [Erhebung](../../architecture/research/einordnung/e-host-dienste.md) für beide Stände (122 auf `main`, 123 nach Pull Request #351, E209); jedes Bauticket nennt seine Einträge
- [x] Der Entwurf ist mit `review-plan loesung` unabhängig geprüft; die Folgetickets sind danach berichtigt und tragen einen Status ohne offene Frage.
  - Prüfung: review · Bericht unter `.scratch/architecture/research/`; Status der Folgetickets · manual
  - Beleg: manuell · Drei volle Prüfungen bestand der Entwurf nicht ([erste](../../architecture/research/einordnung/k-pruefung-host-dienste.md), [zweite](../../architecture/research/einordnung/m-zweite-pruefung-host-dienste.md), [dritte](../../architecture/research/einordnung/o-dritte-pruefung-host-dienste.md), die dritte ohne P0). Die schmale Nachprüfung nach E230 ist nach einem zweiten Blick bestanden ([Bericht](../../architecture/research/einordnung/p-nachpruefung-host-dienste.md)); die 40 Folgetickets stehen auf `ready-for-agent`

## Comments

- 2026-12-25: Entschieden vom Nutzer am 24. und 25. Dezember 2026 (E137 bis E140, E161 bis E166, E189 bis E194, E209 bis E218, E225 bis E233 und E237); nach der bestandenen Nachprüfung geschlossen nach E112.
