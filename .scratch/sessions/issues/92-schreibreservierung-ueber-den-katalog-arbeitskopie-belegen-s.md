# 92: Schreibreservierung über den Katalog: Arbeitskopie belegen, Session leihen, Terminal übernehmen

**What to build:** Drei Wege, die Kern-Erweiterungen heute über `core` nehmen, werden Operationen des Session-Kerns: eine Arbeitskopie für eine schreibende Aktion belegen, eine Session für Hintergrundarbeit leihen und ein Terminal übernehmen. Alle drei halten die Regel „ein Schreiber je Session“ (A24).

**Type:** task

**Blocked by:** 71, 73, agenten-zugriff/48, erweiterungen/95

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 10 · Entscheidungen 86, 116, 137, 161, 215, 218

**Anforderungen:** A10, A24

Lücken L1 und L2 in Abschnitt 9 der [Einordnung](../../architecture/research/einordnung/e-host-dienste.md). Belege am Code: `claimWriter` in `src/main/ipc/plugins/git/routes/git-writer.ts:60`, `withBackgroundLease` in `src/main/ipc/plugins/inbox/parts.ts:93`, `stopSession` mit `closeTerminal` und `forgetLocation` in `src/main/ipc/plugins/inbox/take-over.ts:22-30`. 71 reserviert je Session; dieses Ticket legt die Operationen darüber. Das Verhalten der Belegung ist entschieden (E215); ihre Form (Grund `sessions-active` mit Haltern und Stand, Ende mit dem Signal des Aufrufs) ist Vorschlag V5 der Einordnung, Abschnitt 3, „Belegen und Leihen“. Heute: Rückruf `confirmGitWrite` und Objekt mit `dispose` (`src/main/ipc/plugins/git/routes/git-writer.ts:31-47,60-84`). Die Kennungen sind Vorschläge nach E146. Es brauchen sie erweiterungen/58, erweiterungen/76, erweiterungen/78 und erweiterungen/79.

**Wartet auf die dritte Prüfung des Entwurfs:** zweiter [Bericht](../../architecture/research/einordnung/m-zweite-pruefung-host-dienste.md), Befunde N1 bis N21. Die dritte Fassung der [Einordnung](../../architecture/research/einordnung/e-host-dienste.md) arbeitet sie und die Entscheidungen E209 bis E218 ein; die Kriterien folgen ihr. Die dritte Prüfung vom 25. Dezember 2026 hat die dritte Fassung nicht bestanden: kein P0, drei P1 ([Bericht](../../architecture/research/einordnung/o-dritte-pruefung-host-dienste.md)). Die Antworten des Nutzers stehen in E225 bis E233 und sind in der vierten Fassung eingearbeitet. Die schmale Nachprüfung gegen die drei P1 ist bestanden; das Ticket ist freigegeben (E230).

## Abnahmekriterien

- [ ] `sessions.claimFolder` belegt eine Arbeitskopie für die Dauer einer schreibenden Aktion. Schreibt dort eine Session und fehlt `confirmed: true`, antwortet sie mit einem geschlossenen Grund, der die Halter (Art und Beschriftung) und den Stand der Arbeitskopie nennt; ein zweiter Aufruf mit `confirmed: true` und diesem Stand belegt, bei geändertem Stand kommt der Grund erneut (E116, E215). Die Belegung endet mit der Anfrage, die sie angelegt hat, nicht mit dem Fenster; einen Aufruf zum Freigeben gibt es nicht, und ein erneuter Aufruf in derselben Anfrage prüft neu.
  - Prüfung: critical · Test mit einer schreibenden nativen Session: Grund mit Haltern, zweiter Aufruf, geänderter Stand; Test: Die Anfrage endet oder bricht ab, die Belegung ist frei, während das Fenster offen bleibt · manual
- [ ] `sessions.lease` leiht eine Session für Hintergrundarbeit; hängt ein Terminal an ihr oder hat ein anderer sie geliehen, antwortet sie mit einem geschlossenen Grund. Die Leihe endet mit dem Signal des Aufrufs: im Handler einer Anfrage mit der Anfrage, bei Arbeit ohne Anfrage mit dem Signal, das sie mitgibt, spätestens mit der Erweiterung.
  - Prüfung: critical · Test mit einer Session, an der ein Terminal hängt; Test mit zwei Leihern; Test: Signal endet, Leihe fällt; Test: Erweiterung abschalten, Leihe fällt · manual
- [ ] `sessions.takeOver` trennt das Terminal einer Session, beendet ihren Prozess und frischt die Liste der Sessions auf; tippt gerade jemand, antwortet sie mit einem geschlossenen Grund und ändert nichts.
  - Prüfung: critical · Test mit Tippsperre; Test: Liste nach der Übernahme aktuell · manual
- [ ] Die drei Operationen stehen im Katalog, schreibend, mit der Stufe `control`.
  - Prüfung: standard · Test: `catalog.list` nennt sie; ein Aufruf mit geringerer Stufe wird abgewiesen · manual

## Comments
