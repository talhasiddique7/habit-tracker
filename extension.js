import St from "gi://St";
import Clutter from "gi://Clutter";
import GObject from "gi://GObject";
import GLib from "gi://GLib";
import { Extension } from "resource:///org/gnome/shell/extensions/extension.js";
import * as Main from "resource:///org/gnome/shell/ui/main.js";
import * as PanelMenu from "resource:///org/gnome/shell/ui/panelMenu.js";
import * as PopupMenu from "resource:///org/gnome/shell/ui/popupMenu.js";
import * as ModalDialog from "resource:///org/gnome/shell/ui/modalDialog.js";

import HabitStore from "./lib/HabitStore.js";
import {
  newHabit,
  toggleToday,
  currentStreak,
  bestStreak,
  completedTodayCount,
  isDoneToday,
} from "./lib/HabitService.js";
import { monthMatrix } from "./lib/DateUtils.js";

const COLORS = ["blue", "green", "orange", "pink", "purple", "red"];
const EMOJIS = ["💧", "📚", "🏃", "🧘", "❤️", "🔥", "🎯", "☕", "🧠", "✍️"];

class ReminderScheduler {
  constructor(settings, store) {
    this._settings = settings;
    this._store = store;
    this._sourceId = 0;
    this._lastReminderMarker = "";
    this._signals = [];
  }

  start() {
    this._signals.push(
      this._settings.connect("changed::reminder-enabled", () => this._reschedule()),
    );
    this._signals.push(
      this._settings.connect("changed::reminder-mode", () => this._reschedule()),
    );
    this._signals.push(
      this._settings.connect("changed::reminder-time", () => this._reschedule()),
    );
    this._reschedule();
  }

  stop() {
    if (this._sourceId) {
      GLib.source_remove(this._sourceId);
      this._sourceId = 0;
    }
    for (const signalId of this._signals) this._settings.disconnect(signalId);
    this._signals = [];
  }

  _reschedule() {
    if (this._sourceId) {
      GLib.source_remove(this._sourceId);
      this._sourceId = 0;
    }
    if (!this._settings.get_boolean("reminder-enabled")) return;

    this._checkAndNotify();
    this._sourceId = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, 60, () => {
      this._checkAndNotify();
      return GLib.SOURCE_CONTINUE;
    });
  }

  _checkAndNotify() {
    if (!this._settings.get_boolean("reminder-enabled")) return;

    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    const mode = this._settings.get_string("reminder-mode");

    if (mode === "every-6-hours") {
      if (now.getMinutes() !== 0 || now.getHours() % 6 !== 0) return;
      this._notifyIfNeeded(`${today}|${mode}|${now.getHours()}`);
      return;
    }

    const reminderTime = this._settings.get_string("reminder-time");
    const parsed = this._parseReminderTime(reminderTime);
    if (!parsed) return;
    if (now.getHours() !== parsed.hours || now.getMinutes() !== parsed.minutes) return;
    this._notifyIfNeeded(`${today}|before-end-of-day|${parsed.hours}:${parsed.minutes}`);
  }

  _notifyIfNeeded(marker) {
    if (this._lastReminderMarker === marker) return;
    this._lastReminderMarker = marker;

    const habits = this._store.load();
    const remaining = habits.filter((habit) => !isDoneToday(habit)).length;
    if (remaining <= 0) return;

    const title = "Habit Reminder";
    const body =
      remaining === 1
        ? "You still have 1 habit to complete today."
        : `You still have ${remaining} habits to complete today.`;
    Main.notify(title, body);
  }

  _parseReminderTime(value) {
    const match = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(value);
    if (!match) return null;
    let hours = Number(match[1]);
    const minutes = Number(match[2]);
    const meridiem = match[3].toUpperCase();

    if (hours < 1 || hours > 12 || minutes < 0 || minutes > 59) return null;
    if (hours === 12) hours = 0;
    if (meridiem === "PM") hours += 12;
    return { hours, minutes };
  }
}

const HabitDialog = GObject.registerClass(
  class HabitDialog extends ModalDialog.ModalDialog {
    constructor({ habit = null, onSave }) {
      super({ styleClass: "habit-modal" });
      this._habit = habit;
      this._onSave = onSave;
      this._icon = habit?.icon ?? "❤️";
      this._color = habit?.color ?? "pink";

      const box = new St.BoxLayout({
        vertical: true,
        style_class: "habit-dialog",
      });
      this.contentLayout.add_child(box);
      box.add_child(
        new St.Label({
          text: habit ? "Edit Habit" : "Add Habit",
          style_class: "habit-dialog-title",
        }),
      );

      this._preview = new St.Label({
        text: this._icon,
        style_class: `habit-big-icon habit-color-${this._color}`,
      });
      box.add_child(this._preview);

      this._entry = new St.Entry({
        text: habit?.name ?? "",
        hint_text: "New Habit",
        can_focus: true,
        style_class: "habit-entry",
      });
      box.add_child(this._entry);

      const emojiRow = new St.BoxLayout({ style_class: "habit-chip-row" });
      for (const emoji of EMOJIS) {
        const b = new St.Button({ label: emoji, style_class: "habit-chip" });
        b.connect("clicked", () => {
          this._icon = emoji;
          this._refreshPreview();
        });
        emojiRow.add_child(b);
      }
      box.add_child(emojiRow);

      const colorRow = new St.BoxLayout({ style_class: "habit-chip-row" });
      for (const color of COLORS) {
        const b = new St.Button({
          style_class: `habit-color-dot habit-color-${color}`,
        });
        b.connect("clicked", () => {
          this._color = color;
          this._refreshPreview();
        });
        colorRow.add_child(b);
      }
      box.add_child(colorRow);

      this.addButton({
        label: "Cancel",
        action: () => this.close(),
        key: Clutter.KEY_Escape,
      });
      this.addButton({
        label: habit ? "Save" : "Add Habit",
        style_class: "habit-primary-button",
        action: () => this._save(),
        key: Clutter.KEY_Return,
      });
    }

    _refreshPreview() {
      this._preview.text = this._icon;
      this._preview.style_class = `habit-big-icon habit-color-${this._color}`;
    }

    _save() {
      const name = this._entry.get_text().trim();
      if (!name) return;
      const habit = this._habit ?? newHabit(name, this._icon, this._color);
      habit.name = name;
      habit.icon = this._icon;
      habit.color = this._color;
      this._onSave(habit);
      this.close();
    }
  },
);

const HistoryDialog = GObject.registerClass(
  class HistoryDialog extends ModalDialog.ModalDialog {
    constructor(habit) {
      super({ styleClass: "habit-modal" });
      const now = new Date();
      const title = new St.BoxLayout({ style_class: "habit-history-title" });
      title.add_child(
        new St.Label({
          text: habit.icon,
          style_class: `habit-history-icon habit-color-${habit.color}`,
        }),
      );
      title.add_child(
        new St.Label({
          text: `${habit.name}  ·  ${currentStreak(habit)} day streak`,
          style_class: "habit-history-name",
        }),
      );
      this.contentLayout.add_child(title);
      this.contentLayout.add_child(
        new St.Label({
          text: now.toLocaleString(undefined, {
            month: "long",
            year: "numeric",
          }),
          style_class: "habit-month",
        }),
      );

      const grid = new St.BoxLayout({
        vertical: true,
        style_class: "habit-calendar",
      });
      const week = new St.BoxLayout({ style_class: "habit-calendar-row" });
      ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].forEach((d) =>
        week.add_child(new St.Label({ text: d, style_class: "habit-weekday" })),
      );
      grid.add_child(week);
      const days = monthMatrix(now.getFullYear(), now.getMonth());
      for (let r = 0; r < 6; r++) {
        const row = new St.BoxLayout({ style_class: "habit-calendar-row" });
        for (let c = 0; c < 7; c++) {
          const item = days[r * 7 + c];
          const done = habit.completedDates.includes(item.key);
          row.add_child(
            new St.Label({
              text: String(item.day),
              style_class: `habit-day ${item.currentMonth ? "" : "habit-muted"} ${done ? `habit-day-done habit-color-${habit.color}` : ""}`,
            }),
          );
        }
        grid.add_child(row);
      }
      this.contentLayout.add_child(grid);
      this.addButton({
        label: "Close",
        action: () => this.close(),
        key: Clutter.KEY_Escape,
      });
    }
  },
);

const HabitIndicator = GObject.registerClass(
  class HabitIndicator extends PanelMenu.Button {
    constructor(extension) {
      super(0.0, "Habit Streak Tracker");
      this._extension = extension;
      this._settings = extension.getSettings();
      this._store = new HabitStore(extension.uuid);
      this._habits = this._store.load();

      this._box = new St.BoxLayout({ style_class: "habit-panel" });
      this._box.add_child(new St.Label({ text: "🔥" }));
      this._count = new St.Label({ text: "0" });
      this._box.add_child(this._count);
      this.add_child(this._box);
      this._buildMenu();
    }

    _saveAndRefresh() {
      this._store.save(this._habits);
      this._buildMenu();
    }

    _buildMenu() {
      this.menu.removeAll();
      const head = new PopupMenu.PopupBaseMenuItem({
        reactive: false,
        style_class: "habit-header",
      });
      head.add_child(
        new St.Label({ text: "Habit Streaks", style_class: "habit-title" }),
      );
      const spacer = new St.Widget({ x_expand: true });
      head.add_child(spacer);
      const add = new St.Button({
        label: "+",
        style_class: "habit-icon-button",
      });
      add.connect("clicked", () => this._openEdit(null));
      head.add_child(add);
      this.menu.addMenuItem(head);

      const visible = this._settings.get_boolean("show-completed")
        ? this._habits
        : this._habits.filter((h) => !isDoneToday(h));
      if (!visible.length) {
        const empty = new PopupMenu.PopupBaseMenuItem({
          reactive: false,
          style_class: "habit-empty",
        });
        empty.add_child(
          new St.Label({ text: "No habits yet. Press + to create one." }),
        );
        this.menu.addMenuItem(empty);
      }
      visible.forEach((h) => this._addHabitRow(h));

      this.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
      const stats = new PopupMenu.PopupBaseMenuItem({
        reactive: false,
        style_class: "habit-stats",
      });
      stats.add_child(
        new St.Label({ text: `✓ ${completedTodayCount(this._habits)} today` }),
      );
      stats.add_child(
        new St.Label({
          text: `• ${this._habits.length} habits`,
          x_expand: true,
        }),
      );
      this.menu.addMenuItem(stats);
      this._count.text = String(
        this._habits.reduce((m, h) => Math.max(m, currentStreak(h)), 0),
      );
    }

    _addHabitRow(habit) {
      const item = new PopupMenu.PopupBaseMenuItem({
        reactive: true,
        style_class: "habit-row",
      });
      item.add_child(
        new St.Label({
          text: habit.icon,
          style_class: `habit-list-icon habit-color-${habit.color}`,
        }),
      );
      const textBox = new St.BoxLayout({ vertical: true, x_expand: true });
      textBox.add_child(
        new St.Label({ text: habit.name, style_class: "habit-name" }),
      );
      textBox.add_child(
        new St.Label({
          text: `${currentStreak(habit)} day streak · best ${bestStreak(habit)}`,
          style_class: `habit-streak habit-text-${habit.color}`,
        }),
      );
      item.add_child(textBox);
      const done = new St.Button({
        label: isDoneToday(habit) ? "✓" : "○",
        style_class: `habit-done ${isDoneToday(habit) ? `habit-color-${habit.color}` : ""}`,
      });
      done.connect("clicked", () => {
        toggleToday(habit);
        this._saveAndRefresh();
      });
      item.add_child(done);
      const more = new St.Button({ label: "⋮", style_class: "habit-more" });
      item.add_child(more);
      more.connect("clicked", () => this._openContext(habit));
      item.connect("activate", () => new HistoryDialog(habit).open());
      this.menu.addMenuItem(item);
    }

    _openContext(habit) {
      const dialog = new ModalDialog.ModalDialog({ styleClass: "habit-modal" });
      const box = new St.BoxLayout({
        vertical: true,
        style_class: "habit-context",
      });
      dialog.contentLayout.add_child(box);
      [
        ["✎  Edit", () => this._openEdit(habit)],
        ["🗑  Delete", () => this._delete(habit)],
        ["↺  View History", () => new HistoryDialog(habit).open()],
      ].forEach(([label, fn]) => {
        const b = new St.Button({
          label,
          style_class: label.includes("Delete")
            ? "habit-danger-row"
            : "habit-context-row",
        });
        b.connect("clicked", () => {
          dialog.close();
          fn();
        });
        box.add_child(b);
      });
      dialog.addButton({
        label: "Close",
        action: () => dialog.close(),
        key: Clutter.KEY_Escape,
      });
      dialog.open();
    }

    _openEdit(habit) {
      new HabitDialog({
        habit,
        onSave: (saved) => {
          const i = this._habits.findIndex((h) => h.id === saved.id);
          if (i >= 0) this._habits[i] = saved;
          else this._habits.push(saved);
          this._saveAndRefresh();
        },
      }).open();
    }

    _delete(habit) {
      this._habits = this._habits.filter((h) => h.id !== habit.id);
      this._saveAndRefresh();
    }
  },
);

export default class HabitStreakTrackerExtension extends Extension {
  enable() {
    try {
      const stylesheetFile = this.dir.get_child("stylesheet.css");
      if (stylesheetFile.query_exists(null)) this._loadStylesheet(stylesheetFile);
    } catch (e) {
      console.error(
        `[Habit Streak Tracker] Failed to load stylesheet: ${e.message}`,
      );
    }

    this._indicator = new HabitIndicator(this);
    Main.panel.addToStatusArea(this.uuid, this._indicator);

    this._reminderScheduler = new ReminderScheduler(
      this.getSettings(),
      new HabitStore(this.uuid),
    );
    this._reminderScheduler.start();
  }

  disable() {
    this._indicator?.destroy();
    this._indicator = null;

    this._reminderScheduler?.stop();
    this._reminderScheduler = null;

    try {
      this._unloadStylesheet();
    } catch (e) {
      console.error(
        `[Habit Streak Tracker] Failed to remove stylesheet: ${e.message}`,
      );
    }

    this._stylesheet = null;
  }

  _loadStylesheet(stylesheetFile) {
    const styleManager = St.StyleManager?.get_default?.();
    if (styleManager?.add_stylesheet_from_file) {
      styleManager.add_stylesheet_from_file(stylesheetFile);
      this._stylesheet = { backend: "style-manager", file: stylesheetFile };
      return;
    }

    const theme = St.ThemeContext?.get_for_stage?.(global.stage)?.get_theme?.();
    if (theme?.load_stylesheet) {
      theme.load_stylesheet(stylesheetFile);
      this._stylesheet = { backend: "theme-context", file: stylesheetFile };
      return;
    }

    const themeManager = Main.themeManager;
    if (themeManager?.addThemeStylesheet) {
      const path = stylesheetFile.get_path();
      themeManager.addThemeStylesheet(path);
      this._stylesheet = { backend: "theme-manager", path };
      return;
    }

    console.warn("[Habit Streak Tracker] No supported stylesheet API found");
  }

  _unloadStylesheet() {
    if (!this._stylesheet) return;

    const { backend } = this._stylesheet;

    if (backend === "style-manager") {
      const styleManager = St.StyleManager?.get_default?.();
      if (styleManager?.remove_stylesheet_from_file)
        styleManager.remove_stylesheet_from_file(this._stylesheet.file);
      return;
    }

    if (backend === "theme-context") {
      const theme = St.ThemeContext?.get_for_stage?.(global.stage)?.get_theme?.();
      if (theme?.unload_stylesheet) theme.unload_stylesheet(this._stylesheet.file);
      return;
    }

    if (backend === "theme-manager") {
      const themeManager = Main.themeManager;
      if (themeManager?.removeThemeStylesheet)
        themeManager.removeThemeStylesheet(this._stylesheet.path);
    }
  }
}
