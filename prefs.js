import Gio from "gi://Gio";
import Gtk from "gi://Gtk";
import Adw from "gi://Adw";
import GLib from "gi://GLib";

import {
  ExtensionPreferences,
  gettext as _,
} from "resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js";

function switchRow(settings, key, title, subtitle) {
  const row = new Adw.SwitchRow({ title: _(title), subtitle: _(subtitle) });
  settings.bind(key, row, "active", Gio.SettingsBindFlags.DEFAULT);
  return row;
}

function comboRow(settings, key, title, values) {
  const model = new Gtk.StringList();
  values.forEach((v) => model.append(v));
  const row = new Adw.ComboRow({ title: _(title), model });
  row.selected = Math.max(0, values.indexOf(settings.get_string(key)));
  row.connect("notify::selected", () =>
    settings.set_string(key, values[row.selected]),
  );
  settings.connect(
    `changed::${key}`,
    () =>
      (row.selected = Math.max(0, values.indexOf(settings.get_string(key)))),
  );
  return row;
}

function comboRowMap(settings, key, title, options) {
  const model = new Gtk.StringList();
  options.forEach((option) => model.append(option.label));
  const row = new Adw.ComboRow({ title: _(title), model });
  const currentValue = settings.get_string(key);
  const selectedIndex = options.findIndex(
    (option) => option.value === currentValue,
  );
  row.selected = Math.max(0, selectedIndex);
  row.connect("notify::selected", () =>
    settings.set_string(key, options[row.selected].value),
  );
  settings.connect(`changed::${key}`, () => {
    const value = settings.get_string(key);
    const index = options.findIndex((option) => option.value === value);
    row.selected = Math.max(0, index);
  });
  return row;
}

function externalLinkRow(title, subtitle, url, iconName = null) {
  const row = new Adw.ActionRow({
    title: _(title),
    subtitle: _(subtitle),
    activatable: true,
    tooltip_text: url,
  });

  if (iconName) {
    row.add_prefix(
      new Gtk.Image({
        icon_name: iconName,
        pixel_size: 18,
        valign: Gtk.Align.CENTER,
      }),
    );
  }

  row.add_suffix(
    new Gtk.Image({
      icon_name: "adw-external-link-symbolic",
      pixel_size: 14,
      valign: Gtk.Align.CENTER,
    }),
  );

  row.connect("activated", () => {
    try {
      Gio.AppInfo.launch_default_for_uri(url, null);
    } catch (error) {
      logError(error, `Failed to open link: ${url}`);
    }
  });

  return row;
}

export default class HabitPreferences extends ExtensionPreferences {
  fillPreferencesWindow(window) {
    const settings = this.getSettings();
    const dataPath = GLib.build_filenamev([
      GLib.get_user_data_dir(),
      "gnome-shell",
      "extensions",
      this.uuid,
      "habits.json",
    ]);
    window._settings = settings;
    window.set_title(_("Habit Streak Tracker"));
    window.set_default_size(780, 580);

    // Prefer the compact top-tab preferences layout (closer to Adw.PreferencesDialog).
    if (typeof window.set_search_enabled === "function")
      window.set_search_enabled(false);

    const general = new Adw.PreferencesPage({
      title: _("General"),
      icon_name: "go-home-symbolic",
    });
    const appearance = new Adw.PreferencesPage({
      title: _("Appearance"),
      icon_name: "applications-graphics-symbolic",
    });
    const reminders = new Adw.PreferencesPage({
      title: _("Reminders"),
      icon_name: "appointment-soon-symbolic",
    });
    const data = new Adw.PreferencesPage({
      title: _("Data & Backup"),
      icon_name: "document-save-symbolic",
    });
    const about = new Adw.PreferencesPage({
      title: _("About"),
      icon_name: "dialog-information-symbolic",
    });
    window.add(general);
    window.add(appearance);
    window.add(reminders);
    window.add(data);
    window.add(about);

    const behaviorGroup = new Adw.PreferencesGroup({ title: _("General") });
    behaviorGroup.add(
      switchRow(
        settings,
        "show-completed",
        "Show completed habits",
        "Show habits you've completed for today",
      ),
    );
    behaviorGroup.add(
      comboRow(settings, "start-week-on", "Start week on", [
        "Monday",
        "Sunday",
      ]),
    );
    behaviorGroup.add(
      switchRow(
        settings,
        "reset-missed",
        "Reset streak if missed",
        "Reset streak when a day is missed",
      ),
    );
    general.add(behaviorGroup);

    const themeGroup = new Adw.PreferencesGroup({ title: _("Appearance") });
    themeGroup.add(
      comboRow(settings, "accent-color", "Accent color", [
        "blue",
        "green",
        "teal",
        "orange",
        "yellow",
        "red",
        "pink",
        "purple",
        "indigo",
        "gray",
      ]),
    );
    themeGroup.add(
      comboRowMap(settings, "panel-mode", "Panel mode", [
        { value: "streak", label: _("Streak") },
        { value: "progress", label: _("Progress") },
        { value: "icon", label: _("Icon only") },
      ]),
    );
    themeGroup.add(
      switchRow(
        settings,
        "compact-mode",
        "Compact mode",
        "Show more habits in less space",
      ),
    );
    appearance.add(themeGroup);

    const reminderGroup = new Adw.PreferencesGroup({ title: _("Reminders") });
    reminderGroup.add(
      switchRow(
        settings,
        "reminder-enabled",
        "Daily reminder",
        "Get reminded to complete your habits",
      ),
    );
    reminderGroup.add(
      comboRowMap(settings, "reminder-mode", "Reminder mode", [
        { value: "before-end-of-day", label: _("Before end of day") },
        { value: "every-6-hours", label: _("Every 6 hours") },
      ]),
    );
    reminderGroup.add(
      comboRow(settings, "reminder-time", "Reminder time", [
        "07:00 AM",
        "08:00 AM",
        "12:00 PM",
        "06:00 PM",
        "08:00 PM",
        "10:00 PM",
      ]),
    );
    reminders.add(reminderGroup);

    const dataGroup = new Adw.PreferencesGroup({ title: _("Data") });
    dataGroup.add(
      new Adw.ActionRow({
        title: _("Storage"),
        subtitle: _("Habits are stored as JSON in %s").format(dataPath),
      }),
    );
    dataGroup.add(
      new Adw.ActionRow({
        title: _("Backup"),
        subtitle: _(
          "Copy habits.json to back up your data. Replace it later to restore.",
        ),
      }),
    );
    data.add(dataGroup);

    const aboutGroup = new Adw.PreferencesGroup({
      title: _("Habit Streak Tracker"),
    });
    const linksGroup = new Adw.PreferencesGroup({
      title: _("Links"),
    });
    const iconPath = GLib.build_filenamev([this.path, "icons", "icon.png"]);
    const projectUrl = this.metadata.url || "https://github.com/talhasiddique7/habit-tracker";
    const issuesUrl = `${projectUrl.replace(/\/+$/, "")}/issues`;
    const authorUrl = "https://github.com/talhasiddique7";
    const version = this.metadata.version_name ?? `v${this.metadata.version ?? "1"}`;
    const appRow = new Adw.ActionRow({
      title: _("Habit Streak Tracker"),
      subtitle: _(
        "Daily streaks, calendar history, and reminders in your GNOME panel.",
      ),
      activatable: false,
    });
    if (GLib.file_test(iconPath, GLib.FileTest.EXISTS)) {
      const iconPicture = Gtk.Picture.new_for_file(
        Gio.File.new_for_path(iconPath),
      );
      iconPicture.width_request = 52;
      iconPicture.height_request = 52;
      iconPicture.can_shrink = true;
      appRow.add_prefix(iconPicture);
    }
    aboutGroup.add(appRow);

    aboutGroup.add(
      new Adw.ActionRow({ title: _("Version"), subtitle: version }),
    );
    aboutGroup.add(
      new Adw.ActionRow({
        title: _("Author"),
        subtitle: _("Talha Siddique (@talhasiddique7)"),
      }),
    );
    aboutGroup.add(
      new Adw.ActionRow({
        title: _("Project"),
        subtitle: _("Open source GNOME Shell extension"),
      }),
    );
    aboutGroup.add(
      new Adw.ActionRow({
        title: _("Features"),
        subtitle: _(
          "10-color palette, expanded emoji set, calendar history, streak tracking, and daily reminders.",
        ),
      }),
    );

    linksGroup.add(
      externalLinkRow(
        "GitHub Repository",
        "View source code and releases",
        projectUrl,
        "applications-development-symbolic",
      ),
    );
    linksGroup.add(
      externalLinkRow(
        "Report an Issue",
        "Submit bugs and feature requests",
        issuesUrl,
        "dialog-warning-symbolic",
      ),
    );
    linksGroup.add(
      externalLinkRow(
        "Author Profile",
        "github.com/talhasiddique7",
        authorUrl,
        "avatar-default-symbolic",
      ),
    );

    about.add(aboutGroup);
    about.add(linksGroup);
  }
}
