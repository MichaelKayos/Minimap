# Wie ein Agentenverlauf die Arbeit unterstützt

16. Dezember 2026 · [Entwurf und Komponenten](../../specs/chatverlauf.md) · [Coding](../../prototype/auswahlseiten/index.html#code) · [Wissensarbeit](../../prototype/auswahlseiten/index.html#arbeit)

Drei parallele Webrecherchen untersuchten Entwicklerarbeit, Wissensarbeit und Nutzerkontrolle. Ergänzend wurden der Agent Client Protocol-Vertrag, die vorhandenen Minimap-Komponenten und der lokale Stand von main (144876501) geprüft. Die Anbieterquellen dokumentieren mögliche Funktionen. Ihre Wirksamkeit für Minimap bleibt zu prüfen.

## 1. Vom Auftrag zum nachprüfbaren Ergebnis

| Perspektive | Beobachtung und Quelle | Konsequenz für die Gestaltung |
| --- | --- | --- |
| Planung | [VS Code Chat](https://code.visualstudio.com/docs/chat/chat-overview) und [ChatGPT Deep Research](https://help.openai.com/en/articles/10500283-deep-research-in-chatgpt) zeigen Arbeitsstand und Möglichkeiten zur Steuerung. | Ein kompakter Plan benennt erledigte, laufende und blockierte Schritte. „Jetzt ergänzen“ und „Danach“ nur bei vorhandener Fähigkeit. |
| Werkzeugaktivität | [Claude Code Interactive Mode](https://code.claude.com/docs/en/interactive-mode) und [Desktop](https://code.claude.com/docs/en/desktop) bieten Einblick in Aufrufe, Unteragenten und Änderungen. | Gleichartige Lesevorgänge zusammenfassen. Fehler und ausstehende Aktionen als Wörter sichtbar lassen. Unterauftrag bei Bedarf aufklappen. |
| Debugging | [Cursor Debug Mode](https://cursor.com/blog/debug-mode) verbindet Hypothesen mit Reproduktion und Laufzeitbelegen. | Zeige Erwartung, Beobachtung, Fehlstelle und erneuten Test. Auch nach erfolgreicher Wiederholung bleibt der erste Fehler im Verlauf. |
| Review und Git | [VS Code Review](https://code.visualstudio.com/docs/agents/run/review-code-edits) und [Claude Desktop](https://code.claude.com/docs/en/desktop#review-changes-with-diff-view) verbinden Änderungen und Feedback. | Ausgangsstand nennen, Datei öffnen, Zeile kommentieren. Unbelegte Zuordnung zum Auftrag vermeiden. Vor Wiederherstellung Auswirkung auf Chat und Dateien getrennt nennen. |
| Kontext | [Claude Code Context Window](https://code.claude.com/docs/en/context-window) beschreibt begrenzten Modellkontext. | Angeheftetes Material, früher gelesene Dateien und aktuell nachgewiesenen Kontext getrennt zeigen. Fehlende Messwerte offenlassen. |

## 2. Recherche, Daten, Inhalte und Teamarbeit

| Perspektive | Beobachtung und Quelle | Konsequenz für die Gestaltung |
| --- | --- | --- |
| Recherche | [Gemini Notebook](https://support.google.com/gemininotebook/answer/16179559?hl=en) verankert Aussagen an Quellen. | Beleg direkt an der Aussage, Originalstelle und Version bei Bedarf. Auszug zitieren, fehlende Quelle benennen. |
| Analyse | [ChatGPT Datenanalyse](https://help.openai.com/en/articles/8437071-data-analysis-with-chatgpt) und [Claude Visuals](https://support.claude.com/en/articles/13979539-custom-visuals-in-chat-and-cowork) verbinden Auswertung und Visualisierung. | Einheit, Nenner, Zeit und Quelle sichtbar machen. Tabelle und Diagramm greifen auf dieselben Daten zu. Ausgewählte Zeile als Kontext übernehmbar. |
| Redaktion und Zusammenarbeit | [Microsoft Copilot Pages](https://support.microsoft.com/en-us/microsoft-365-copilot/get-started-with-microsoft-365-copilot-pages) trennt einen weiterbearbeitbaren Inhalt vom übrigen Chat. | Bei Übergabe nur die bewusst ausgewählten Aussagen, offenen Schritte, Zuständigkeiten und Quellen vorschlagen. Ziel und Inhalt vorab prüfen. |
| Multimodalität | [Gemini Dateien](https://support.google.com/gemini/answer/14903178?hl=en) und [ACP Content](https://agentclientprotocol.com/protocol/v1/content) zeigen die Bandbreite der unterstützten Ressourcen. | Dateityp, Verarbeitungsstand, Bildbeschreibung und Zeitmarke unterscheiden. Original, Transkript, Extrakt und unlesbare Quelle klar kennzeichnen. |
| Interoperabilität | [ACP Tool Calls](https://agentclientprotocol.com/protocol/v1/tool-calls) beschreibt Aktualisierungen eines Aufrufs und verschiedene Ausgabetypen. | Ein Aufruf erhält eine stabile Zeile. Späte Ergebnisse aktualisieren den richtigen Eintrag. Keine Aktion aus dem Anzeigetext ableiten. |

## 3. Kontrolle, Vertrauen und Zugänglichkeit

- [Studie zu Agentenprotokollen](https://arxiv.org/abs/2602.16844) – eine gute Übersicht kann die Prüfung beschleunigen, obwohl die Genauigkeit kaum steigt. Darum Ergebnis und ungeprüfte Annahmen gemeinsam zeigen und den Sprung zum Original erhalten.
- [W3C Chatverlauf](https://www.w3.org/WAI/WCAG21/Techniques/aria/ARIA23), [Statusmeldungen](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html) und [automatische Aktualisierung](https://www.w3.org/TR/WCAG21/#pause-stop-hide) – im Produkt abgeschlossene Ergänzungen und Statuswechsel gezielt melden. Keine Ansage jedes Tokens. Lesen, Markieren und Pausieren erhalten. Mit echten Hilfsmitteln testen.
- [W3C Dialogmuster](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/), [Eingabe beim Agenten](https://code.claude.com/docs/en/agent-sdk/user-input) und [VS Code Freigaben](https://code.visualstudio.com/docs/agents/run/approvals) – offene Entscheidungen und privilegierte Freigaben unterscheiden. Ein normaler Chatbeitrag bestätigt weder einen Befehl noch eine Dateiänderung.
- [Electron](https://www.electronjs.org/docs/latest/tutorial/security) – fremde Inhalte erhalten keinen Zugriff auf die Host-API. Dateiverweise und mediale Inhalte werden über geprüfte Ressourcen aufgelöst. Aufgabenbezogene Freigaben stammen ausschließlich vom Host.

## Grenzen und Übertragung

Die Recherche prüft keine konkreten Abo-Rechte, keine Provider-Version und keine Assistenztechnik auf einem Endgerät. Die Herstellerbeispiele sind voneinander unabhängig. Ein natives Integrationsangebot setzt eine bestätigte Fähigkeit voraus. In der Produktprobe neben der Dauer auch Fehlfreigaben, übersehene Prüflücken, Quellenauffindbarkeit, verlorene Entwürfe und ungewollte Kontextwechsel erfassen.
