# Habit Streak Tracker

A clean GNOME Shell extension for tracking habits, daily completions, streaks, and history.

## Features

- Top-panel flame badge showing your best current streak
- Add, edit, and delete habits
- Mark today's habit as complete
- Current streak and best streak calculation
- Calendar history view
- Preferences window using GTK4 + Libadwaita
- JSON persistence in user data directory
- Dark rounded card design inspired by modern GNOME UI

## Install

```bash
EXT=habit-streak-tracker@limeox
mkdir -p ~/.local/share/gnome-shell/extensions/$EXT
cp -r ./* ~/.local/share/gnome-shell/extensions/$EXT/
glib-compile-schemas ~/.local/share/gnome-shell/extensions/$EXT/schemas
```

## Enable

```bash
gnome-extensions enable habit-streak-tracker@limeox
```

Then log out and log back in, or restart GNOME Shell on X11 with `Alt+F2`, type `r`, press Enter.

## Debug

```bash
journalctl /usr/bin/gnome-shell -f
```

## Data location

```bash
~/.local/share/gnome-shell/extensions/habit-streak-tracker@limeox/habits.json
```

Back up this file to save your habits.
