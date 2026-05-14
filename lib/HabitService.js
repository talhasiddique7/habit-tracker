import {todayKey, addDays} from './DateUtils.js';

export function newHabit(name, icon = '✨', color = 'pink') {
    return {
        id: `${Date.now()}-${Math.floor(Math.random() * 1000000)}`,
        name: name.trim(),
        icon,
        color,
        createdAt: todayKey(),
        completedDates: [],
        archived: false,
    };
}

export function isDoneToday(habit) {
    return habit.completedDates.includes(todayKey());
}

export function toggleToday(habit) {
    const today = todayKey();
    const dates = new Set(habit.completedDates);
    dates.has(today) ? dates.delete(today) : dates.add(today);
    habit.completedDates = [...dates].sort();
    return habit;
}

export function currentStreak(habit) {
    const dates = new Set(habit.completedDates);
    let cursor = dates.has(todayKey()) ? todayKey() : addDays(todayKey(), -1);
    let streak = 0;
    while (dates.has(cursor)) {
        streak++;
        cursor = addDays(cursor, -1);
    }
    return streak;
}

export function bestStreak(habit) {
    const dates = [...new Set(habit.completedDates)].sort();
    let best = 0;
    let run = 0;
    let prev = null;
    for (const key of dates) {
        run = prev && addDays(prev, 1) === key ? run + 1 : 1;
        best = Math.max(best, run);
        prev = key;
    }
    return best;
}

export function completedTodayCount(habits) {
    return habits.filter(isDoneToday).length;
}
