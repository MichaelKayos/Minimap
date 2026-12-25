# 63: Erlaubnisliste berichtigen: zwei tote Einträge von Git fallen, die Ports der Interaktionen erscheinen, neu gezählt gegen `main`

**What to build:** Die Erlaubnisliste der `core`-Sonderrechte zeigt, was Kern-Erweiterungen wirklich halten: Zwei Einträge ohne lebenden Aufruf fallen, und die Regel sieht auch Schnittstellen, die ein Haupt-Teil aus einer anderen Datei importiert.

**Type:** task

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 10 · Entscheidungen 140, 209

**Anforderungen:** A10

Einträge, die dieses Ticket entfernt (2 von 122 in `tests/lint/core-glieder-erlaubt.ts`, Stand dieses Branches): `git`: `terminals`, `sessions`. Ziel je Eintrag: [Tabelle der Einordnung](../../architecture/research/einordnung/e-host-dienste.md). Vor dem Bau wird gegen `main` neu gezählt; ein Eintrag ohne Ziel hält das Ticket an (E209). Die Liste zählt danach zwei Einträge weniger und die Ports der Interaktionen mehr (neun auf diesem Branch, sieben nach Pull Request #351). Die Einordnung zählt beide Stände: 122 Einträge auf diesem Branch, 123 nach #351. Ohne Blocker: E140 nennt es das erste kleine Ticket, die Erhebung führt es „vorab“.

## Abnahmekriterien

- [ ] `git` hält `terminals` und `sessions` nicht mehr; der Rückfall in `src/main/ipc/plugins/git/routes/git.ts`, den der Zusammenbau nie nimmt, ist entfernt.
  - Prüfung: standard · Regeltest `tests/lint/core-glieder.test.ts` mit zwei Einträgen weniger; Typecheck · manual
- [ ] Die Regel löst auch Schnittstellen auf, die `index.ts` eines Haupt-Teils aus einer anderen Datei importiert. Die Ports aus `InteractionPorts` (`src/main/ipc/plugins/interactions/parts.ts`; neun auf diesem Branch, sieben nach Pull Request #351) stehen danach mit Grund in der Liste.
  - Prüfung: standard · Regeltest mit gutem und schlechtem Fall: ein importiertes Glied ohne Eintrag scheitert · manual
- [ ] `docs/erweiterungs-api.md` nennt im Absatz zu Ereignis und Eingriff die Freigabe je Lauf (ADR `0040`) statt des Satzes „ein eigenes Recht gibt es nicht“.
  - Prüfung: standard · Absatz im Diff · manual
- [ ] Das Verhalten im Fenster ist unverändert.
  - Prüfung: standard · betroffene E2E-Journeys · manual
- [ ] Die Liste ist gegen `main` neu gezählt, bevor ein anderes Ticket des Schritts 10 startet: Die Tabelle der Einordnung nennt je Eintrag ein Ziel, und ihre Zahlen je Ziel und je Erweiterung stimmen mit der Liste überein. Ein Eintrag ohne Ziel (etwa `machine` von `pull-requests` aus Pull Request #333) steht unter `## Comments` und hält das Ticket an, das seine Erweiterung umstellt (E209).
  - Prüfung: review · Zählung je Erweiterung und je Ziel im Ticket; Abgleich mit `tests/lint/core-glieder-erlaubt.ts` auf `main` · manual

## Comments

25.12.2026 · **Neu gezählt gegen `main`** (`bd8fa8bdc`; #351 und #333 liegen nicht darin). Die Liste hat dort 123 Einträge, nicht 122.

| Erweiterung | `main` | Host-Dienst | Operation | eigene Operation | eigener Port | Fähigkeit | entfällt | ohne Ziel | nach 63 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| harness-details | 3 | 2 | 1 | | | | | | 3 |
| git | 16 | 5 | 9 | | | | 2 | | 14 |
| system-monitor | 6 | 3 | 1 | | 2 | | | | 6 |
| canvas | 5 | 5 | | | | | | | 5 |
| worktrees | 6 | 2 | 4 | | | | | | 6 |
| extension-development | 11 | 6 | 3 | 2 | | | | | 11 |
| design-studio | 17 | 10 | 3 | 2 | 1 | 1 | | | 17 |
| studio-assistants | 4 | 3 | 1 | | | | | | 4 |
| inbox | 31 | 10 | 15 | 3 | 2 | | | 1 | 31 |
| interactions | 13 | 9 | 4 | | | | | | 22 |
| pull-requests | 11 | 2 | 7 | | 2 | | | | 11 |
| **Summe** | **123** | **57** | **48** | **7** | **7** | **1** | **2** | **1** | **130** |

**Ein Eintrag ohne Ziel:** `inbox` `ports.inboxBundling` (kürzere Ruhefenster für den Testbuild, agent-inbox/55, mit #352 in `main`). Er hält erweiterungen/71 an, das `inbox` umstellt (E209). Alle anderen Einträge stehen in der Tabelle der Einordnung genau einmal; keine Zeile dort ist zu viel. Die neun Ports der Interaktionen kommen mit diesem Ticket dazu (Ziel: eigener Port, erweiterungen/72).

25.12.2026 · **Ziel von `inbox` `ports.inboxBundling` entschieden** (Nutzer, E249): ein eigener Port wie `ports.inboxHost`. Damit ist kein Eintrag mehr ohne Ziel (eigener Port 8 statt 7, ohne Ziel 0), und erweiterungen/71 ist dafür nicht mehr angehalten. Gebaut wird der Port erst mit erweiterungen/71; die Liste ändert sich hier nicht. Eingetragen in der [Einordnung](../../architecture/research/einordnung/e-host-dienste.md) unter „Stand nach #352“.

25.12.2026 · **Befunde GLIEDER-1 und GLIEDER-2 der Review behoben.**

- **GLIEDER-1:** `tests/lint/core-glieder.test.ts` vergleicht jetzt zusätzlich je Haupt-Teil `fields` zur Laufzeit mit der Liste, in beide Richtungen und unter `ports` je Port. Aus `fields` allein baut `coreFields` das `core` des Teils, darum hängt die Grenze nicht mehr davon ab, ob sich ein Typ im Quelltext auflösen lässt. Der Kopfkommentar sagt das so zu und nennt das Lesen der Zugriffe eine Näherung. Beleg: drei vorübergehende Änderungen am `system-monitor`, je mit einem Glied ohne Eintrag (Typalias mit `core.ports` als Ganzem, `CoreContext<MonitorCore & { … }>` neben einem lesbaren Kontext, zwei gleichnamige Schnittstellen). Die alte Regel blieb jedes Mal grün (22 von 22), die neue scheitert jedes Mal am `system-monitor`. Dazu eine Probe in der Datei. Die Liste ist unverändert.
- **GLIEDER-2:** `docs/ereignisse.md` nennt statt „Wer Ereignisse der Workflows lesen darf, darf eingreifen“ die Freigabe je Lauf (ADR `0040`). Derselbe Satz stand auch im Nachtrag von ADR `0033` und ist dort mit Verweis berichtigt. Weitere Stellen in `docs/` fanden sich nicht.
