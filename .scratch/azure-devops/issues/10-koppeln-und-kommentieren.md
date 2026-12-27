---
stage: verify
---

# 10: Azure-PRs koppeln, kommentieren und Beschreibung übertragen

**What to build:** Ein lokaler PR lässt sich mit einem Azure-PR koppeln; Kommentare, Antworten und die Beschreibung gehen nach Rückfrage hinaus.

**Type:** task

**Blocked by:** 06

**Status:** ready-for-agent

Plan: [Azure DevOps lesen](../specs/azure-devops-lesen.md) · Entscheidungen 26, 27, 28 · [ADR 0058](../../../docs/adr/0058-pull-requests-ueber-eine-plattform.md)

**Anforderungen:** A7, A8, A11, A12

## Abnahmekriterien

- [x] Kommentar, Antwort und Beschreibung gehen erst nach der Rückfrage hinaus, mit dem Konto, das sie nennt.
  - Prüfung: critical · Anderes Konto: `forbidden`, kein Schreiben · manual
  - Beleg: test · PrBothPlatforms.test.ts: Rückfrage mit Konto und Text; pull-request-interactions.test.ts: anderes Konto je Vorgang, kein Schreiben · e03bba293
  - Beleg: manuell · Am Testprojekt mit echtem az geprüft, fremde Kennung: abgelehnt, nichts geschrieben
- [x] Ein Text, der mit `@` beginnt, kommt als Text an; freier Text steht nie in den Argumenten von az.
  - Prüfung: critical · Test mit `@pfad` auf eine vorhandene Datei · manual
  - Beleg: test · pull-request-writes.test.ts: Text mit @ und vorhandener Datei; Text nur in der Datei, die danach weg ist · e03bba293
  - Beleg: manuell · Am Testprojekt mit echtem az geprüft, Kommentar mit @ und dem Pfad einer vorhandenen Datei steht unverändert da
- [x] Hat sich der PR seit der Rückfrage geändert, wird nichts geschrieben.
  - Prüfung: critical · Test mit neuem Head und neuer Beschreibung · manual
  - Beleg: test · pull-request-interactions.test.ts: neuer Commit je Vorgang, neue Beschreibung · e03bba293
  - Beleg: manuell · Am Testprojekt mit echtem az geprüft, alter Commit und geänderte Beschreibung: beides abgelehnt
- [x] Eine Beschreibung über 4000 Zeichen nennt den Grund, bevor etwas hinausgeht.
  - Prüfung: standard · Grenze und ein Zeichen darüber · manual
  - Beleg: test · pull-request-interactions.test.ts: 4000 und 4001 Zeichen · e03bba293
  - Beleg: manuell · Am Testprojekt mit echtem az geprüft, 4000 Zeichen geschrieben, 4001 abgelehnt
- [x] Der schreibende Port bietet nur die Vorgänge aus ADR 0058; ein Test prüft Argumente und Body jedes Aufrufs.
  - Prüfung: critical · Kein freier Aufruf, kein Schreiben an Work Items · manual
  - Beleg: test · pull-request-writes.test.ts: genau diese Vorgänge, Argumente und Body je Aufruf · e03bba293
- [x] Koppeln und Lösen gehen wie bei GitHub, nicht bei Forks; lokale Zuweisungen bleiben erhalten.
  - Prüfung: standard · Datensatz vor und nach dem Koppeln · manual
  - Beleg: test · pull-request-pairing.test.ts: Datensatz vor, nach und nach dem Lösen, Fork abgelehnt; azure-records.test.ts · e03bba293
- [x] Eine Fassung ohne dieses Ticket meldet einen mit Azure DevOps gekoppelten Datensatz als ungültig und kann ihn nicht mergen (Entscheidung 31). Hingenommene Grenze: Liegt in einem anderen Worktree noch eine ungekoppelte Kopie, nimmt sie diese (ADR 0058).
  - Prüfung: critical · Mit dem Leser von `main` geprüft · manual
  - Beleg: test · azure-records.test.ts: ist für eine Fassung ungültig, die nur 2 und 3 kennt · e03bba293
  - Beleg: manuell · Der Nutzer hat die Grenze am 25.12.2026 angenommen
- [x] Nennt ein Datensatz ein anderes Repository als `origin`, ein nicht bestätigtes Projekt oder ungültige Werte, geht kein Aufruf hinaus; der PR bleibt gekoppelt und lässt sich nicht lokal mergen.
  - Prüfung: critical · Test je Fall, auch bösartige Namen, Nummern und Adressen · manual
  - Beleg: test · pull-request-pairing.test.ts: fremdes origin, unbestätigtes Projekt, bösartige Angaben, unlesbare Kopie; azure-records.test.ts je Feld · e03bba293
- [x] Ging die Antwort verloren, steht das da, und ein zweiter Versuch sendet weder Kommentar noch Antwort doppelt, auch nach einem Neustart.
  - Prüfung: critical · Test mit Zeitgrenze nach dem Schreiben · manual
  - Beleg: test · pull-request-interactions.test.ts: unbekannter Ausgang, dann kein doppeltes Schreiben auch mit neuem Dienst; pull-request-writes.test.ts: Zeitgrenze und Abbruch · e03bba293
  - Beleg: manuell · Am Testprojekt mit echtem az geprüft, zweites Senden von Kommentar und Antwort legt nichts an
- [x] Ohne belegtes Konto schreibt Minimap nichts.
  - Prüfung: critical · Der Weg zum Konto ist vorher an einer Organisation geklärt · manual
  - Beleg: test · pull-request-interactions.test.ts: ohne Kennung kein Aufruf; PrBothPlatforms.test.ts: Grund statt Formular · e03bba293

## Comments

2026-12-24 · Neu gefasst nach den Entscheidungen 26 bis 30.

2026-12-24 · Seit Ticket 06 bietet die Oberfläche das Koppeln auch bei einem Repository in Azure DevOps an; der Hauptprozess lehnt es mit „nicht unterstützt“ ab. Vor einem Release muss es gehen oder dort fehlen.

2026-12-24 · Vom Nutzer zum Bau freigegeben. Der Weg zum Konto ist geklärt (Entscheidung 34): `az rest`, am echten Dienst gelesen.

2026-12-25 · Gebaut, dazu `main` eingeführt. Eine unabhängige Prüfung fand einen Fehler der Stufe P1 und fünf der Stufe P2; alle sind behoben, je mit einem vorher roten Test. Das Einstiegsbudget ist um 500 Bytes angehoben.

Entwurf grün auf e03bba293 (Lauf 51693213836), E2E dort 255 Fälle bestanden. `check:push` und `quality:change` grün.

Lokal: `check:fast` mit 34.521 bestandenen Tests und Exit 1, weil `EnvironmentView.keys` und `EnvironmentView.narrow` am ausgelasteten Rechner an die Frist von 10 s stießen; allein und mit 60 s bestanden alle 25. E2E-Kern mit 33 von 34 Fällen: „Datei ansehen“ fand die Zwischenablage leer (`Expected: "export const views = …", Received: ""`), der Rechner war gesperrt. Derselbe Fall bestand in der CI.

Offen ist nur das Kriterium zu früheren Fassungen. Der Leser von `main` weist den gekoppelten Datensatz zurück. Liegt in einer anderen Arbeitskopie noch eine ältere, ungekoppelte Kopie, nimmt eine frühere Fassung aber diese und kann lokal mergen. In diesem Branch ist das nicht zu beheben; der Nutzer entscheidet.

Nicht geprüft: eine Antwort auf einen gelöschten ersten Kommentar am echten Dienst.

2026-12-25 · Der Nutzer nimmt die Grenze bei früheren Fassungen hin; sie steht in ADR 0058 und bei Entscheidung 31. Das Kriterium nennt sie jetzt und ist abgehakt.
