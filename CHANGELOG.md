# Changelog

All notable changes to ClickEdit will be documented in this file.

This project follows semantic versioning. Each release's notes on GitHub are
taken from its section here, so add one before tagging a release.

---

## [1.2.2] - 2026-12-26

### Fixed
- Pressing Escape to close the find bar, go back to a single cursor, or cancel Japanese or Chinese text input no longer switches the note to Reading mode as well
- Double-clicking inside an embedded note puts the cursor on the embed. It used to land on an unrelated line
- Double-clicking a word in a pop-out window puts the cursor on that word
- Double-clicking a table cell with formatted text no longer makes Obsidian reformat the table

---

## [1.2.1] - 2026-12-12

### Fixed
- Double-clicking a list item puts the cursor on that item's line. It used to land on a line near the top of the note
- Double-clicking a word on a later line of a multi-line paragraph puts the cursor on that word

---

## [1.2.0] - 2026-12-12

### Added
- ClickEdit's settings appear in Obsidian's settings search (Obsidian 1.13 and later)

### Fixed
- Double-click works in notes that were already open when ClickEdit was turned off and on again

### Changed
- Releases are built by a GitHub workflow, with build provenance attestations for main.js and manifest.json

---

## [1.1.1] - 2026-12-11

### Changed
- Setting names use sentence case: "Triple-click for source mode" and "Escape to reading mode"
- The settings tab no longer has a heading at the top
- Finds the active note with Obsidian's current API instead of the deprecated `workspace.activeLeaf`

---

## [1.1.0] - 2026-05-07

### Added
- Triple-click to Source mode: triple-clicking in Reading mode now enters Source mode directly (disabled by default, toggle in settings)

---

## [1.0.0] - 2026-05-02

### Added
- Improved cursor placement using text anchoring and data-line mapping
- Scroll recovery after entering edit mode for smoother transitions

### Changed
- Simplified settings by removing low-impact options
- Improved consistency and predictability of double-click behavior

### Notes
- Cursor placement is best-effort due to differences between Reading and Edit modes

---

## [0.2.2] - 2026-05-02

### Fixed
- Resolved issue where checkbox behavior was incorrectly overridden by broader interactive element handling
- Improved consistency of double-click behavior across different UI elements

### Changed
- Removed "Ignore links" and "Ignore checkboxes" settings
- Links and checkboxes are now always protected to preserve native Obsidian behavior

### Improved
- Simplified settings panel by removing low-impact configuration options
- Clarified interaction model to better align with user expectations
- Improved internal handling of interactive elements to avoid unintended overrides

---

## [0.2.1] - 2026-05-02

### Added
- Improved README with inline images and demo GIF
- Added LICENSE file
- Added CHANGELOG

### Improved
- Added inline documentation/comments throughout codebase
- Refined manual installation instructions

---

## [0.2.0] - 2026-05-01

### Added
- Settings panel with configurable behavior:
  - Double-click to edit toggle
  - Escape to return to reading mode
  - Edit mode selection (Live Preview / Source)
  - Ignore links
  - Ignore checkboxes
  - Ignore code blocks
  - Ignore interactive elements
- Command palette commands:
  - Enter edit mode
  - Enter reading mode
  - Toggle mode
- Cursor placement at click location when entering edit mode

### Improved
- More reliable event handling using `registerDomEvent`
- Prevents double-click behavior while already in edit mode
- Safer handling of UI elements (links, buttons, etc.)

---

## [0.1.0] - Initial release

### Added
- Double-click to enter edit mode
- Escape key to return to reading mode
- Basic mode switching between preview and source