import St from "gi://St";
import Clutter from "gi://Clutter";
import GObject from "gi://GObject";
import Gio from "gi://Gio";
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
import { monthMatrix, todayKey } from "./lib/DateUtils.js";

const PRESET_COLORS = [
  { name: "blue", value: "#3b82f6" },
  { name: "green", value: "#22c55e" },
  { name: "teal", value: "#14b8a6" },
  { name: "orange", value: "#f97316" },
  { name: "yellow", value: "#eab308" },
  { name: "red", value: "#ef4444" },
  { name: "pink", value: "#ec4899" },
  { name: "purple", value: "#8b5cf6" },
  { name: "indigo", value: "#6366f1" },
  { name: "gray", value: "#6b7280" },
];

const EMOJI_CATEGORIES = {
  Daily: [
    "💧",
    "☕",
    "🛌",
    "💊",
    "🌙",
    "🧴",
    "⏰",
    "🚿",
    "🧹",
    "🪥",
    "🧺",
    "🧼",
  ],
  Health: [
    "🏃",
    "🚶",
    "💪",
    "🧘",
    "🏊",
    "🚴",
    "🤸",
    "🏋️",
    "🥗",
    "🍎",
    "🥕",
    "🫗",
  ],
  Learning: [
    "📚",
    "📖",
    "✍️",
    "🎓",
    "🧠",
    "💡",
    "🧪",
    "🎯",
    "📝",
    "🗣️",
    "🔬",
    "📒",
  ],
  Work: [
    "💼",
    "🧑‍💻",
    "📊",
    "📧",
    "🗂️",
    "✅",
    "📅",
    "📌",
    "🧾",
    "📎",
    "📞",
    "🖨️",
  ],
  Mindfulness: [
    "🙏",
    "🌿",
    "🕯️",
    "🌸",
    "✨",
    "🫶",
    "📿",
    "🌈",
    "😌",
    "🫁",
    "🌞",
    "🧠",
  ],
  Home: [
    "🏠",
    "🛒",
    "🍳",
    "🧽",
    "🧹",
    "🪴",
    "🧺",
    "🗑️",
    "🔧",
    "🛠️",
    "🚪",
    "🛏️",
  ],
  Social: [
    "❤️",
    "🤝",
    "👨‍👩‍👧‍👦",
    "📞",
    "💬",
    "🎁",
    "🎉",
    "🙌",
    "🥳",
    "🫂",
    "👥",
    "📸",
  ],
  Finance: [
    "💰",
    "💳",
    "🏦",
    "📈",
    "📉",
    "🧾",
    "🪙",
    "💸",
    "💵",
    "📊",
    "🧮",
    "📌",
  ],
  Creative: [
    "🎨",
    "🎵",
    "🎸",
    "📷",
    "✂️",
    "🖌️",
    "🎬",
    "🎤",
    "🧵",
    "🪡",
    "📝",
    "🎭",
  ],
  Fun: ["🎮", "⚽", "🏸", "🏆", "🎲", "🎯", "🚀", "🌟", "⭐", "🎪", "🧩", "🏕️"],
};

const ALL_EMOJIS = [...new Set(Object.values(EMOJI_CATEGORIES).flat())];
const EMOJI_CATEGORY_ALIASES = {
  health: "Health",
  fitness: "Health",
  exercise: "Health",
  workout: "Health",
  study: "Learning",
  learning: "Learning",
  school: "Learning",
  work: "Work",
  office: "Work",
  focus: "Work",
  mind: "Mindfulness",
  meditation: "Mindfulness",
  calm: "Mindfulness",
  home: "Home",
  house: "Home",
  social: "Social",
  family: "Social",
  friends: "Social",
  money: "Finance",
  finance: "Finance",
  budget: "Finance",
  creative: "Creative",
  art: "Creative",
  fun: "Fun",
  sport: "Fun",
  daily: "Daily",
};
const QUICK_EMOJIS = [
  "💧",
  "☕",
  "🛌",
  "💊",
  "🏃",
  "💪",
  "🧘",
  "🚶",
  "📚",
  "✍️",
  "🎯",
  "🧠",
  "💼",
  "🧑‍💻",
  "✅",
  "📅",
  "🙏",
  "🌿",
  "🍎",
  "🥗",
  "❤️",
  "🤝",
  "🏠",
  "🛒",
];
const QUICK_EMOJI_ROW_SIZE = 7;
const LEGACY_COLOR_VALUES = {
  cyan: "#14b8a6",
  emerald: "#22c55e",
  amber: "#f97316",
  lime: "#84cc16",
  rose: "#ec4899",
  violet: "#8b5cf6",
  sky: "#3b82f6",
};

function getHabitColorValue(color) {
  if (color?.startsWith("#")) return color;
  const preset = PRESET_COLORS.find((c) => c.name === color);
  if (preset) return preset.value;
  if (color in LEGACY_COLOR_VALUES) return LEGACY_COLOR_VALUES[color];
  return "#ec4899";
}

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
      this._settings.connect("changed::reminder-enabled", () =>
        this._reschedule(),
      ),
    );
    this._signals.push(
      this._settings.connect("changed::reminder-mode", () =>
        this._reschedule(),
      ),
    );
    this._signals.push(
      this._settings.connect("changed::reminder-time", () =>
        this._reschedule(),
      ),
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
    if (now.getHours() !== parsed.hours || now.getMinutes() !== parsed.minutes)
      return;
    this._notifyIfNeeded(
      `${today}|before-end-of-day|${parsed.hours}:${parsed.minutes}`,
    );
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

function readEntryText(entry) {
  if (!entry) return "";
  if (typeof entry.get_text === "function") return entry.get_text();
  if (typeof entry.text === "string") return entry.text;
  const clutterText = entry.get_clutter_text?.();
  if (typeof clutterText?.get_text === "function")
    return clutterText.get_text();
  return "";
}

function connectEntryTextChanged(entry, callback) {
  const clutterText =
    entry?.get_clutter_text?.() ?? entry?.clutter_text ?? null;
  if (typeof clutterText?.connect === "function")
    return clutterText.connect("text-changed", callback);
  if (typeof entry?.connect === "function")
    return entry.connect("notify::text", callback);
  return 0;
}

const EmojiPickerPopup = GObject.registerClass(
  class EmojiPickerPopup extends ModalDialog.ModalDialog {
    constructor(currentEmoji, onSelect) {
      super({ styleClass: "habit-modal" });
      this._onSelect = onSelect;
      this._currentEmoji = currentEmoji;

      const box = new St.BoxLayout({
        vertical: true,
        style_class: "habit-emoji-picker-dialog",
      });
      this.contentLayout.add_child(box);

      box.add_child(
        new St.Label({
          text: "Choose Icon",
          style_class: "habit-dialog-title",
        }),
      );

      this._searchEntry = new St.Entry({
        hint_text: "Search emojis...",
        can_focus: true,
        style_class: "habit-emoji-search",
        x_expand: true,
      });
      connectEntryTextChanged(this._searchEntry, () => this._filterEmojis());
      box.add_child(this._searchEntry);

      const scrollBox = new St.ScrollView({
        style_class: "habit-emoji-scroll",
        x_expand: true,
        y_expand: true,
      });
      this._emojiGrid = new St.BoxLayout({
        vertical: true,
        style_class: "habit-emoji-grid",
      });
      scrollBox.add_child(this._emojiGrid);
      box.add_child(scrollBox);

      this._renderEmojis(ALL_EMOJIS);

      this.addButton({
        label: "Cancel",
        action: () => this.close(),
        key: Clutter.KEY_Escape,
      });
    }

    _renderEmojis(emojis) {
      this._emojiGrid.destroy_all_children();
      let row = new St.BoxLayout({ style_class: "habit-emoji-row" });
      let count = 0;
      for (const emoji of emojis) {
        const btn = new St.Button({
          label: emoji,
          style_class: "habit-emoji-btn",
          x_expand: true,
        });
        if (emoji === this._currentEmoji) {
          btn.style_class += " habit-emoji-btn-selected";
        }
        btn.connect("clicked", () => {
          this._onSelect(emoji);
          this.close();
        });
        row.add_child(btn);
        count++;
        if (count % 8 === 0) {
          this._emojiGrid.add_child(row);
          row = new St.BoxLayout({ style_class: "habit-emoji-row" });
        }
      }
      if (count % 8 !== 0) {
        this._emojiGrid.add_child(row);
      }
    }

    _filterEmojis() {
      const query = readEntryText(this._searchEntry).trim().toLowerCase();
      if (!query) {
        this._renderEmojis(ALL_EMOJIS);
        return;
      }
      const bySymbol = ALL_EMOJIS.filter((emoji) => emoji.includes(query));
      const matchedCategoryNames = new Set();
      for (const [alias, category] of Object.entries(EMOJI_CATEGORY_ALIASES)) {
        if (alias.includes(query) || query.includes(alias)) {
          matchedCategoryNames.add(category);
        }
      }

      const byCategory = [];
      for (const [categoryName, emojis] of Object.entries(EMOJI_CATEGORIES)) {
        if (
          categoryName.toLowerCase().includes(query) ||
          matchedCategoryNames.has(categoryName)
        ) {
          byCategory.push(...emojis);
        }
      }

      const filtered = [...new Set([...bySymbol, ...byCategory])];
      this._renderEmojis(filtered.length > 0 ? filtered : ALL_EMOJIS);
    }
  },
);

const HabitDialog = GObject.registerClass(
  class HabitDialog extends ModalDialog.ModalDialog {
    constructor({ habit = null, onSave }) {
      super({ styleClass: "habit-modal" });
      this._habit = habit;
      this._onSave = onSave;
      this._icon = habit?.icon ?? "❤️";
      this._color = habit?.color ?? "#ec4899";
      this._emojiPickerExpanded = false;
      this._emojiPickerTriggers = [];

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

      const previewBox = new St.BoxLayout({
        vertical: true,
        style_class: "habit-preview-box",
        x_align: Clutter.ActorAlign.CENTER,
        y_align: Clutter.ActorAlign.CENTER,
      });
      this._preview = new St.Label({
        text: this._icon,
        style_class: "habit-big-icon",
      });
      this._updatePreviewColor();
      previewBox.add_child(this._preview);

      const editIconBtn = new St.Button({
        label: "✏️  Change Icon",
        style_class: "habit-edit-icon-btn",
        x_align: Clutter.ActorAlign.CENTER,
        y_align: Clutter.ActorAlign.CENTER,
      });
      this._bindEmojiPickerTrigger(editIconBtn);
      previewBox.add_child(editIconBtn);
      box.add_child(previewBox);

      this._entry = new St.Entry({
        text: habit?.name ?? "",
        hint_text: "New Habit",
        can_focus: true,
        style_class: "habit-entry",
        x_expand: true,
      });
      box.add_child(this._entry);

      const colorRow = new St.BoxLayout({
        style_class: "habit-picker-row",
        x_align: Clutter.ActorAlign.CENTER,
      });
      const colorLabel = new St.Label({
        text: "🎨",
        style_class: "habit-picker-label",
      });
      colorRow.add_child(colorLabel);
      for (const color of PRESET_COLORS) {
        const b = new St.Button({
          style_class: `habit-color-dot habit-color-${color.name}`,
        });
        b._colorValue = color.value;
        if (this._color === color.name || this._color === color.value) {
          b.style_class += " habit-color-dot-selected";
        }
        b.connect("clicked", () => {
          this._color = color.value;
          this._updatePreviewColor();
          this._refreshColorDots(colorRow);
        });
        colorRow.add_child(b);
      }
      this._quickColorRow = colorRow;
      box.add_child(colorRow);

      const emojiSection = new St.BoxLayout({
        vertical: true,
        style_class: "habit-picker-section",
      });
      this._quickEmojiRows = [];
      this._chunkEmojis(QUICK_EMOJIS, QUICK_EMOJI_ROW_SIZE).forEach(
        (emojiSet, rowIndex) => {
          const emojiRow = new St.BoxLayout({
            style_class: "habit-picker-row",
            x_align: Clutter.ActorAlign.CENTER,
          });
          emojiRow.add_child(
            new St.Label({
              text: rowIndex === 0 ? "😀" : " ",
              style_class:
                `habit-picker-label ${rowIndex === 0 ? "" : "habit-picker-label-spacer"}`.trim(),
            }),
          );

          for (const emoji of emojiSet) {
            const b = new St.Button({
              label: emoji,
              style_class: "habit-chip",
            });
            b._emojiValue = emoji;
            if (emoji === this._icon) {
              b.style_class += " habit-chip-selected";
            }
            b.connect("clicked", () => {
              this._icon = emoji;
              this._preview.text = emoji;
              this._refreshEmojiChips();
            });
            emojiRow.add_child(b);
          }

          if (rowIndex === 0) {
            const moreEmojisBtn = new St.Button({
              label: "More Icons",
              style_class: "habit-more-emojis-btn",
              reactive: true,
              can_focus: true,
              track_hover: true,
            });
            this._bindEmojiPickerTrigger(moreEmojisBtn);
            emojiRow.add_child(moreEmojisBtn);
          }

          this._quickEmojiRows.push(emojiRow);
          emojiSection.add_child(emojiRow);
        },
      );
      box.add_child(emojiSection);

      this._emojiSearch = new St.Entry({
        hint_text: "Search all emojis...",
        can_focus: true,
        style_class: "habit-emoji-search",
        x_expand: true,
        visible: false,
      });
      connectEntryTextChanged(this._emojiSearch, () =>
        this._filterInlineEmojis(),
      );
      box.add_child(this._emojiSearch);

      this._emojiScroll = new St.ScrollView({
        style_class: "habit-emoji-scroll habit-emoji-scroll-inline",
        x_expand: true,
        y_expand: true,
        visible: false,
      });
      this._emojiGrid = new St.BoxLayout({
        vertical: true,
        style_class: "habit-emoji-grid",
      });
      this._emojiScroll.add_child(this._emojiGrid);
      box.add_child(this._emojiScroll);
      this._renderInlineEmojis(ALL_EMOJIS);

      const cancelBtn = this.addButton({
        label: "Cancel",
        action: () => this.close(),
        key: Clutter.KEY_Escape,
      });
      this._styleDialogButton(cancelBtn, [
        "habit-secondary-button",
        "habit-action-button",
      ]);
      const primaryBtn = this.addButton({
        label: habit ? "Save" : "Add Habit",
        action: () => this._save(),
        key: Clutter.KEY_Return,
      });
      this._styleDialogButton(primaryBtn, [
        "habit-primary-button",
        "habit-action-button",
      ]);
    }

    _updatePreviewColor() {
      const colorValue = getHabitColorValue(this._color);
      this._preview.style = `background: ${colorValue};`;
    }

    _refreshColorDots(container) {
      const dots = container
        .get_children()
        .filter((c) => c.style_class?.includes("habit-color-dot"));
      dots.forEach((dot) => {
        dot.style_class = dot.style_class.replace(
          " habit-color-dot-selected",
          "",
        );
        if (dot._colorValue === getHabitColorValue(this._color)) {
          dot.style_class += " habit-color-dot-selected";
        }
      });
    }

    _refreshEmojiChips() {
      this._quickEmojiRows.forEach((row) => {
        const chips = row
          .get_children()
          .filter((c) => c.style_class?.includes("habit-chip"));
        chips.forEach((chip) => {
          chip.style_class = chip.style_class.replace(
            " habit-chip-selected",
            "",
          );
          if (chip._emojiValue === this._icon) {
            chip.style_class += " habit-chip-selected";
          }
        });
      });

      const pickerButtons = [];
      for (const row of this._emojiGrid.get_children()) {
        for (const button of row.get_children()) pickerButtons.push(button);
      }
      pickerButtons.forEach((button) => {
        button.style_class = button.style_class.replace(
          " habit-emoji-btn-selected",
          "",
        );
        if (button._emojiValue === this._icon) {
          button.style_class += " habit-emoji-btn-selected";
        }
      });
    }

    _renderInlineEmojis(emojis) {
      this._emojiGrid.destroy_all_children();
      let row = new St.BoxLayout({ style_class: "habit-emoji-row" });
      let count = 0;
      for (const emoji of emojis) {
        const btn = new St.Button({
          label: emoji,
          style_class: "habit-emoji-btn",
        });
        btn._emojiValue = emoji;
        if (emoji === this._icon) {
          btn.style_class += " habit-emoji-btn-selected";
        }
        btn.connect("clicked", () => {
          this._icon = emoji;
          this._preview.text = emoji;
          this._refreshEmojiChips();
        });
        row.add_child(btn);
        count++;
        if (count % 8 === 0) {
          this._emojiGrid.add_child(row);
          row = new St.BoxLayout({ style_class: "habit-emoji-row" });
        }
      }
      if (count % 8 !== 0) this._emojiGrid.add_child(row);
    }

    _filterInlineEmojis() {
      const query = readEntryText(this._emojiSearch).trim().toLowerCase();
      if (!query) {
        this._renderInlineEmojis(ALL_EMOJIS);
        return;
      }

      const bySymbol = ALL_EMOJIS.filter((emoji) => emoji.includes(query));
      const matchedCategoryNames = new Set();
      for (const [alias, category] of Object.entries(EMOJI_CATEGORY_ALIASES)) {
        if (alias.includes(query) || query.includes(alias)) {
          matchedCategoryNames.add(category);
        }
      }

      const byCategory = [];
      for (const [categoryName, emojis] of Object.entries(EMOJI_CATEGORIES)) {
        if (
          categoryName.toLowerCase().includes(query) ||
          matchedCategoryNames.has(categoryName)
        ) {
          byCategory.push(...emojis);
        }
      }

      const filtered = [...new Set([...bySymbol, ...byCategory])];
      this._renderInlineEmojis(filtered.length > 0 ? filtered : ALL_EMOJIS);
    }

    _toggleEmojiPicker() {
      this._emojiPickerExpanded = !this._emojiPickerExpanded;
      this._emojiSearch.visible = this._emojiPickerExpanded;
      this._emojiScroll.visible = this._emojiPickerExpanded;

      if (this._emojiPickerExpanded) this._filterInlineEmojis();

      for (const trigger of this._emojiPickerTriggers) {
        trigger.label = this._emojiPickerExpanded
          ? "Hide Icon Picker"
          : trigger.style_class.includes("habit-more-emojis-btn")
            ? "More Icons"
            : "✏️  Change Icon";
      }
    }

    _bindEmojiPickerTrigger(button) {
      this._emojiPickerTriggers.push(button);
      button.connect("clicked", () => this._toggleEmojiPicker());
    }

    _chunkEmojis(emojis, chunkSize) {
      const chunks = [];
      for (let i = 0; i < emojis.length; i += chunkSize) {
        chunks.push(emojis.slice(i, i + chunkSize));
      }
      return chunks;
    }

    _styleDialogButton(buttonRef, styleClasses) {
      let target = buttonRef?.button ?? buttonRef?.actor ?? buttonRef ?? null;

      if (typeof target?.add_style_class_name !== "function") {
        const layout = this.buttonLayout ?? this._buttonLayout;
        if (layout?.get_children) {
          const children = layout.get_children();
          if (children.length > 0) target = children[children.length - 1];
        }
      }

      if (typeof target?.add_style_class_name !== "function") return;
      for (const styleClass of styleClasses)
        target.add_style_class_name(styleClass);
    }

    _save() {
      const name = readEntryText(this._entry).trim();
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
      this._habit = habit;
      this._viewDate = new Date();

      const box = new St.BoxLayout({
        vertical: true,
        style_class: "habit-history-dialog",
      });
      this.contentLayout.add_child(box);

      const header = new St.BoxLayout({ style_class: "habit-history-header" });
      this._iconLabel = new St.Label({
        text: habit.icon,
        style_class: "habit-history-icon",
      });
      this._updateIconColor();
      header.add_child(this._iconLabel);

      const titleBox = new St.BoxLayout({ vertical: true, x_expand: true });
      this._nameLabel = new St.Label({
        text: habit.name,
        style_class: "habit-history-name",
      });
      titleBox.add_child(this._nameLabel);
      this._streakLabel = new St.Label({
        text: `${currentStreak(habit)} day streak`,
        style_class: "habit-history-streak",
      });
      this._updateStreakColor();
      titleBox.add_child(this._streakLabel);
      header.add_child(titleBox);
      box.add_child(header);

      const navRow = new St.BoxLayout({
        style_class: "habit-calendar-nav",
        x_align: Clutter.ActorAlign.CENTER,
      });
      this._monthLabel = new St.Label({
        text: this._viewDate.toLocaleString(undefined, {
          month: "long",
          year: "numeric",
        }),
        style_class: "habit-month",
        x_expand: true,
        x_align: Clutter.ActorAlign.CENTER,
      });
      navRow.add_child(this._monthLabel);

      const prevBtn = new St.Button({
        label: "‹",
        style_class: "habit-nav-btn",
      });
      prevBtn.connect("clicked", () => {
        this._viewDate.setMonth(this._viewDate.getMonth() - 1);
        this._renderCalendar();
      });
      navRow.add_child(prevBtn);

      const nextBtn = new St.Button({
        label: "›",
        style_class: "habit-nav-btn",
      });
      nextBtn.connect("clicked", () => {
        this._viewDate.setMonth(this._viewDate.getMonth() + 1);
        this._renderCalendar();
      });
      navRow.add_child(nextBtn);
      box.add_child(navRow);

      this._calendarBox = new St.BoxLayout({
        vertical: true,
        style_class: "habit-calendar",
      });
      box.add_child(this._calendarBox);

      this._renderCalendar();

      const statsRow = new St.BoxLayout({
        style_class: "habit-history-stats",
        x_align: Clutter.ActorAlign.CENTER,
      });
      const completedCount = habit.completedDates.length;
      statsRow.add_child(
        new St.Label({
          text: `✓ ${completedCount} completed`,
          style_class: "habit-stat-label",
        }),
      );
      statsRow.add_child(
        new St.Label({
          text: ` Best: ${bestStreak(habit)} days`,
          style_class: "habit-stat-label",
        }),
      );
      box.add_child(statsRow);

      this.addButton({
        label: "Close",
        action: () => this.close(),
        key: Clutter.KEY_Escape,
      });
    }

    _updateIconColor() {
      const colorValue = getHabitColorValue(this._habit.color);
      this._iconLabel.style = `background: ${colorValue};`;
    }

    _updateStreakColor() {
      const colorValue = getHabitColorValue(this._habit.color);
      this._streakLabel.style = `color: ${colorValue};`;
    }

    _renderCalendar() {
      this._calendarBox.destroy_all_children();
      this._monthLabel.text = this._viewDate.toLocaleString(undefined, {
        month: "long",
        year: "numeric",
      });

      const startWeekOnSunday = this._habit?.startWeekOnSunday ?? false;
      const weekdays = startWeekOnSunday
        ? ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
        : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

      const weekHeader = new St.BoxLayout({
        style_class: "habit-calendar-row",
      });
      weekdays.forEach((d) =>
        weekHeader.add_child(
          new St.Label({ text: d, style_class: "habit-weekday" }),
        ),
      );
      this._calendarBox.add_child(weekHeader);

      const year = this._viewDate.getFullYear();
      const month = this._viewDate.getMonth();
      const days = monthMatrix(year, month, startWeekOnSunday);

      const today = todayKey();
      for (let r = 0; r < 6; r++) {
        const row = new St.BoxLayout({ style_class: "habit-calendar-row" });
        for (let c = 0; c < 7; c++) {
          const item = days[r * 7 + c];
          if (!item) {
            row.add_child(new St.Label({ text: "", style_class: "habit-day" }));
            continue;
          }
          const done = this._habit.completedDates.includes(item.key);
          const isToday = item.key === today;
          let dayClass = "habit-day";
          if (!item.currentMonth) dayClass += " habit-muted";
          if (done) dayClass += " habit-day-done";
          if (isToday && !done) dayClass += " habit-day-today";

          const dayLabel = new St.Label({
            text: String(item.day),
            style_class: dayClass,
          });
          if (done) {
            const colorValue = getHabitColorValue(this._habit.color);
            dayLabel.style = `background: ${colorValue}; color: white;`;
          }
          row.add_child(dayLabel);
        }
        this._calendarBox.add_child(row);
      }

      const legend = new St.BoxLayout({
        style_class: "habit-calendar-legend",
        x_align: Clutter.ActorAlign.CENTER,
      });
      const completedDot = new St.Widget({
        style_class: "habit-legend-dot",
        style: `background: ${getHabitColorValue(this._habit.color)};`,
      });
      legend.add_child(completedDot);
      legend.add_child(
        new St.Label({ text: "Completed", style_class: "habit-legend-label" }),
      );
      const missedDot = new St.Widget({
        style_class: "habit-legend-dot habit-legend-missed",
      });
      legend.add_child(missedDot);
      legend.add_child(
        new St.Label({ text: "Missed", style_class: "habit-legend-label" }),
      );
      this._calendarBox.add_child(legend);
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
      this._settingsSignals = [];

      this._indicatorBox = new St.BoxLayout({
        style_class: "habit-panel-indicator",
      });
      this._indicatorIcon = this._createIcon("fire.png", 16, "habit-panel-icon");
      if (this._indicatorIcon) {
        this._indicatorBox.add_child(this._indicatorIcon);
      } else {
        this._indicatorBox.add_child(
          new St.Label({ text: "🔥", style_class: "habit-panel-icon-fallback" }),
        );
      }
      this._indicatorLabel = new St.Label({
        text: "0",
        style_class: "habit-panel-label",
      });
      this._indicatorBox.add_child(this._indicatorLabel);
      this.add_child(this._indicatorBox);

      this._settingsSignals.push(
        this._settings.connect("changed::show-completed", () =>
          this._buildMenu(),
        ),
      );
      this._settingsSignals.push(
        this._settings.connect("changed::panel-mode", () =>
          this._updateIndicatorLabel(),
        ),
      );

      this._buildMenu();
    }

    destroy() {
      for (const signalId of this._settingsSignals) {
        this._settings.disconnect(signalId);
      }
      this._settingsSignals = [];
      super.destroy();
    }

    _saveAndRefresh() {
      this._store.save(this._habits);
      this._buildMenu();
    }

    _buildMenu() {
      this.menu.removeAll();

      const headerBox = new St.BoxLayout({
        style_class: "habit-header",
        x_expand: true,
      });
      headerBox.add_child(
        new St.Label({ text: "Habit Tracker", style_class: "habit-title" }),
      );
      const spacer = new St.Widget({ x_expand: true });
      headerBox.add_child(spacer);
      const addBtn = new St.Button({
        label: "+",
        style_class: "habit-icon-button habit-icon-button-add",
        reactive: true,
        can_focus: true,
        track_hover: true,
      });
      addBtn.connect("clicked", () => this._openEdit(null));
      headerBox.add_child(addBtn);
      const menuBtn = new St.Button({
        label: "⋮",
        style_class: "habit-icon-button habit-icon-button-menu",
        reactive: true,
        can_focus: true,
        track_hover: true,
      });
      menuBtn.connect("clicked", () => this._openSettingsMenu());
      headerBox.add_child(menuBtn);

      const headerItem = new PopupMenu.PopupBaseMenuItem({
        reactive: false,
        style_class: "habit-header-item",
      });
      headerItem.add_child(headerBox);
      this.menu.addMenuItem(headerItem);

      const visible = this._settings.get_boolean("show-completed")
        ? this._habits
        : this._habits.filter((h) => !isDoneToday(h));

      if (!visible.length) {
        const empty = new PopupMenu.PopupBaseMenuItem({
          reactive: false,
          style_class: "habit-empty",
        });
        empty.add_child(
          new St.Label({
            text: "No habits yet. Press + to create one.",
            x_align: Clutter.ActorAlign.CENTER,
            x_expand: true,
          }),
        );
        this.menu.addMenuItem(empty);
      }
      visible.forEach((h) => this._addHabitRow(h));

      this.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());

      const statsBox = new St.BoxLayout({
        style_class: "habit-stats-bar",
        x_align: Clutter.ActorAlign.CENTER,
      });
      const totalStreak = this._habits.reduce(
        (m, h) => Math.max(m, currentStreak(h)),
        0,
      );
      const completedToday = completedTodayCount(this._habits);
      const totalHabits = this._habits.length;
      const bestStreakVal = this._habits.reduce(
        (m, h) => Math.max(m, bestStreak(h)),
        0,
      );

      statsBox.add_child(
        this._createStatItem("fire.png", "🔥", totalStreak, "Total Streak"),
      );
      statsBox.add_child(
        this._createStatItem("check.png", "✔️", completedToday, "Completed Today"),
      );
      statsBox.add_child(
        this._createStatItem("up.png", "📊", totalHabits, "Total Habits"),
      );
      statsBox.add_child(
        this._createStatItem("award.png", "🏆", bestStreakVal, "Best Streak"),
      );

      const statsItem = new PopupMenu.PopupBaseMenuItem({
        reactive: false,
        style_class: "habit-stats-item",
      });
      statsItem.add_child(statsBox);
      this.menu.addMenuItem(statsItem);

      this._updateIndicatorLabel(totalStreak, completedToday, totalHabits);
    }

    _getPanelMode() {
      const mode = this._settings.get_string("panel-mode");
      if (mode === "progress" || mode === "icon" || mode === "streak")
        return mode;
      return "streak";
    }

    _getPanelModeLabel(mode = this._getPanelMode()) {
      if (mode === "progress") return "Progress";
      if (mode === "icon") return "Icon only";
      return "Streak";
    }

    _setNextPanelMode() {
      const modes = ["streak", "progress", "icon"];
      const currentMode = this._getPanelMode();
      const currentIndex = modes.indexOf(currentMode);
      const nextMode = modes[(currentIndex + 1) % modes.length];
      this._settings.set_string("panel-mode", nextMode);
      this._updateIndicatorLabel();
    }

    _updateIndicatorLabel(
      totalStreak = null,
      completedToday = null,
      totalHabits = null,
    ) {
      if (totalStreak === null) {
        totalStreak = this._habits.reduce(
          (m, h) => Math.max(m, currentStreak(h)),
          0,
        );
      }
      if (completedToday === null)
        completedToday = completedTodayCount(this._habits);
      if (totalHabits === null) totalHabits = this._habits.length;

      const mode = this._getPanelMode();
      if (mode === "icon") {
        this._indicatorLabel.visible = false;
        return;
      }
      this._indicatorLabel.visible = true;
      if (mode === "progress") {
        this._indicatorLabel.text = `${completedToday}/${totalHabits}`;
        return;
      }
      this._indicatorLabel.text = `${totalStreak}`;
    }

    _createStatItem(iconFile, fallbackIcon, value, label) {
      const box = new St.BoxLayout({
        vertical: true,
        style_class: "habit-stat-box",
        x_expand: true,
      });
      const icon = this._createIcon(iconFile, 22, "habit-stat-icon-image");
      if (icon) {
        box.add_child(icon);
      } else {
        box.add_child(
          new St.Label({ text: fallbackIcon, style_class: "habit-stat-icon" }),
        );
      }
      box.add_child(
        new St.Label({ text: String(value), style_class: "habit-stat-value" }),
      );
      box.add_child(
        new St.Label({ text: label, style_class: "habit-stat-label-small" }),
      );
      return box;
    }

    _createIcon(fileName, iconSize, styleClass = "") {
      const filePath = GLib.build_filenamev([
        this._extension.path,
        "icons",
        fileName,
      ]);
      if (!GLib.file_test(filePath, GLib.FileTest.EXISTS)) return null;

      try {
        return new St.Icon({
          gicon: Gio.icon_new_for_string(filePath),
          icon_size: iconSize,
          style_class: styleClass,
          x_align: Clutter.ActorAlign.CENTER,
          y_align: Clutter.ActorAlign.CENTER,
        });
      } catch (error) {
        logError(error, `Habit Streak Tracker: failed to load icon ${filePath}`);
        return null;
      }
    }

    _addHabitRow(habit) {
      const item = new PopupMenu.PopupBaseMenuItem({
        reactive: true,
        style_class: "habit-row",
      });

      const colorValue = getHabitColorValue(habit.color);
      const iconBox = new St.BoxLayout({
        style_class: "habit-icon-box",
        style: `background: ${colorValue};`,
        x_align: Clutter.ActorAlign.CENTER,
        y_align: Clutter.ActorAlign.CENTER,
      });
      const iconLabel = new St.Label({
        text: habit.icon,
        style_class: "habit-list-icon",
        x_align: Clutter.ActorAlign.CENTER,
        y_align: Clutter.ActorAlign.CENTER,
        x_expand: true,
        y_expand: true,
      });
      iconBox.add_child(iconLabel);
      item.add_child(iconBox);

      const textBox = new St.BoxLayout({
        vertical: true,
        x_expand: true,
        y_align: Clutter.ActorAlign.CENTER,
      });
      textBox.add_child(
        new St.Label({ text: habit.name, style_class: "habit-name" }),
      );
      const streakText = currentStreak(habit);
      textBox.add_child(
        new St.Label({
          text: `${streakText} day streak`,
          style_class: "habit-streak",
          style: `color: ${colorValue};`,
        }),
      );
      item.add_child(textBox);

      const doneToday = isDoneToday(habit);
      const done = new St.Button({
        style_class: `habit-done ${doneToday ? "habit-done-active" : "habit-done-idle"}`,
        style: doneToday
          ? `background: ${colorValue}; border-color: ${colorValue};`
          : "",
        reactive: true,
        can_focus: true,
        track_hover: true,
      });
      done.set_child(
        doneToday
          ? new St.Label({ text: "✓", style_class: "habit-done-glyph" })
          : new St.Widget({ style_class: "habit-done-dot" }),
      );
      done.connect("clicked", () => {
        toggleToday(habit);
        this._saveAndRefresh();
      });

      const more = new St.Button({
        label: "⋮",
        style_class: "habit-more",
        reactive: true,
        can_focus: true,
        track_hover: true,
      });
      more.connect("clicked", () => this._openContext(habit));

      const actionBox = new St.BoxLayout({
        style_class: "habit-row-actions",
        y_align: Clutter.ActorAlign.CENTER,
      });
      actionBox.add_child(done);
      actionBox.add_child(more);
      item.add_child(actionBox);

      item.connect("activate", () => this._openHistory(habit));
      this.menu.addMenuItem(item);
    }

    _openContext(habit) {
      const dialog = new ModalDialog.ModalDialog({ styleClass: "habit-modal" });
      const box = new St.BoxLayout({
        vertical: true,
        style_class: "habit-context",
      });
      dialog.contentLayout.add_child(box);

      const colorValue = getHabitColorValue(habit.color);
      [
        ["✏️  Edit", () => this._openEdit(habit)],
        ["🗑️  Delete", () => this._delete(habit)],
        ["📅  View History", () => this._openHistory(habit)],
      ].forEach(([label, fn]) => {
        const b = new St.Button({
          label,
          style_class: label.includes("Delete")
            ? "habit-danger-row"
            : "habit-context-row",
        });
        if (!label.includes("Delete")) {
          b.style = `border-left: 3px solid ${colorValue};`;
        }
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

    _openSettingsMenu() {
      const dialog = new ModalDialog.ModalDialog({ styleClass: "habit-modal" });
      const box = new St.BoxLayout({
        vertical: true,
        style_class: "habit-context",
      });
      dialog.contentLayout.add_child(box);

      const showCompleted = this._settings.get_boolean("show-completed");
      const toggleBtn = new St.Button({
        label: showCompleted
          ? "✓ Show completed habits"
          : "○ Show completed habits",
        style_class: "habit-context-row",
      });
      toggleBtn.connect("clicked", () => {
        this._settings.set_boolean("show-completed", !showCompleted);
        dialog.close();
        this._buildMenu();
      });
      box.add_child(toggleBtn);

      const panelModeBtn = new St.Button({
        label: `🧭 Panel mode: ${this._getPanelModeLabel()}`,
        style_class: "habit-context-row",
      });
      panelModeBtn.connect("clicked", () => {
        this._setNextPanelMode();
        dialog.close();
      });
      box.add_child(panelModeBtn);

      const settingsBtn = new St.Button({
        label: "⚙️  Open Settings",
        style_class: "habit-context-row",
      });
      settingsBtn.connect("clicked", () => {
        dialog.close();
        this._extension.openPreferences();
      });
      box.add_child(settingsBtn);

      dialog.addButton({
        label: "Close",
        action: () => dialog.close(),
        key: Clutter.KEY_Escape,
      });
      dialog.open();
    }

    _openEdit(habit) {
      try {
        new HabitDialog({
          habit,
          onSave: (saved) => this._upsertHabit(saved),
        }).open();
      } catch (e) {
        logError(e, "Habit Streak Tracker: failed to open Add/Edit dialog");
        Main.notify("Habit Tracker", "Failed to open dialog. Check logs.");
      }
    }

    _openHistory(habit) {
      if (this.menu?.isOpen) this.menu.close();
      GLib.idle_add(GLib.PRIORITY_DEFAULT, () => {
        new HistoryDialog(habit).open();
        return GLib.SOURCE_REMOVE;
      });
    }

    _upsertHabit(saved) {
      const i = this._habits.findIndex((h) => h.id === saved.id);
      if (i >= 0) this._habits[i] = saved;
      else this._habits.push(saved);
      this._saveAndRefresh();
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
      if (stylesheetFile.query_exists(null))
        this._loadStylesheet(stylesheetFile);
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
      const theme = St.ThemeContext?.get_for_stage?.(
        global.stage,
      )?.get_theme?.();
      if (theme?.unload_stylesheet)
        theme.unload_stylesheet(this._stylesheet.file);
      return;
    }

    if (backend === "theme-manager") {
      const themeManager = Main.themeManager;
      if (themeManager?.removeThemeStylesheet)
        themeManager.removeThemeStylesheet(this._stylesheet.path);
    }
  }
}
