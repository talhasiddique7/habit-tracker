import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

export default class HabitStore {
    constructor(uuid) {
        this._dirPath = GLib.build_filenamev([GLib.get_user_data_dir(), 'gnome-shell', 'extensions', uuid]);
        this._filePath = GLib.build_filenamev([this._dirPath, 'habits.json']);
        GLib.mkdir_with_parents(this._dirPath, 0o755);
    }

    load() {
        const file = Gio.File.new_for_path(this._filePath);
        if (!file.query_exists(null))
            return [];
        try {
            const [, bytes] = file.load_contents(null);
            const text = new TextDecoder().decode(bytes);
            const data = JSON.parse(text);
            return Array.isArray(data) ? data : [];
        } catch (e) {
            const backup = `${this._filePath}.broken-${Date.now()}`;
            GLib.rename(this._filePath, backup);
            logError(e, 'Habit Streak Tracker: corrupted habits.json was backed up');
            return [];
        }
    }

    save(habits) {
        const file = Gio.File.new_for_path(this._filePath);
        const text = JSON.stringify(habits, null, 2);
        file.replace_contents(text, null, false, Gio.FileCreateFlags.REPLACE_DESTINATION, null);
    }
}
