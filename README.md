# Yearly: Visual Year Progress

**Yearly** transforms your Chrome New Tab page into a beautiful, minimalist visualization of the current year. Stay aware of time passing, stay motivated, and make every day count.

## ✨ Features

- **Visual Grid**: A stunning 365/366 circle grid representing every day of the year.
- **Real-time Progress**: Watch the current day fill up in real-time, down to the millisecond.
- **Multiple Themes**:
    - 🔴 **Neon**: Cyberpunk-inspired aesthetic.
    - 🌅 **Sunset**: Warm gradients for a relaxing vibe.
    - 🌿 **Nature**: Calming greens and organic tones.
    - ⚪ **Minimal**: Clean, monochrome design for focus.
- **Precision Modes**:
    - **Hyper**: 6 decimal places, updating every frame (60fps).
    - **Normal**: 4 decimal places, updating every second (battery saver).
- **Responsive Design**: Adapts perfectly to any screen size.
- **Rings layout**: Your year and your day as one circle, with the time in the middle, today's tasks beside it and what's coming up.
- **Focus timer and habit dots**: One thing for today with a timer that rings (15, 25, 50 or your own minutes), up to three habits, and an evening wrap-up into the jar.
- **Your birthday**: Add your date of birth to mark it, and show your age in seconds if you like. It stays on your device.
- **Tasks and special days**: Click any day to add one, once, daily, weekly, monthly or every year, and edit it later.
- **Festivals and holidays**: Choose which ones get a celebration; removing asks first.
- **Memory Jar**: Seal one good thing on a slip, colour it by kind or your own category, with daily, weekly or monthly reminders.
- **Notifications**: A bell with today's dates, task reminders and jar reminders, and the last 30 days.
- **Backup and restore**: One file, or your own Google Drive, for the jar, tasks, special days, habits and settings.
- **Share**: Today's view of the year as a picture, or as a short video on a festival, to save, copy or share.
- **Hover Any Date**: See how far away it is.
- **Word for the Year**: Set one when the new year begins.
- **[Web Demo](https://yearly.heynitin.com/newtab/)**: Try it without installing.

## 🛠️ Architecture

This extension is built with a scalable, modular architecture using modern **ES Modules**:

- **Core**: State management (`Store.js`) and animation loop (`Loop.js`).
- **Components**: Modular UI elements (`Header.js`, `SettingsModal.js`).
- **Layouts**: Extensible layout system (`LayoutManager.js`, `GridLayout.js`).
- **Themes**: robust theme switching system (`ThemeManager.js`).

## 🚀 Installation

1.  Clone this repository or download the source code.
2.  Open Chrome and navigate to `chrome://extensions`.
3.  Enable **Developer mode** in the top right corner.
4.  Click **Load unpacked**.
5.  Select the `year-progress-extension` folder.

## 💻 Tech Stack

- **HTML5 & CSS3**: Custom grid layouts and CSS variables for theming.
- **Vanilla JavaScript (ES6+)**: No external frameworks, ensuring specific lightweight performance.
- **Chrome Storage API**: Persists your preferences (Theme, Precision) across sessions.

## 👨‍💻 Author

Built by **Nitin Kalra**
[Twitter](https://x.com/07_Nitin_07)

## Licence

The code is public so you can check what Yearly does. It is not open source: all rights reserved, see [LICENSE](LICENSE).
