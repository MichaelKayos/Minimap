# Tabs + workspaces/layouts: how other tools combine them

Research for the Minimap main-area tab bar (2026-12-20).

How each claim is sourced:
- **[doc]**: I read it this session in the cited primary page.
- **[search]**: only from a web search summary of that page, which I didn't open.
- **[mem]**: my own knowledge, not checked this session.
- **[inference]**: my design judgment, not a finding.

---

## 1. Editors (model a: tabs inside each pane)

### VS Code
- **What a tab holds:** one editor: a document, a diff, settings, a terminal-as-editor, or a webview. [doc]
- **Where tabs live:** inside each **editor group**. A split creates a new group with its own tab bar, and the groups form a grid (View > Editor Layout: Two Columns, Grid 2x2 …). "VS Code uses editor groups whether or not you have enabled tabs." [doc] https://code.visualstudio.com/docs/getstarted/userinterface , https://code.visualstudio.com/docs/configure/custom-layout
- **Preview tabs:** a single click in the Explorer opens a reused tab with an *italic* title. Editing it or double-clicking turns it into a dedicated tab. Settings: `workbench.editor.enablePreview`, `enablePreviewFromQuickOpen`. [doc]
- **Pinned tabs:** they always come before unpinned tabs and don't close with Close Others or Close All. `workbench.editor.pinnedTabSizing` = normal | shrink | compact (compact shows only an icon or the first letter). An option puts pinned tabs on their own row above the others. [doc]
- **Locked groups:** new editors don't open in a locked group, and the lock survives restarts. `workbench.editor.autoLockGroups` locks terminal editors by default. [doc] This matters for agent terminals: a pane whose files open elsewhere never gets taken over.
- **Overflow:**
  - `workbench.editor.wrapTabs` wraps tabs onto several rows. [doc]
  - The "Open Editors" list/dropdown shows tabs that don't fit. [doc]
  - The tab strip scrolls by default. [mem]
  - `workbench.editor.showTabs`: "single" shows only the active editor, "none" shows no tab bar. [doc] The third value, "multiple", is from memory. [mem]
- **Editor limit:** off by default. The settings are `workbench.editor.limit.enabled`, `.value` (10), `.perEditorGroup` and `.excludeDirty`. When on, it closes the least recently used editors. [mem; the default-settings page doesn't list them]
- **Status on tabs:**
  - An unsaved editor shows a ● where the close × would be. `highlightModifiedTabs` adds a top border. [mem]
  - Problem and git decorations show as a colour plus a letter badge or count. [mem]
- **Shortcuts:**
  - Ctrl+Tab goes to the previous editor in the group, by most recent use. It can be rebound to cross-group history. [doc]
  - Ctrl+PageDown/PageUp go to the next or previous tab in visual order. [mem]
  - Ctrl+1/2/3 focus group 1, 2 or 3. [doc]
  - `workbench.editor.showTabIndex` shows each tab's number for the Ctrl+number shortcuts. [doc]
- **Restore:** VS Code reopens the folder, layout and opened files. `window.restoreWindows` = all | none | one | folders. [doc] `.code-workspace` (multi-root) files and Profiles are concepts separate from tabs. [mem]

### JetBrains (IntelliJ family) — https://www.jetbrains.com/help/idea/managing-editor-tabs.html
- **What a tab holds:** one file editor. Tabs live in each **split**: Split Right/Down, drag a tab to split, Move/Open in Opposite Group, Unsplit All. [doc]
- **Tab limit:** 10 by default, set under Closing Policy. A limit of 1 means no tabs. An unreachable number means tabs never close on their own. [doc] The policy options' exact names ("close non-modified first", LRU) are from memory. [mem]
- **Pinned tabs:** they survive the limit and Close Others. There is "Close All but Pinned", and an option to keep pinned tabs on the left. [doc]
- **Placement:** top, bottom, left, right, or hidden. Tabs show in one row (scroll or squeeze) or in multiple rows. A "Show Hidden Tabs" dropdown lists the overflow. [doc]
- **Preview tab:** italic, one per editor, replaced on the next selection. Editing it or double-clicking makes it permanent. [doc]

### Zed — https://zed.dev/docs/configuring-zed
- **Panes:** each pane has its own tabs. [doc]
- **Preview tabs:** `preview_tabs.enabled: true`. "A pane keeps at most one preview tab at a time". Each source has its own toggle: project panel on, file finder off, code navigation on. [doc]
- **Tab settings:**
  - `tabs.git_status: false` and `tabs.file_icons: false`. [doc]
  - `show_diagnostics` = off | errors | all. [doc]
  - `show_close_button: "hover"`. [doc]
  - `activate_on_close: "history"`. [doc]
- **Tab bar:** `tab_bar.show`, and `show_pinned_tabs_in_separate_row: false`. `max_tabs: null` means no limit. [doc]
- **Restore:** `restore_on_startup` = last_session (default) | last_workspace | empty_tab | launchpad. [doc]

## 2. Browsers (model c: a space or group holds a set of tabs)
- **Chrome tab groups:**
  - Groups are named and coloured. "A closed group isn't deleted": it's saved in the bookmarks bar and syncs. [doc, Android help page] https://support.google.com/chrome/answer/2391819
  - Desktop details (collapsing into a named chip, the speaker/mute icon on tabs playing audio) are from memory. [mem]
- **Arc:**
  - A **Space** holds pinned tabs and "today" (unpinned) tabs, with its own colour and optionally its own profile. Ctrl/Cmd+1..9 switch Spaces. [mem; the Spaces help page returned 403]
  - **Auto-archive:** unpinned idle tabs are archived after 12 h by default. You can change the time but not turn it off. Pinned and Favorite tabs are exempt. You restore tabs from "View Archive". [search] https://resources.arc.net/hc/en-us/articles/19228855311127
- **Edge Workspaces:**
  - A named set of tabs and favorites, saved automatically. [search] https://support.microsoft.com/en-us/edge/getting-started-with-microsoft-edge-workspaces , https://learn.microsoft.com/en-us/deployedge/microsoft-edge-workspaces
  - The older shared version showed the same tabs to everyone in one Entra tenant, so closing a tab closed it for all. The current version is described as individual use. [search] That sharing was removed comes only from a Q&A answer.
- **Safari Tab Groups:** a sidebar lists the groups, and switching group swaps the whole tab bar. Each group has its own pinned tabs and its own start page (iOS). Pinned tabs can't move between groups. [search] https://support.apple.com/guide/safari/ibrwd0cea393/mac
- **Firefox:**
  - A background pinned tab shows a dot when its title changes, as an attention cue. [mem]
  - Tabs show a playing or muted icon. [mem]
  - Newer versions add vertical tabs and tab groups. [mem]

## 3. Terminals and multiplexers (model b: a tab holds a layout of panes)
- **tmux:**
  - **Model:** server > session > window (= a tab in the status line) > pane. [doc] https://github.com/tmux/tmux/wiki/Getting-Started
  - **Window flags in the status line:** [doc] https://man7.org/linux/man-pages/man1/tmux.1.html
    - `*` current window
    - `-` last window
    - `#` activity detected (`monitor-activity`)
    - `!` bell
    - `~` silent for the `monitor-silence` interval
    - `M` contains the marked pane
    - `Z` zoomed
    - "The window name is printed in inverted colours if an alert (bell, activity or silence) is present."
  - **Layout presets:** even-horizontal, even-vertical, main-horizontal, main-vertical, tiled (`C-b M-1..5`; `C-b Space` cycles). [doc]
  - **Keys:** [doc]
    - `C-b c` new window
    - `n`/`p` next/previous
    - `0-9` by index
    - `l` last window
    - `w` tree chooser
    - `,` rename
- **Zellij:**
  - **Model:** sessions > tabs > panes (tiled and floating). [doc]
  - **Layouts:** KDL files that describe tabs, panes and commands. Applying a layout in a running session adds its tabs as new tabs. Swap layouts re-arrange a running tab. Remote layouts hold their commands until the user runs them. [doc] https://zellij.dev/documentation/layouts
  - **Resurrection:** every 60 s Zellij saves the layout and each pane's command. Viewport and scrollback are opt-in. Zellij "does not immediately run resurrected commands, but rather places them behind a "Press `ENTER` to run..." banner" (`--force-run-commands` skips it). [doc] https://zellij.dev/documentation/session-resurrection
- **WezTerm:** a workspace is just a name, holding windows > tabs > panes. Switching workspace swaps what the GUI windows show (`SwitchToWorkspace`, launcher). Layouts come from the `gui-startup`/`mux-startup` events. [doc] https://wezterm.org/recipes/workspaces.html
- **Windows Terminal:**
  - **Panes:** a tab holds a pane tree. [doc] https://learn.microsoft.com/en-us/windows/terminal/panes
    - Alt+Shift+Plus/Minus split.
    - Alt+Arrows move focus.
    - Alt+Shift+Arrows resize.
    - Ctrl+Shift+W closes a pane, and closing the last pane closes the tab.
    - `togglePaneZoom` zooms a pane.
    - `movePane` moves a pane to a tab index and creates that tab if it doesn't exist.
    - Panes can be made read-only.
  - **Restore:** `firstWindowPreference: "persistedWindowLayout"` saves window position and size, the tab layout and each pane's profile, "but not any contents of those panes", plus the working directory if the shell reports it. The default is `defaultProfile`. [doc] https://learn.microsoft.com/en-us/windows/terminal/customize-settings/startup
  - **Bell:** `bellStyle` = audible (default) | window | taskbar | all | none. [search] https://learn.microsoft.com/en-us/windows/terminal/customize-settings/profile-advanced A bell icon on the tab and tab colours are from memory. [mem]
- **iTerm2 Session Status** is the closest prior art for agent status in tabs. [doc] https://iterm2.com/documentation-session-status.html
  - **On the tab:** a subtitle (text), a coloured dot and a subtitle colour.
  - **The status set:**
    - **waiting**: blocked until you act. It can carry a reason, such as "Waiting for approval".
    - **done**: finished, not yet looked at.
    - **error**: failed, not yet looked at.
    - **working**
    - **background**: the turn is over, but background tasks still run.
    - **idle**
  - **Clearing:** pressing a key in a done or error session turns it idle.
  - **Who sets it:** programs report status over OSC 7501 (idle/working/blocked/done/error). Claude Code and Codex hooks report automatically.
  - **Alerts are opt-in:** per-pattern notify, a one-shot "Notify on Status Change", and snooze, which dims a session and un-snoozes it when its status changes.
  - **Older indicators:** a blue dot for unseen output and a bell graphic. [search] https://iterm2.com/documentation-preferences-profiles-terminal.html
  - **Caveat:** third-party issue mirrors (no primary source) report that Claude Code's redraws trigger iTerm2's unseen-output dot on idle tabs.
- **Warp:** **Tab Configs** (TOML: directory, startup commands, pane layout, parameters) replace Launch Configurations (YAML, legacy) and appear in the `+` menu. The menu also creates agent tabs and worktree configs. Vertical tabs are an option. [search] https://docs.warp.dev/terminal/windows/tab-configs , https://docs.warp.dev/terminal/windows/vertical-tabs/

## 4. Agent tools
- **Claude Code desktop:** [doc] https://code.claude.com/docs/en/desktop (first 100k characters read)
  - "The sidebar lists your sessions and lets you run several in parallel". You can group and sort the list.
  - Ctrl+Tab and Ctrl+Shift+Tab switch between sessions.
  - Alt-click (Option-click on macOS) a session, or use Open in > Split view, to show it side by side. The other pane is dimmed. Open in > New window is also offered.
  - Tabs exist only for the browser pane and for terminals, not for sessions.
  - It sends an OS notification when a session finishes a task and you aren't viewing it.
  - The part I read doesn't describe a "needs input" badge.
- **Conductor:** one **workspace per task**, each with its own branch/worktree, processes, diff and PR flow, listed in a **sidebar**. Finished workspaces are archived and restored from History. [doc] https://www.conductor.build/docs/workflow From the changelog: grouping by status (backlog / in progress / in review / done, experimental) and GitHub status in the sidebar (merged, failing CI, conflicts). [search] https://www.conductor.build/changelog/page/8
- **Cursor:**
  - Chat tabs open with Ctrl+T, each with its own context. Cursor stops two tabs from editing the same files. Agent tabs can show side by side or in a grid. [search] https://docs.cursor.com/agent/chat/tabs
  - Cursor 3's Agents Window lists all agents (local, worktree, cloud, SSH) in a sidebar where chats can be pinned. [search] https://cursor.com/changelog/3-0
  - The help page now redirects to another domain, which I didn't follow.
  - I found no documented closed set of status words.
- **Theme:** across Claude Code desktop, Conductor and Cursor 3, **agent sessions live in a sidebar list with state, and split or grid views show several at once**. None of them puts sessions in a tab strip as the primary switcher. [doc/search mix; the summary is my reading]

## 5. Accessibility
From the WAI-ARIA APG tabs pattern. [doc] https://www.w3.org/WAI/ARIA/apg/patterns/tabs/
- **Roles and attributes:**
  - `role=tablist`, with `aria-label` or `aria-labelledby`.
  - `role=tab`, with `aria-selected` and `aria-controls`.
  - `role=tabpanel`, with `aria-labelledby`.
  - `aria-orientation=vertical` for a vertical strip.
- **Keys:**
  - Tab enters the list on the active tab, and the next Tab moves to the panel.
  - Left/Right move between tabs and wrap.
  - Home and End are optional.
  - Delete (optional) closes the tab. Focus then moves to the next tab, or to the previous one if none follows.
  - Shift+F10 opens the tab's menu.
- **Activation:** use automatic activation only when panels show "without noticeable latency". Otherwise use manual activation, where arrows move focus and Enter/Space activate.

My recommendations, not from the APG page: [inference/mem]
- **Roving tabindex:** the active tab gets 0, the others -1. This is the usual way to implement the behaviour above.
- **Manual activation** if switching a tab remounts terminals and layouts. Automatic is fine only if the panels stay mounted and switching is instant.
- **Reorder by keyboard:** the APG defines none. Use Ctrl+Shift+PageUp/PageDown (as browsers and VS Code do) or a context menu "Move left/right", and confirm politely ("Moved to position 3 of 5").
- **Background status:** put the status word in the tab's accessible name. Announce through one polite live region (`role=status`), debounced, and only for transitions that need the user: waiting, failed, unseen done. Never announce output.

---

## Patterns that fit a calm app [inference]
1. **One hierarchy:** project folder > workspace tab > pane layout > pane content. In this reading, a tab = a layout of panes (model b), and Minimap's saved workspaces and presets become the tabs. This assumes a main-area tab holds only a pane layout. I haven't checked how ribbon areas (Backlog, Inbox, Files …) relate to main-area tabs, and if they can open as tabs, the model mixes in (a)/(c).
2. **Saved plus temporary tabs:** saved workspaces stay. A temporary tab replaces the previous temporary one, as preview tabs do. Signal it with italic **plus** a word in the tooltip and the accessible name, not italic alone. Nothing auto-closes.
3. **Protect running sessions:** like VS Code's locked groups, an agent pane is never replaced by opening a file.
4. **Status as icon plus word**, in the tab and in its accessible name. Use a small closed set modelled on iTerm2 (waiting, error/failed, done-unseen, working, idle), and show only what needs the user prominently. "Unseen" clears on visit or input, driven by session state, not raw output.
5. **Overflow:** one row that scrolls, plus a list or quick switcher of all tabs (JetBrains "Show Hidden Tabs", VS Code Open Editors). No squeezing, no wrapping by default.
6. **Keyboard:**
   - Ctrl+PageUp/PageDown in visual order.
   - Ctrl+Tab by most recent use, with a visible switcher.
   - Ctrl/Alt+1..9 by position.
   - Ctrl+Shift+PageUp/PageDown to move a tab.
   - Manual activation.
7. **Restore** tabs and layouts, but never resume or re-run a session on its own (Zellij's "Press ENTER to run", and Windows Terminal restores layout without contents). This fits "never two processes writing into one session".
8. **Archive, don't delete:** closed workspaces go to a history list (Chrome saved groups, Conductor History), with no timer.

## Patterns to avoid [inference]
- **Timed auto-archive or auto-closing** (Arc's 12 h, editor LRU limits): surprising, and risky when a tab holds a running agent.
- **Colour as the only meaning** (group colours, bare dots, tab colours).
- **Raw-activity flags** (tmux `#`, iTerm2 unseen-output dot): noisy with agents that redraw.
- **Two nested tab strips** (tabs per pane inside workspace tabs). Pane headers stay plain titles.
- **Sound, taskbar flashing or a toast per event** (`bellStyle: all`). At most, an opt-in OS notification for "waiting", as iTerm2 and Claude Code desktop do.
- **Shared tab state** where closing a tab closes it for everyone (old Edge Workspaces).
- **Automatic activation that remounts heavy panels.** The APG warns against this.

## Comparison of the three models

| | (a) Tabs inside each pane (VS Code, JetBrains, Zed) | (b) Tab = layout of panes (tmux, Zellij, WezTerm, Windows Terminal, Warp) | (c) Space/group = set of tabs (Arc, Chrome groups, Edge, Safari) |
|---|---|---|---|
| A tab holds | one document | a pane tree | a page; the space or group holds many tabs |
| Tabs live in | each pane/group | the window/session | a space or group inside the window |
| Saved/restored | open editors + grid, pinned/preview state | layout + commands; Zellij makes commands wait for ENTER, Windows Terminal saves no pane contents | the space or group's tabs, synced |
| Overflow | scroll, wrap, list dropdown, LRU limit | few tabs; chooser (`C-b w`), launcher | collapse groups, sidebar list, auto-archive |
| Status | dirty dot, problem/git badges | activity/bell/silence flags; iTerm2 status words | audio/mute icon, attention dot |
| Fit for Minimap [inference] | two tab levels with the split tree | closest to the existing split tree and presets | the outer level (project ≈ space) is already the environment |
