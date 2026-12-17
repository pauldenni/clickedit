# ClickEdit

Makes switching into edit mode feel natural. Double-click a note in Reading mode to start editing, and press Escape to go back to Reading mode.

![ClickEdit in Reading mode](assets/clickedit.gif)

- **Double-click to edit:** the cursor lands as close as it can to where you clicked.
- **Escape to read:** press Escape while editing to return to Reading mode.
- **Triple-click for source mode:** optional, off by default.
- **Leaves clicks alone where they matter:** double-clicking a link or checkbox does what it always did, and you can also have ClickEdit ignore code blocks, buttons and other controls.

ClickEdit only acts on double-clicks in Reading mode, so double-clicking in the editor works as usual.

## Install

In Obsidian, open **Settings → Community plugins → Browse**, search for **ClickEdit**, then install and enable it. ClickEdit needs Obsidian 1.5.0 or later.

To install it by hand, download `main.js` and `manifest.json` from the [latest release](https://github.com/pauldenni/clickedit/releases/latest), put them in your vault's `.obsidian/plugins/clickedit/` folder, and enable ClickEdit under **Settings → Community plugins**.

## Settings

![ClickEdit settings](assets/clickedit-settings.png)

- **Double-click to edit**, **triple-click for source mode** and **Escape to reading mode:** turn each one on or off.
- **Edit mode:** open notes in Live Preview or source mode.
- **Ignore code blocks** and **ignore interactive elements:** don't start editing when you double-click these.

ClickEdit also adds three commands: **Enter edit mode**, **Enter reading mode** and **Toggle reading/editing mode**.

## On mobile

Double-tap a note to start editing. To go back to Reading mode, use Obsidian's reading/edit button, since phone keyboards don't usually have an Escape key. Triple-click for source mode is meant for desktop and may not work on touch screens.

## Known limitations

Placing the cursor is a best guess. Some rendered elements, such as embeds and tables, don't map exactly back to a spot in the text.

## License

MIT. See [LICENSE](LICENSE).
