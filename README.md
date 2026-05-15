# 🌱 Habit Streak Tracker

<p align="center">
  <a href="https://extensions.gnome.org/">
    <img src="https://img.shields.io/badge/GNOME_Shell-Extension-4A86CF?style=flat-square&logo=gnome&logoColor=white" alt="GNOME Shell Extension" />
  </a>
  <a href="https://developer.mozilla.org/en-US/docs/Web/JavaScript">
    <img src="https://img.shields.io/badge/Built_with-JavaScript-F7DF1E?style=flat-square&logo=javascript&logoColor=000" alt="JavaScript" />
  </a>
  <a href="https://gnome.pages.gitlab.gnome.org/libadwaita/doc/main/index.html">
    <img src="https://img.shields.io/badge/UI-GTK4_%2B_Libadwaita-283446?style=flat-square&logo=gtk&logoColor=white" alt="GTK4 Libadwaita" />
  </a>
  <a href="LICENSE">
    <img src="https://img.shields.io/github/license/talhasiddique7/habit-tracker?style=flat-square&color=3fb950" alt="License" />
  </a>
  <a href="https://github.com/talhasiddique7/habit-tracker/releases">
    <img src="https://img.shields.io/badge/Version-1.0.0-58a6ff?style=flat-square" alt="Version" />
  </a>
  <a href="https://github.com/talhasiddique7/habit-tracker/stargazers">
    <img src="https://img.shields.io/github/stars/talhasiddique7/habit-tracker?style=flat-square&color=yellow" alt="Stars" />
  </a>
</p>

<p align="center">
  <strong>A clean GNOME Shell extension for tracking habits, daily completions, streaks, and history.</strong>
</p>

<p align="center">
  <a href="#-features">Features</a> •
  <a href="#-installation">Installation</a> •
  <a href="#-usage">Usage</a> •
  <a href="#-debugging">Debugging</a> •
  <a href="#-data-storage">Data Storage</a> •
  <a href="#-contributing">Contributing</a>
</p>

---

## ✨ Features

| Feature | Description |
|---------|-------------|
| 🔥 **Streak Badge** | Top-panel flame badge showing your best current streak |
| ➕ **Habit Management** | Add, edit, and delete habits with ease |
| ✅ **Daily Completions** | Mark today's habits as complete with one click |
| 📊 **Streak Tracking** | Current streak and best streak calculation |
| 📅 **Calendar History** | Visual calendar history view for past completions |
| ⚙️ **Preferences** | Full preferences window using GTK4 + Libadwaita |
| 💾 **JSON Persistence** | Reliable data persistence in user data directory |
| 🎨 **Modern UI** | Dark rounded card design inspired by modern GNOME UI |

---

## 📦 Installation

### Manual Installation

```bash
EXT=habit-streak-tracker@talhasiddique7
mkdir -p ~/.local/share/gnome-shell/extensions/$EXT
cp -r ./* ~/.local/share/gnome-shell/extensions/$EXT/
glib-compile-schemas ~/.local/share/gnome-shell/extensions/$EXT/schemas
```

### Enable Extension

```bash
gnome-extensions enable habit-streak-tracker@talhasiddique7
```

> **Note:** Log out and log back in, or restart GNOME Shell on X11 with `Alt+F2`, type `r`, press Enter.

---

## 🚀 Usage

1. **Access the Extension** — Click the flame icon in your top panel
2. **Manage Habits** — Open preferences to add, edit, or remove habits
3. **Track Progress** — Mark habits complete daily and watch your streaks grow
4. **View History** — Use the calendar view to review your habit history

---

## 🐛 Debugging

View extension logs in real-time:

```bash
journalctl /usr/bin/gnome-shell -f
```

---

## 💾 Data Storage

Your habits data is stored at:

```bash
~/.local/share/gnome-shell/extensions/habit-streak-tracker@talhasiddique7/habits.json
```

> **Backup Tip:** Back up this file to preserve your habits across reinstalls or system changes.

---

## 🤝 Contributing

Contributions are welcome! Feel free to:

- 🐛 Report bugs via [GitHub Issues](https://github.com/talhasiddique7/habit-tracker/issues)
- 💡 Suggest new features
- 🔧 Submit pull requests

---

## 📄 License

This project is licensed under the GPL-3.0 License.

---

<p align="center">
  Made with ❤️ for the GNOME community
</p>
