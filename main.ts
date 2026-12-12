import {
  App,
  MarkdownPostProcessorContext,
  MarkdownView,
  Plugin,
  PluginSettingTab,
  Setting,
  WorkspaceLeaf,
} from "obsidian";
import type { SettingDefinitionItem } from "obsidian";

/**
 * ClickEdit Plugin
 *
 * Quickly enter edit mode by double-clicking in Reading mode,
 * switch to Source mode with a triple-click,
 * and return to Reading mode by pressing Escape.
 */
interface ClickEditSettings {
  doubleClickToEdit: boolean;
  tripleClickToSource: boolean;
  escapeToReading: boolean;
  editMode: "live-preview" | "source";
  ignoreCodeBlocks: boolean;
  ignoreInteractiveElements: boolean;
}

/** Where a double-click landed, captured in Reading mode before switching. */
interface TextAnchor {
  /** First line of the note the click maps to, or null if unknown. */
  line: number | null;
  /** Last line of the clicked block, to search for the selected word. */
  lastLine: number | null;
  blockText: string;
  selectedText: string;
}

const DEFAULT_SETTINGS: ClickEditSettings = {
  doubleClickToEdit: true,
  tripleClickToSource: false,
  escapeToReading: true,
  editMode: "live-preview",
  ignoreCodeBlocks: true,
  ignoreInteractiveElements: true,
};

export default class ClickEditPlugin extends Plugin {
  settings: ClickEditSettings = DEFAULT_SETTINGS;

  /**
   * Note containers that already have ClickEdit's listeners. Kept in memory
   * rather than as a mark on the element, so nothing outlives the plugin: if
   * ClickEdit is turned off and on again, open notes get listeners again.
   */
  private attachedContainers = new WeakSet<HTMLElement>();

  /**
   * The render context of each block in Reading mode, so a click can be traced
   * back to its line in the note. `data-line` on a list item counts from the
   * start of its list, so it needs the line the block starts on.
   */
  private sectionContexts = new WeakMap<HTMLElement, MarkdownPostProcessorContext>();

  async onload() {
    await this.loadSettings();

    this.addSettingTab(new ClickEditSettingTab(this.app, this));

    this.registerMarkdownPostProcessor((el, ctx) => {
      this.sectionContexts.set(el, ctx);
    });

    // Notes already open in Reading mode were rendered before ClickEdit
    // loaded: render them again so their blocks are known.
    this.app.workspace.onLayoutReady(() => {
      this.app.workspace.iterateAllLeaves((leaf) => {
        const view = leaf.view;
        if (view instanceof MarkdownView && view.getMode() === "preview") {
          view.previewMode.rerender(true);
        }
      });
    });

    this.addCommand({
      id: "enter-edit-mode",
      name: "Enter edit mode",
      callback: () => this.enterEditModeForActiveLeaf(),
    });

    this.addCommand({
      id: "enter-reading-mode",
      name: "Enter reading mode",
      callback: () => this.enterReadingModeForActiveLeaf(),
    });

    this.addCommand({
      id: "toggle-reading-edit-mode",
      name: "Toggle reading/editing mode",
      callback: () => this.toggleModeForActiveLeaf(),
    });

    this.registerEvent(
      this.app.workspace.on("layout-change", () => this.attachToMarkdownLeaves())
    );

    this.registerEvent(
      this.app.workspace.on("active-leaf-change", () => this.attachToMarkdownLeaves())
    );

    this.attachToMarkdownLeaves();
  }

  /**
   * Attaches ClickEdit event handlers to Markdown leaves.
   * Skips containers that already have them, so listeners aren't added twice.
   */
  private attachToMarkdownLeaves() {
    this.app.workspace.iterateAllLeaves((leaf) => {
      const view = leaf.view;
      if (!(view instanceof MarkdownView)) return;

      const container = view.containerEl;

      if (this.attachedContainers.has(container)) return;
      this.attachedContainers.add(container);

      let sequenceStartedInReadMode = false;

      this.registerDomEvent(container, "click", (event: MouseEvent) => {
        if (event.detail === 1) {
          sequenceStartedInReadMode = this.isReadingMode(leaf);
        }

        if (!sequenceStartedInReadMode) return;
        if (this.shouldIgnoreDoubleClick(event)) return;

        if (event.detail === 3 && this.settings.tripleClickToSource) {
          void this.enterEditModeAtClick(leaf, event, true);
          return;
        }

        if (event.detail === 2 && this.settings.doubleClickToEdit) {
          void this.enterEditModeAtClick(leaf, event);
        }
      });

      this.registerDomEvent(container, "keydown", (event: KeyboardEvent) => {
        if (!this.settings.escapeToReading) return;
        if (event.key !== "Escape") return;
        if (!this.isEditMode(leaf)) return;

        void this.enterReadingMode(leaf);
      });
    });
  }

  private getActiveMarkdownLeaf(): WorkspaceLeaf | null {
    return this.app.workspace.getActiveViewOfType(MarkdownView)?.leaf ?? null;
  }

  private enterEditModeForActiveLeaf() {
    const leaf = this.getActiveMarkdownLeaf();
    if (!leaf) return;

    void this.enterEditMode(leaf);
  }

  private enterReadingModeForActiveLeaf() {
    const leaf = this.getActiveMarkdownLeaf();
    if (!leaf) return;

    void this.enterReadingMode(leaf);
  }

  private toggleModeForActiveLeaf() {
    const leaf = this.getActiveMarkdownLeaf();
    if (!leaf) return;

    if (this.isReadingMode(leaf)) {
      void this.enterEditMode(leaf);
    } else {
      void this.enterReadingMode(leaf);
    }
  }

  private isReadingMode(leaf: WorkspaceLeaf): boolean {
    const viewState = leaf.getViewState();
    return viewState.state?.mode === "preview";
  }

  private isEditMode(leaf: WorkspaceLeaf): boolean {
    const viewState = leaf.getViewState();
    return viewState.state?.mode === "source";
  }

  /**
   * Determines whether ClickEdit should ignore a double-click.
   *
   * Links and checkboxes are always protected because they already have
   * expected Obsidian behavior. Code blocks and other interactive elements
   * remain configurable.
   */
  private shouldIgnoreDoubleClick(event: MouseEvent): boolean {
    const target = event.target as HTMLElement | null;
    if (!target) return false;

    // Always preserve normal link behavior.
    if (
      target.closest("a") ||
      target.closest(".internal-link") ||
      target.closest(".external-link") ||
      target.closest(".cm-hmd-internal-link") ||
      target.closest(".cm-link")
    ) {
      return true;
    }

    // Always preserve checkbox behavior.
    if (target.closest("input[type='checkbox']")) {
      return true;
    }

    if (this.settings.ignoreCodeBlocks) {
      if (
        target.closest("pre") ||
        target.closest("code") ||
        target.closest(".markdown-rendered pre") ||
        target.closest(".markdown-rendered code")
      ) {
        return true;
      }
    }

    if (this.settings.ignoreInteractiveElements) {
      const input = target.closest("input");

      if (input && input.getAttribute("type") !== "checkbox") {
        return true;
      }

      if (
        target.closest("button") ||
        target.closest("select") ||
        target.closest("textarea") ||
        target.closest(".collapse-indicator") ||
        target.closest(".callout-fold") ||
        target.closest(".tree-item-icon")
      ) {
        return true;
      }
    }

    return false;
  }

  /**
   * Enters edit mode without cursor positioning.
   * Used by command palette actions.
   */
  private async enterEditMode(leaf: WorkspaceLeaf, forceSource = false) {
    const viewState = leaf.getViewState();
    if (!viewState.state) viewState.state = {};

    viewState.state.mode = "source";
    viewState.state.source = forceSource || this.settings.editMode === "source";

    await leaf.setViewState(viewState);

    window.requestAnimationFrame(() => {
      const view = leaf.view;
      if (!(view instanceof MarkdownView)) return;
      view.editor.focus();
    });
  }

  /**
   * Enters edit mode and attempts to place the cursor near the clicked content.
   *
   * Instead of reusing mouse coordinates after the view changes, ClickEdit first
   * captures a text anchor from Reading mode, then searches for that text in the
   * editor after switching modes. This is more reliable because rendered
   * Markdown and editor coordinates do not always map cleanly to each other.
   */
  private async enterEditModeAtClick(leaf: WorkspaceLeaf, event: MouseEvent, forceSource = false) {
    const anchor = this.getTextAnchorFromClick(event);

    const viewState = leaf.getViewState();
    if (!viewState.state) viewState.state = {};

    viewState.state.mode = "source";
    viewState.state.source = forceSource || this.settings.editMode === "source";

    await leaf.setViewState(viewState);

    window.requestAnimationFrame(() => {
      const view = leaf.view;
      if (!(view instanceof MarkdownView)) return;

      const editor = view.editor;
      editor.focus();

      const position = this.findAnchorPosition(editor, anchor);

      if (position) {
        editor.setCursor(position);

        try {
          editor.scrollIntoView(
            {
              from: position,
              to: position,
            },
            true
          );
        } catch {
          // Some editor implementations may not support scrollIntoView.
          // Cursor placement still works even if scroll recovery is unavailable.
        }
      }
    });
  }

  /**
   * Captures the best available anchor before switching from Reading mode to edit mode.
   *
   * The clicked block's line in the note, when known, is more reliable than
   * matching text after the rendered DOM is replaced by the editor. Text anchors
   * remain as fallback.
   */
  private getTextAnchorFromClick(event: MouseEvent): TextAnchor {
    const target = event.target as HTMLElement | null;
    const selectedText = window.getSelection()?.toString().trim() ?? "";

    const block = target?.closest(
      "[data-line], p, li, h1, h2, h3, h4, h5, h6, blockquote, td, th"
    ) as HTMLElement | null;

    const blockText = block?.textContent?.trim() ?? target?.textContent?.trim() ?? "";

    return {
      ...this.getClickedLines(target),
      blockText: this.normalizeText(blockText),
      selectedText: this.normalizeText(selectedText),
    };
  }

  /**
   * Works out which lines of the note the clicked block covers, from the block's
   * render context. Inside a list, `data-line` is the item's offset from the
   * start of the list. Returns nulls when the block's context isn't known, so
   * the caller falls back to matching text.
   */
  private getClickedLines(target: HTMLElement | null): {
    line: number | null;
    lastLine: number | null;
  } {
    const unknown = { line: null, lastLine: null };

    let sectionEl: HTMLElement | null = target;
    while (sectionEl && !this.sectionContexts.has(sectionEl)) {
      sectionEl = sectionEl.parentElement;
    }
    if (!sectionEl) return unknown;

    const info = this.sectionContexts.get(sectionEl)?.getSectionInfo(sectionEl);
    if (!info) return unknown;

    const lineEl = target?.closest("[data-line]");
    const offset = lineEl && sectionEl.contains(lineEl) ? Number(lineEl.getAttribute("data-line")) : 0;
    const line = info.lineStart + (Number.isFinite(offset) ? offset : 0);

    return { line: Math.min(line, info.lineEnd), lastLine: info.lineEnd };
  }

  /**
   * Finds the editor position that best matches the captured anchor.
   *
   * Preferred path: use the clicked block's lines in the note and place the
   * cursor on the selected word within them, or at the start of the line.
   * Fallback path: search for the selected text or surrounding block text.
   */
  private findAnchorPosition(
    editor: MarkdownView["editor"],
    anchor: TextAnchor
  ): { line: number; ch: number } | null {
    const selectedText = anchor.selectedText.toLowerCase();

    if (anchor.line !== null) {
      const lastIndex = editor.lineCount() - 1;
      const line = Math.min(Math.max(anchor.line, 0), lastIndex);
      const lastLine = Math.min(Math.max(anchor.lastLine ?? line, line), lastIndex);

      // The selected word may sit on a later line of the same block, as in a
      // paragraph that spans several lines.
      if (selectedText.length > 0) {
        for (let current = line; current <= lastLine; current++) {
          const ch = editor.getLine(current).toLowerCase().indexOf(selectedText);
          if (ch >= 0) return { line: current, ch };
        }
      }

      return { line, ch: 0 };
    }

    if (!anchor.blockText && !anchor.selectedText) return null;

    const blockText = anchor.blockText.toLowerCase();
    const blockSnippet = blockText.slice(0, 80);

    for (let line = 0; line < editor.lineCount(); line++) {
      const rawLine = editor.getLine(line);
      const normalizedLine = this.normalizeText(rawLine).toLowerCase();

      if (!normalizedLine) continue;

      const selectedMatch =
        selectedText.length > 0 && normalizedLine.includes(selectedText);

      const blockMatch =
        blockText.length > 0 &&
        (blockText.includes(normalizedLine) ||
          normalizedLine.includes(blockSnippet));

      if (selectedMatch) {
        const ch = rawLine.toLowerCase().indexOf(selectedText);
        return { line, ch: Math.max(ch, 0) };
      }

      if (blockMatch) {
        return { line, ch: 0 };
      }
    }

    return null;
  }

  private normalizeText(text: string): string {
    return text.replace(/\s+/g, " ").trim();
  }

  private async enterReadingMode(leaf: WorkspaceLeaf) {
    const viewState = leaf.getViewState();
    if (!viewState.state) viewState.state = {};

    viewState.state.mode = "preview";

    await leaf.setViewState(viewState);
  }

  async loadSettings() {
    const saved = (await this.loadData()) as Partial<ClickEditSettings> | null;
    this.settings = Object.assign({}, DEFAULT_SETTINGS, saved);
  }

  async saveSettings() {
    await this.saveData(this.settings);
  }
}

type SettingKey = keyof ClickEditSettings;

interface SettingSpec {
  key: SettingKey;
  name: string;
  desc: string;
  /** A dropdown's choices, value to label. Settings without one are toggles. */
  options?: Record<string, string>;
}

const SETTING_SPECS: SettingSpec[] = [
  {
    key: "doubleClickToEdit",
    name: "Double-click to edit",
    desc: "Double-click a note in reading mode to enter edit mode.",
  },
  {
    key: "tripleClickToSource",
    name: "Triple-click for source mode",
    desc: "Triple-click a note in reading mode to go straight to source mode.",
  },
  {
    key: "escapeToReading",
    name: "Escape to reading mode",
    desc: "Press Escape while editing to return to reading mode.",
  },
  {
    key: "editMode",
    name: "Edit mode",
    desc: "Choose whether ClickEdit opens notes in Live Preview or source mode.",
    options: { "live-preview": "Live Preview", source: "Source mode" },
  },
  {
    key: "ignoreCodeBlocks",
    name: "Ignore code blocks",
    desc: "Do not enter edit mode when double-clicking inline code or code blocks.",
  },
  {
    key: "ignoreInteractiveElements",
    name: "Ignore interactive elements",
    desc: "Do not enter edit mode when double-clicking buttons, inputs, fold controls, or similar UI elements.",
  },
];

function isSettingKey(key: string): key is SettingKey {
  return SETTING_SPECS.some((spec) => spec.key === key);
}

/**
 * Obsidian 1.13 and later build the tab from getSettingDefinitions(), which
 * also puts these settings in the settings search. Older versions call
 * display() instead. Both read SETTING_SPECS and save through setControlValue().
 */
class ClickEditSettingTab extends PluginSettingTab {
  plugin: ClickEditPlugin;

  constructor(app: App, plugin: ClickEditPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  getSettingDefinitions(): SettingDefinitionItem[] {
    return SETTING_SPECS.map((spec) => ({
      name: spec.name,
      desc: spec.desc,
      control: spec.options
        ? { type: "dropdown", key: spec.key, options: spec.options }
        : { type: "toggle", key: spec.key },
    }));
  }

  getControlValue(key: string): unknown {
    return isSettingKey(key) ? this.plugin.settings[key] : undefined;
  }

  async setControlValue(key: string, value: unknown): Promise<void> {
    if (!isSettingKey(key)) return;
    const spec = SETTING_SPECS.find((s) => s.key === key);
    if (spec?.options) {
      if (typeof value !== "string" || !(value in spec.options)) return;
    } else if (typeof value !== "boolean") {
      return;
    }
    (this.plugin.settings as unknown as Record<SettingKey, unknown>)[key] = value;
    await this.plugin.saveSettings();
  }

  /** For Obsidian before 1.13. */
  display(): void {
    const { containerEl } = this;
    containerEl.empty();

    for (const spec of SETTING_SPECS) {
      const setting = new Setting(containerEl).setName(spec.name).setDesc(spec.desc);
      const { options } = spec;
      if (options) {
        setting.addDropdown((dropdown) => dropdown
          .addOptions(options)
          .setValue(String(this.plugin.settings[spec.key]))
          .onChange((value) => this.setControlValue(spec.key, value)));
      } else {
        setting.addToggle((toggle) => toggle
          .setValue(Boolean(this.plugin.settings[spec.key]))
          .onChange((value) => this.setControlValue(spec.key, value)));
      }
    }
  }
}
