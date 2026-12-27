---
stage: verify
---

# 11: PRs nach Azure DevOps veröffentlichen und dort mergen

**What to build:** Push, Veröffentlichen als Entwurf und Merge gehen bei Azure DevOps mit denselben Rückfragen und Sperren wie bei GitHub.

**Type:** task

**Blocked by:** 07, 10

**Status:** ready-for-agent

Plan: [Azure DevOps lesen](../specs/azure-devops-lesen.md) · Entscheidungen 26, 27, 30 · [ADR 0058](../../../docs/adr/0058-pull-requests-ueber-eine-plattform.md)

**Anforderungen:** A7, A8, A11, A12

## Abnahmekriterien

- [x] Push und Veröffentlichen legen wie bei GitHub den Branch und einen Entwurf an, nur im Repository aus `origin`.
  - Prüfung: critical · Fremde Push-Adresse: `forbidden`, kein Schreiben · manual
  - Beleg: test · azure-push.test.ts: nur der bestätigte Commit nach origin, fremde Push-Adresse abgelehnt; pull-request-writes.test.ts: Entwurf mit genau diesem Body · ffdea27f8
  - Beleg: manuell · Am Testprojekt mit echtem az geprüft, Entwurf angelegt, fremdes Konto und falscher Commit abgelehnt; der git push selbst ist dort nicht geprüft
- [x] Ein zweiter Versuch nach verlorener Antwort legt keinen zweiten PR an.
  - Prüfung: critical · Test mit Zeitgrenze nach dem Schreiben · manual
  - Beleg: test · pull-request-publishing.test.ts und pull-request-landing.test.ts: verlorene Antwort, auch nach Neustart · ffdea27f8
  - Beleg: manuell · Am Testprojekt mit echtem az geprüft, Antwort verworfen, zweiter Versuch nimmt denselben Entwurf, ein PR zum Branch
- [x] Ein Merge geht nur mit Freigabe des genannten Commits, bestandenen Checks, ohne Blocker, offene Befunde und Entwurf.
  - Prüfung: critical · Derselbe Test je Sperre für beide Plattformen · manual
  - Beleg: test · merge-locks.test.ts: je Sperre derselbe Test für GitHub und Azure DevOps · ffdea27f8
  - Beleg: manuell · Am Testprojekt mit echtem az geprüft, als Entwurf und ohne Pflicht-Freigabe ging nichts hinaus
- [x] Der Merge nennt den bestätigten Commit und setzt Umgehen von Policies, Löschen des Branches und Weiterschalten der Work Items auf `false`; automatisch abschließen kommt nie vor.
  - Prüfung: critical · Test prüft den Body vollständig · manual
  - Beleg: test · pull-request-writes.test.ts: Body von Squash und Merge vollständig verglichen · ffdea27f8
  - Beleg: manuell · Am Testprojekt mit echtem az geprüft, beide Arten abgeschlossen, Quell-Branch blieb, automatisch abschließen aus
- [x] Als gemergt gilt der PR erst, wenn der Dienst `completed` meldet; dauert es länger, steht das da, und ein zweiter Klick mergt nicht noch einmal.
  - Prüfung: critical · Test mit verzögertem Abschluss · manual
  - Beleg: test · pull-request-merging.test.ts: verzögerter Abschluss, zweiter Klick liest nur; pull-request-landing.test.ts: Zeit im Datensatz erst mit completed · ffdea27f8
  - Beleg: manuell · Am Testprojekt mit echtem az geprüft, Annahme mit active/queued, Wert erst nach completed, weitere Klicks senden nichts
- [x] Ein gekoppelter Azure-PR wird nie ersatzweise lokal gemergt, auch nicht bei abgeschalteter Erweiterung.
  - Prüfung: critical · Kein lokaler Merge je Fall · manual
  - Beleg: test · pull-request-landing.test.ts: „geht nie ersatzweise lokal“, neun Fälle · ffdea27f8
- [x] Bewegt sich Head oder Ziel-Branch nach der Freigabe, wird nicht gemergt.
  - Prüfung: critical · Test je Seite · manual
  - Beleg: test · merge-locks.test.ts und pull-request-merging.test.ts: Head und Ziel je einzeln, auch beim letzten Nachlesen · ffdea27f8
  - Beleg: manuell · Am Testprojekt mit echtem az geprüft, falscher Head und falsches Ziel abgelehnt, main unverändert
- [x] Bleibt die Antwort aus, steht das da, und Minimap liest vor dem nächsten Versuch beim Dienst nach, auch nach einem Neustart.
  - Prüfung: critical · Test für Veröffentlichen und Merge · manual
  - Beleg: test · pull-request-landing.test.ts: Veröffentlichen und Merge mit neuem Dienst; PrBothPlatforms.test.ts: Text · ffdea27f8
  - Beleg: manuell · Am Testprojekt mit echtem az geprüft, nach verworfener Antwort las der zweite Versuch nur nach
- [x] Eine Beschreibung über 4000 Zeichen nennt den Grund, bevor der Branch gepusht wird (Entscheidung 33).
  - Prüfung: standard · Kein Push · manual
  - Beleg: test · azure-push.test.ts: Beschreibung und Titel vor Push und Anlegen · ffdea27f8

## Comments

2026-12-24 · Neu gefasst nach den Entscheidungen 26 bis 30.

2026-12-24 · Seit Ticket 06 zeigt die Oberfläche den Merge auch bei Azure-PRs; der Hauptprozess lehnt ihn mit „nicht unterstützt“ ab. Vor einem Release muss er gehen oder dort fehlen.

2026-12-24 · Vom Nutzer zum Bau freigegeben, nach 10. Am Testprojekt gesehen: Eine Pflicht-Policy, die nach dem PR entstand, fehlt in `az repos pr policy list`. Vor dem Merge mit einem neuen PR klären, ob eine Pflicht-Policy sonst immer erscheint.

2026-12-24 · Am Testprojekt mit `az rest` probiert (PR anlegen und abschließen):
- Ein zweiter PR zu denselben Branches scheitert mit `GitPullRequestExistsException`.
- Ein Entwurf (`GitPullRequestDraftCannotCompleteException`, Status 500), ein falscher Commit (`GitPullRequestStaleException`) und eine fehlende Pflicht-Freigabe mit `bypassPolicy: false` (`GitPullRequestUpdateRejectedByPolicyException`) lehnt der Dienst ab.
- Der angenommene Merge antwortet mit `active` und `mergeStatus: queued`; `completed` steht erst beim Nachlesen da. Der Quell-Branch blieb.
- Bei einem Entwurf nennt der Dienst keine Pflicht-Policies, danach schon. Eine leere Liste heißt dort nicht „bestanden“.

2026-12-25 · Gebaut, dazu `main` eingeführt. Eine unabhängige Prüfung fand nichts der Stufen P0 und P1 und acht Punkte der Stufe P2, dazu einen Test ohne Wirkung. Behoben sind alle bis auf den Datensatz nach einem Abgleich ([Ticket 13](13-datensatz-nach-abgleich.md)).

Entwurf grün auf ffdea27f8 (Lauf 51728140390), E2E dort 255 Fälle bestanden. Lokal auf demselben Commit mit Exit 0: Typprüfung, `check:fast` (14.001 Tests), `quality:change`, `check:push`, Build und Budget.

Am Dienst gesehen: Eine Pflicht-Policy steht bei einem neuen PR in der Liste, sobald er kein Entwurf mehr ist. Einen Titel über 400 Zeichen kürzt der Dienst ohne Fehler; Minimap lehnt ihn vor dem Push ab. Ein Merge dauert dort rund 20 bis 30 s, weil jeder Aufruf von `az` mehrere Sekunden braucht.

Bekannte Grenze: Der Dienst lehnt nur einen bewegten Head ab. Bewegt sich das Ziel zwischen dem letzten Abruf und dem Merge, geht er durch (ADR 0058).

Nicht geprüft: `git push` zu Azure DevOps mit echter Anmeldung und ein neuer Merge, nachdem der Dienst einen angenommenen nachträglich abgelehnt hat.

2026-12-25 · Nach allen PR-Tickets aufgeräumt (`448f646b1`, `c92a2e390`): Regeln beider Plattformen stehen einmal, unabhängige Abrufe laufen nebeneinander. Entwurf grün auf c92a2e390 (Lauf 51751696294), E2E 255 Fälle. Die Prüfung am Testprojekt mit echtem az lief danach noch einmal mit gleichem Ergebnis; ein Zeitgewinn ist nicht belegt, weil az dabei insgesamt langsamer antwortete.
