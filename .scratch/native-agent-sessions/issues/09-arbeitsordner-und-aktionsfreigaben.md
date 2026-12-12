---
stage: build
---

# 09: Arbeitsordner binden und Aktionsfreigaben durchsetzen

**What to build:** Codex-Codeaufträge an einen geprüften Hauptordner oder vorhandenen Worktree binden und Dateiänderungen sowie Befehle mit getrennten einmaligen Freigaben ausführen. Die Freigabe hängt an der konkreten Aktion und dem beim Laufstart bestätigten Rechteprofil.

**Type:** task

**Blocked by:** 04, 05

**Status:** ready-for-agent

## Umfang

Umsetzung im Hauptprozess und überprüfbare Ausgabe über den Vertrag aus 03. An die [Worktree-Aufräumprüfung](../../../src/main/git/worktree-cleanup.ts) und die [getrennten Plan- und Rechteentscheidungen](../code-work.md#arbeitskopie-kontext-und-rechte) anknüpfen. Die Oberfläche zur Optionswahl gehört zu 08. Diff und verifizierte Testnachweise gehören zu 10.

## Abnahmekriterien

- [ ] Hauptordner und vorhandener Git-Worktree werden vor dem Start und beim Fortsetzen auf der Hauptprozess-Seite geprüft und im Lauf festgehalten. Renderer-Pfad, fehlender oder ausgetauschter Worktree und Pfad außerhalb der gewählten Umgebung führen zur Ablehnung. Tests decken Alias-Schreibweisen, Symlinks und Windows-Junctions ab.
- [ ] Eine native Reservierung ist schon vor dem Start für die Belegungsprüfung sichtbar. Parallel angestoßenes Bereinigen und Starten oder Fortsetzen können denselben Worktree nicht gleichzeitig übernehmen. Die bisherigen Sperren für Terminal-Sessions bleiben wirksam. Mehrere Schreiber in derselben Arbeitskopie werden dem Nutzer angezeigt und erfordern eine bewusste Auswahl.
- [ ] `Nur lesen` lässt einen geprüften Leseauftrag zu. Ein Test belegt, dass die Laufzeit eine Änderung oder Befehlsausführung in diesem Profil verweigert und dass ein Auftrag nicht über die Ordnergrenze hinaus schreibt. Ohne nachgewiesene wirksame Grenzen bleibt Code-Ausführung deaktiviert.
- [ ] Im Profil `Mit Freigabe` liefert eine Änderung ihre Zielpfade, ein Befehl Kommando, Argumente und Ausführungsordner. Jeweils nur die passende Entscheidung startet die zugehörige Aktion. Änderung und anschließender Befehl brauchen getrennte Antworten. Eine Ablehnung oder unbekannte Aktion führt zu keinem Effekt. Modell-, Aufwands- oder Profiländerungen im Entwurf verändern keine offene Anfrage.
- [ ] Zwei Fenster, doppelte Antworten, ein fremder Lauf, eine alte Anfrage und eine Rückmeldung nach bestätigtem Abbruch liefern im Test höchstens eine wirksame Antwort. Die UI erhält die bestätigte Auflösung und die Laufzeit den ursprünglichen Anbieterbezug. Aktionseffekt, begrenzte Ausgabe und Exit-Code werden separat aus bestätigten Laufzeitereignissen ableitbar, wenn diese sie liefern.

## Comments
- 6f54bf05, 385cd32a, 38f7464b: gebaut in Welle 4, Prüfung am Ende.
- Integrierte Prüfung: Formatierung, Typprüfung und Lint bestanden. `npm run check` scheiterte in `npm test`: 13 fehlgeschlagen, 8587 bestanden, 34 übersprungen. Elf Zeitüberschreitungen in Regel-, CLI-, Setup- und Workflow-Tests. `delivery-crash.test.ts`: `expected '' to contain „Persistenzgrenze erreicht“`. `branch-watch.test.ts`: `expected 7 to be 5`. Alle sieben Fehler der Electron-Stufe bestanden im Einzeltest. [Paketabnahme und Grenzen](13-codex-paketabnahme.md).
- Nachlauf: `npm run quality:change -- --base 324d9e2c` bestanden. Die betroffenen Anwendungs- und Regeltests bestanden über getrennte Läufe. Der gemeinsame Prüfaufruf blieb rot, daher bleibt das Ticket in der Bauspalte.
