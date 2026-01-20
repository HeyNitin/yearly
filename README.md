# Year Progress Extension

A beautiful, minimal Chrome Extension that replaces your New Tab page with a visualization of the year's progress.

## Installation

1. Open Chrome and navigate to `chrome://extensions`.
2. Enable **Developer mode** in the top right corner.
3. Click **Load unpacked**.
4. Select the `year-progress-extension` folder:
   `/Users/nitin/Desktop/Personal/year-progress-extension`

## Features

- **Visual Grid**: 365/366 circles representing the days of the year.
- **Real-time Progress**: The current day fills up progressively based on the time.
- **Toggle Support**: Use the extension popup to switch back to the default New Tab page without uninstalling.
- **Responsive**: Adapts to screen size without scrolling.

## Customization

To add your own icons:
1. Place `icon16.png`, `icon48.png`, and `icon128.png` in the `icons/` folder.
2. Uncomment the `icons` section in `manifest.json`.
