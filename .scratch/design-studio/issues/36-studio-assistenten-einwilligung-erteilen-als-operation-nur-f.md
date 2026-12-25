# 36: Studio-Assistenten: Einwilligung erteilen als Operation nur für den Menschen

**What to build:** Die Einwilligung, Inhalte eines Ordners an ein Modell zu geben, erteilt eine Operation mit dem Merkmal „nur der Mensch“; den Dialog davor führt das Fenster selbst, und `ideation.start` entfällt.

**Type:** task

**Blocked by:** 35, agenten-zugriff/44, agenten-zugriff/54, workflow-board/68

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 97, 107, 123, 136

**Anforderungen:** A2, A23, A28

Heute erteilen und führen drei Einträge in einem aus: `interviews.ask` (Dialog, dann `store.authorize`), `ideation.proposals` (Dialog je Aufruf) und `ideation.start` (Dialog, dann eine Auftragskennung für 60 Sekunden). Erhebung: [Tabelle](../../architecture/research/einordnung/c-studio.md), Frage S6.

## Abnahmekriterien

- [ ] Die Einwilligung erteilt eine Operation mit dem Merkmal „nur der Mensch“ (E123): Das Tor nimmt sie nur von `owner` an und weist jeden anderen Aufrufer ab, auch mit `control`.
  - Prüfung: critical · Test je Art von Aufrufer · manual
- [ ] Den Dialog vor der Erteilung führt das Fenster selbst, mit denselben Angaben wie heute (Anbieter, Ordner, Inhalt); kein Handler des Kerns öffnet dafür einen Dialog.
  - Prüfung: standard · Komponententest des Dialogs; Suche im Code: kein `dialog.message` in `src/main/ipc/plugins/studio-assistants/` · manual
- [ ] Die Erteilung deckt, was sie heute deckt: bei Interviews das Gespräch mit seinem Anbieter, bei Ideen den einen Auftrag für 60 Sekunden. Ein zu großes oder ungültiges Designsystem antwortet vor der Erteilung mit seinem Grund.
  - Prüfung: critical · Test je Fall; Test mit abgelaufener Erteilung · manual
- [ ] `ideation.start` entfällt aus dem Vertrag; das Fenster ruft stattdessen den Dialog, die Erteilung und danach den Lauf.
  - Prüfung: standard · Kein Eintrag `ideation.start` im Vertrag; bestehende Tests der Ideen laufen · manual
- [ ] Eine unlesbare Ablage gespeicherter Erteilungen heißt „nicht erteilt“ (E136).
  - Prüfung: critical · Test mit beschädigter Datei · manual
- [ ] Texte des Dialogs nur aus dem Katalog `src/shared/i18n/`, in beiden Sprachen, kein Hinweissatz.
  - Prüfung: review · Live-Prüfung (die Live-Prüfung in der laufenden App) in beiden Sprachen · manual

## Comments
