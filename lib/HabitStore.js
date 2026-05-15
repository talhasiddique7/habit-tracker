import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

function normalizeHabit(rawHabit) {
    if (!rawHabit || typeof rawHabit !== 'object')
        return null;

    const completedDates = Array.isArray(rawHabit.completedDates)
        ? [...new Set(rawHabit.completedDates.filter(date => typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date)))].sort()
        : [];

    return {
        id: typeof rawHabit.id === 'string' && rawHabit.id ? rawHabit.id : GLib.uuid_string_random(),
        name: typeof rawHabit.name === 'string' && rawHabit.name.trim() ? rawHabit.name.trim() : 'Untitled Habit',
        icon: typeof rawHabit.icon === 'string' && rawHabit.icon ? rawHabit.icon : '✨',
        color: typeof rawHabit.color === 'string' && rawHabit.color ? rawHabit.color : 'pink',
        createdAt: typeof rawHabit.createdAt === 'string' ? rawHabit.createdAt : '',
        completedDates,
        archived: Boolean(rawHabit.archived),
    };
}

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
            if (!Array.isArray(data))
                return [];
            return data.map(normalizeHabit).filter(Boolean);
        } catch (e) {
            const backup = `${this._filePath}.broken-${Date.now()}`;
            GLib.rename(this._filePath, backup);
            logError(e, 'Habit Streak Tracker: corrupted habits.json was backed up');
            return [];
        }
    }

    save(habits) {
        const file = Gio.File.new_for_path(this._filePath);
        const safeHabits = Array.isArray(habits) ? habits.map(normalizeHabit).filter(Boolean) : [];
        const text = JSON.stringify(safeHabits, null, 2);
        file.replace_contents(text, null, false, Gio.FileCreateFlags.REPLACE_DESTINATION, null);
    }
}
