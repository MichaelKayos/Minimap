---
stage: verify
---

# 95: Dateien ohne Fenster: Ordnerwächter und Vorschau hängen an der Umgebung

**What to build:** Der Ordnerwächter und das Beobachten einer Datei für die Vorschau hängen an der Umgebung und an einem Abonnenten statt an einem Fenster, damit die Gruppen des Bereichs sie ohne Fenster rufen können.

**Type:** task

**Blocked by:** agenten-zugriff/54, workflow-board/68

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 97, 126

**Anforderungen:** A2, A4

Bindung laut [Tabelle](../../architecture/research/einordnung/a-dateien.md), Abschnitt „Weitere Punkte“: Ordnerwächter und Vorschau je Feld; den zweiten Teil (Dateiliste, Textsuche, Markdown-Index) löst 96. Betroffen sind `src/main/ipc/routes/explorer.ts` und `preview.ts` und die Dienste `watch.ts` und `preview-watch.ts` unter `src/main/explorer/`; die Dienste selbst hat die Erhebung nicht gelesen. Dieses Ticket legt keine Operation an; die Ströme des Katalogs baut 97.

## Abnahmekriterien

- [x] Der Ordnerwächter (`src/main/explorer/watch.ts`) beobachtet einen Ordner je Abonnent. Die Route `explorer.showFolders` bildet die Menge der aufgeklappten Ordner eines Fensters auf solche Abonnements ab; Vertrag und Oberfläche bleiben unverändert.
  - Prüfung: standard · Unit-Test des Wächters ohne Fenster; die bestehenden Tests der Route laufen · manual
  - Beleg: test · `tests/unit/main/explorer/file-watching.test.ts` (ohne Fenster) und `watch.test.ts` (die Fälle des Fensters, unverändert) grün; Vertrag und Oberfläche sind nicht geändert · 3953a439
- [x] Zwei Abonnenten desselben Ordners teilen sich einen Wächter des Ports `file-watcher`; nach dem letzten Abmelden hält der Kern keinen.
  - Prüfung: standard · Unit-Test mit dem Fake des Ports: Zahl der Wächter bei zwei Abonnenten und nach dem Abmelden · manual
  - Beleg: test · `tests/unit/main/explorer/file-watching.test.ts` („zwei Abonnenten teilen sich einen Wächter“) grün · 3953a439
- [x] Inhalt und Änderungen einer Datei liefert der Dienst (`src/main/explorer/preview-watch.ts`) zu einem Pfad je Abonnent, ohne Feld. Die Vorschau eines Feldes (`slot`) abonniert ihn, auch aus den Routen von Git und Workflow, die `showPreview` rufen.
  - Prüfung: standard · Unit-Test des Dienstes ohne `slot`; die bestehenden Tests der drei Routen laufen · manual
  - Beleg: test · `tests/unit/main/explorer/file-watching.test.ts` („ohne ein Feld“), `preview-watch.platform.test.ts`, `tests/unit/main/app/ticket-copy.test.ts` und `worktree-file.test.ts` grün · 3953a439
- [x] Schließt die Umgebung, enden ihre Wächter und Beobachtungen; ohne Fenster bleibt nichts davon zurück.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster: Umgebung öffnen, Ordner und Datei beobachten, Umgebung schließen, kein Wächter bleibt · manual
  - Beleg: test · `tests/unit/main/app/serve-core.file-watching.test.ts` grün: Kern ohne Fenster mit zwei Ordnern; schließt einer, bleibt darin kein Wächter, der andere läuft weiter · 3953a439
- [x] Im Fenster verhalten sich Explorer und Vorschau wie vorher.
  - Prüfung: standard · Bestehende Unit-Tests laufen; die betroffenen E2E-Journeys · manual
  - Beleg: test · bisherige Unit-Tests von Explorer, Vorschau und Routen grün; E2E `--affected=origin/main` unter Linux, die ganze erste Stufe: alle 284 Fälle grün (siehe Kommentar) · 3953a439

## Comments

01.01.2027 · [EnvironmentService, PR #34](../../architecture/specs/environment-service.md) als gemeinsame Gegenprobe. Ein Wächter endet mit seinem letzten Abonnenten, spätestens mit der Öffnung. Die bestehenden Voraussetzungen und die Abnahme dieses Tickets bleiben erhalten.
- 2026-12-28, gebaut in `9b4e4598` auf git/11: Dienst `fileWatching` je Umgebung (Port `src/main/ports/file-watching.ts`). Explorer und Vorschau des Fensters abonnieren ihn.
  - **Über das Ticket hinaus:** Folgt jemand anderes als der Besitzer einem Ordner, fehlt in der Liste jeder Eintrag, der in Minimaps Datenordner liegt oder als Verweis dorthin führt (agenten-zugriff/65). Ohne den Filter stand der Name eines solchen Verweises darin. Probe: `tests/unit/main/app/data-folder/services.platform.test.ts`, je Art von Aufrufer und in beiden Reihenfolgen.
  - Einer Datei sieht jeder Abonnent mit eigenem Zeitgeber nach; geteilt wird nur der Wächter eines Ordners, wie das Ticket es verlangt.
- Nicht geprüft: Windows, macOS, laufende App.
- 2026-12-28, nachgebessert nach den Regeltests: Meldungen eines Ordners gehen über `createStateSource`, und den Besitzer nennt nur die Fensterroute (`windowServices` in `agent-operations.ts`, neu mit `until`). Regeltests und E2E `--files=04,08` danach grün (33 von 33).
- 2027-01-01, auf `main` (`5f8ed821fb`) geführt. Ein Konflikt in `environment-service-parts.ts`, beide Dienste bleiben.
- 2027-01-01, nach dem Gegenlesen behoben:
  - **Vorschau fror ein:** Zeigte ein Fenster eine Datei aus einem Worktree und schloss derselbe Worktree daneben als eigene Umgebung, endete auch diese Vorschau, ohne Hinweis. Sie hängt jetzt an der Umgebung ihres Fensters; der Worktree ist nur der Ort, aus dem sie liest. Beleg: `tests/unit/main/explorer/file-watching.test.ts` („eine Datei aus einem Worktree hängt an der Umgebung des Abonnenten“).
  - **Abonnieren nach dem Ende:** Wer den Dienst noch hielt, konnte nach dem Schließen der Umgebung einen Wächter anlegen, den niemand mehr beendete. Heute tut das niemand, mit den Strömen aus 97 wäre es möglich gewesen. Jetzt beginnt danach nichts mehr. Beleg: ebenda („nach dem Ende der Umgebung beginnt kein Abonnement mehr“).
- 2027-01-01, zum EnvironmentService ([PR #34](https://github.com/Luis85/Minimap-Fork/pull/34)): Wann eine Umgebung endet, entscheidet dort der neue Dienst; beendet werden die Wächter weiter allein vom Auflöser über `dispose` dieses Dienstes. Hier hält kein Wächter seine Umgebung offen. Beim Zusammenführen entsteht ein Konflikt nur in den Kommentaren dieses Tickets.
- 2027-01-01, geprüft auf `3953a439` unter Linux: `npm run typecheck`, oxlint, `npm run check:fast -- origin/main` (4771 und 2661 Tests), `npm run quality:static`, `npm run quality:change` (kein neuer Befund) und die Regeltests (1875) enden mit 0.
  - E2E `--affected=origin/main`: 282 von 284 im ersten Lauf. Rot waren `eigene-komponente-beantworten` und `dev-browser-fassung`, auf unverändertem `main` (`5f8ed821fb`) genauso. Der nachgebaute Agent startet Electron, und Electron verweigert den Start als root. Als gewöhnlicher Benutzer laufen beide auf `3953a439` grün.
  - Ein zweites Gegenlesen des ganzen Diffs samt Behebungen fand keinen Fehler im Code.
