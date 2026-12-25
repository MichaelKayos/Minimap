# 95: Dateien ohne Fenster: Ordnerwächter und Vorschau hängen an der Umgebung

**What to build:** Der Ordnerwächter und das Beobachten einer Datei für die Vorschau hängen an der Umgebung und an einem Abonnenten statt an einem Fenster, damit die Gruppen des Bereichs sie ohne Fenster rufen können.

**Type:** task

**Blocked by:** agenten-zugriff/54, workflow-board/68

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 97, 126

**Anforderungen:** A2, A4

Bindung laut [Tabelle](../../architecture/research/einordnung/a-dateien.md), Abschnitt „Weitere Punkte“: Ordnerwächter und Vorschau je Feld; den zweiten Teil (Dateiliste, Textsuche, Markdown-Index) löst 96. Betroffen sind `src/main/ipc/routes/explorer.ts` und `preview.ts` und die Dienste `watch.ts` und `preview-watch.ts` unter `src/main/explorer/`; die Dienste selbst hat die Erhebung nicht gelesen. Dieses Ticket legt keine Operation an; die Ströme des Katalogs baut 97.

## Abnahmekriterien

- [ ] Der Ordnerwächter (`src/main/explorer/watch.ts`) beobachtet einen Ordner je Abonnent. Die Route `explorer.showFolders` bildet die Menge der aufgeklappten Ordner eines Fensters auf solche Abonnements ab; Vertrag und Oberfläche bleiben unverändert.
  - Prüfung: standard · Unit-Test des Wächters ohne Fenster; die bestehenden Tests der Route laufen · manual
- [ ] Zwei Abonnenten desselben Ordners teilen sich einen Wächter des Ports `file-watcher`; nach dem letzten Abmelden hält der Kern keinen.
  - Prüfung: standard · Unit-Test mit dem Fake des Ports: Zahl der Wächter bei zwei Abonnenten und nach dem Abmelden · manual
- [ ] Inhalt und Änderungen einer Datei liefert der Dienst (`src/main/explorer/preview-watch.ts`) zu einem Pfad je Abonnent, ohne Feld. Die Vorschau eines Feldes (`slot`) abonniert ihn, auch aus den Routen von Git und Workflow, die `showPreview` rufen.
  - Prüfung: standard · Unit-Test des Dienstes ohne `slot`; die bestehenden Tests der drei Routen laufen · manual
- [ ] Schließt die Umgebung, enden ihre Wächter und Beobachtungen; ohne Fenster bleibt nichts davon zurück.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster: Umgebung öffnen, Ordner und Datei beobachten, Umgebung schließen, kein Wächter bleibt · manual
- [ ] Im Fenster verhalten sich Explorer und Vorschau wie vorher.
  - Prüfung: standard · Bestehende Unit-Tests laufen; die betroffenen E2E-Journeys · manual

## Comments
