# 14: Releases lesen: Stand, Beobachten und Vorschau im Katalog

**What to build:** Die Releases eines Projekts, ihre Änderungen und der Diff vor dem Schreiben sind über Fenster, CLI und MCP lesbar, auch ohne Fenster.

**Type:** task

**Blocked by:** agenten-zugriff/54, agenten-zugriff/38, workflow-board/68, workflow-board/71

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 97, 107, 126, 146, 278

**Anforderungen:** A2, A4, A5

Die Anforderungen sind die des Plans der Zielarchitektur, nicht die der Spec [Releases](../spec.md).

Einträge (4): `releases.watch`, `releases.unwatch`, `releases.previewCreate`, `releases.preview` aus `src/shared/contract/releases.ts`; dazu das Ereignis `releases.state`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/c-releases.md), Gruppe RE-1. Präfix der Operationen: `releases.*` (E146); die Namen in der Tabelle sind Vorschläge.

workflow-board/71 steht als Blocker, weil der Basisordner der Releases vom Board kommt: Heute erfährt `src/main/releases/releases.ts` einen Wechsel nur aus `board.watch.onSnapshot`, also von einem Fenster. Geteilte Dateien mit 15: `src/main/releases/`, `src/shared/contract/releases.ts`, `src/main/ipc/routes/releases.ts`.

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und liest nur Release-Dateien dieses Ordners unter `<Basisordner>/releases/plan/`. Sie schreibt nichts, auch nicht den fehlenden Ordner.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern; Vergleich des Ordners vorher und nachher · manual
- [ ] Ein Aufrufer unter der Stufe der Tabelle wird mit einem geschlossenen Grund abgewiesen.
  - Prüfung: standard · Test je Art von Aufrufer und Stufe · manual
- [ ] Der Stand der Release-Dateien ist als Ergebnis lesbar und als Strom mit Momentaufnahme und Änderungen; der Strom ersetzt `releases.state`, sein Abmelden `releases.unwatch` (E126). Über MCP gibt es das Ergebnis als Operation, weil MCP keinen Strom anbietet.
  - Prüfung: standard · Test: Momentaufnahme, Änderung von außen, Änderung durch Minimap, Abmelden; das Ergebnis über `/mcp` · manual
- [ ] Beide nennen je Datei den Stand `hash`, den das Schreiben verlangt, und eine ungültige Datei mit ihrem Grund. Dass der Ordner aus der Umgebung führt, unlesbar ist oder zu viele Dateien hat, steht als `problem` da; ein fehlender Ordner ist eine leere Liste.
  - Prüfung: standard · Test je Grund und je `problem` · manual
- [ ] Passt der ganze Stand nicht in eine Antwort, sagt die Operation das mit einem geschlossenen Grund, und ein Aufrufer bekommt ein einzelnes Release. Nichts fehlt still.
  - Prüfung: critical · Test mit einem Ordner über der Grenze einer Antwort · manual
- [ ] Der Wächter gehört zur Umgebung, nicht zu einem Fenster. Wechselt der Basisordner des Boards, zieht er mit um, auch ohne Fenster.
  - Prüfung: critical · Test: zwei Abonnenten, einer meldet sich ab, der andere bekommt weiter Änderungen; Wechsel des Basisordners ohne Fenster; nach dem Ende der Umgebung bleibt kein Wächter · manual
- [ ] Liegt der Ordner der Releases oder das Ziel eines Verweises darin in Minimaps Datenordner, gilt die Regel aus agenten-zugriff/65 (E278): Kein Aufrufer außer `owner` bekommt daraus Name, Pfad oder Inhalt.
  - Prüfung: critical · Regeltest aus agenten-zugriff/65: je Operation eine Zeile mit Probe · manual

## Comments

- 2026-12-25: Angelegt nach Pull Request #284 (Einordnung der Releases).
