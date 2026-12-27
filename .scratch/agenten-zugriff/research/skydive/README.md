# OpenAI Skydive: Recherche

Stand: 2026-12-20. Zweimal abgerufen und geprüft (HTTP 200, Seite von OpenAI, „Skydive“ steht darin): die Ankündigung, die Feature-Doku, der Hilfeartikel und die MCP-Doku von Codex. Die Seite zum Modell, der Forumsbeitrag und die Apps-SDK-Referenz stammen nur aus dem ersten Rechercheschritt und sind nicht ein zweites Mal geprüft. Zitate sind kurz und wörtlich.

## Ergebnis

Den Namen gibt es, und er ist eindeutig. Skydive ist eine Funktion von OpenAI zur Bedienung des Computers über den Bildschirm. Sie ist keine MCP- oder Werkzeug-Schnittstelle.

| Aussage | Quelle (primär) |
| --- | --- |
| „Skydive is a new interface for your computer that turns words into actions.“ Angekündigt am 14.12.2026 für macOS, Nachtrag vom 18.12.2026: auch Windows. | <https://openai.com/index/meet-skydive/> |
| Sieht den Bildschirm als Live-Video des „entire desktop“ statt einzelner Screenshots, Sprache als Audiostrom, Anmerkungen auf dem Bildschirm. | <https://openai.com/index/meet-skydive/> |
| Plattformen: macOS 26 oder neuer, Windows 10 (2004, Build 19041) oder neuer; Linux nicht genannt. Einrichtung fragt nach Bildschirmaufnahme und Steuerung. Einzige app-bezogene Einstellung: „Keep focus in Skydive“ (Automatisch). | <https://learn.chatgpt.com/docs/features/skydive> (Weiterleitung von developers.openai.com/codex/features/skydive) |
| Rechte: macOS Bildschirmaufnahme und Bedienungshilfen, Windows Bildschirmaufnahme, Mikrofon nur für Sprache. Pausiert vor Aktionen wie Senden oder endgültigem Löschen; Nutzer übernimmt durch Maus oder Tippen, zweimal Esc beendet. OpenAI speichert kein Video und kein Audio. | <https://help.openai.com/en/articles/20001745-using-skydive-on-your-mac> (Titel „Using Skydive on Mac and Windows“) |
| Modell GPT-6.1 Terra (nicht zweimal geprüft). | <https://deploymentsafety.openai.com/gpt-6-1-terra/introducing-skydive> |
| Verfügbar in der ChatGPT- und Codex-Desktop-App; zum Start für Pro und Business Premium, ohne EWR, Vereinigtes Königreich und Schweiz; Plus und Business Standard mit Testzeitraum bis 2. Januar. | Ankündigung und <https://community.openai.com/t/meet-skydive-use-your-computer-at-the-speed-of-thought/1431315> (Forum von OpenAI); Hinweis auf X von @OpenAIDevs (sekundär gewertet) |

**Was keine Primärquelle sagt:** nichts zu MCP, Connectors, Apps SDK, einer API, Deep Links, einem Zugriff auf den Barrierefreiheitsbaum (Bedienungshilfen steht nur als Recht unter macOS), Ausnahmelisten für Apps oder dem Umgang mit Fenstern, die sich vor Aufnahmen schützen.

**Nicht von OpenAI (ignoriert):** inoffizielle Brücken `github.com/gulbaki/skydive-mcp`, `github.com/baochengjie814/skydive-windows`; Presse und Blogs, die die Primärangaben wiederholen.

## Codex als Gastgeber: was am MCP-Endpunkt zählt

Quelle: <https://learn.chatgpt.com/docs/extend/mcp?surface=cli> (Ziel von developers.openai.com/codex/mcp).

- **Transport:** stdio und Streamable HTTP. Beide hat Minimap.
- **Anmeldung:** `bearer_token_env_var` ist „Environment variable name for a bearer token to send in `Authorization`“. Dazu kommen `http_headers`, `env_http_headers` und OAuth. Der Weg von Minimap (`MINIMAP_MCP_TOKEN`, mcp-server/10) passt.
- **Fristen:** `tool_timeout_sec` hat die Vorgabe 60, `startup_timeout_sec` die Vorgabe 10. Ein Blick muss weit darunter bleiben.
- **Freigaben:** Der Modus `writes` „prompts for tools that aren't marked read-only“. Welche Annotation das ist, sagt die Seite nicht; vermutlich `readOnlyHint` aus MCP. Mit `enabled_tools` und `disabled_tools` filtert der Nutzer Werkzeuge.
- **Größe:** `tools.<tool>.output_token_limit` begrenzt die Ausgabe je Werkzeug. Bilder klein halten.
- **Bildinhalte** in Werkzeugantworten: auf der Seite nicht beschrieben, also nicht belegt. Das prüft Ticket 13 mit Codex.
- **Apps SDK** (<https://developers.openai.com/apps-sdk/reference>), nur falls Minimap je ChatGPT-Apps bedient: `readOnlyHint`, `destructiveHint`, `openWorldHint` sind Pflicht. Die Hinweise „only influence how ChatGPT or Codex frames the tool call“; die Prüfung bleibt beim Server.

## Was Minimap für Skydive ändern muss (Schluss daraus, keine Quelle)

1. **Aufnehmbar bleiben.** Kein `setContentProtection` als Vorgabe, sonst sieht Skydive nichts (heute nirgends gesetzt). Ein Schalter dafür ist Entscheidung E10.
2. **Auf Video lesbar.** Status als Wort ist schon Regel. Prüfen: Symbol-Knöpfe ohne sichtbaren Namen, Zustände nur bei Hover, kleine Kontraste in schmalen Feldern, Tooltips als einzige Beschriftung.
3. **Klare Namen für Folgen.** Knöpfe mit Folgen heißen „Löschen“, „Senden“, „Commit“, „Pushen“. Die Pause von Skydive richtet sich laut OpenAI nach solchen Aktionen. Dass sie die Beschriftung liest, ist eine Vermutung.
4. **Barrierefreiheit.** ARIA-Rollen und -Namen helfen über Bedienungshilfen unter macOS, falls Skydive sie liest (nicht belegt). Sie schaden nicht.
5. **Geheimnisse.** Skydive sieht, was Minimap zeigt: Terminalausgaben, den gekürzten Token, Inhalte anderer Sessions. Minimap kann das nicht begrenzen. Der Nutzer erteilt das Recht im Betriebssystem. Das gehört in die Doku, nicht in einen Hinweis in der App.
6. **Kein doppelter Weg.** Skydive und `minimap` können gleichzeitig wirken: Skydive klickt, ein Agent am Endpunkt navigiert. „Nutzer hat Vorrang“ (Grund `user-active`) gilt auch für Eingaben von Skydive, denn Minimap kann sie nicht von denen des Menschen unterscheiden. So soll es sein.
7. **Am Endpunkt nichts Eigenes.** Für Skydive selbst braucht der Endpunkt nichts. Für Codex daneben gelten die Annotationen und kleinen Bilder aus dem Entwurf.
