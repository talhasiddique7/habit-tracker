export function todayKey() {
    return dateKey(new Date());
}

export function dateKey(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

export function addDays(key, days) {
    const [y, m, d] = key.split('-').map(Number);
    const date = new Date(y, m - 1, d);
    date.setDate(date.getDate() + days);
    return dateKey(date);
}

export function monthMatrix(year, monthIndex) {
    const first = new Date(year, monthIndex, 1);
    const start = new Date(first);
    start.setDate(1 - first.getDay());
    const days = [];
    for (let i = 0; i < 42; i++) {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        days.push({ key: dateKey(d), day: d.getDate(), currentMonth: d.getMonth() === monthIndex });
    }
    return days;
}
