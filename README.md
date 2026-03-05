# Time Off Tracker

A vanilla HTML/CSS/JavaScript single-page app for tracking submitted time off directly in the browser.

## Features

- Add entries with:
  - Start date (required)
  - End date (optional)
  - Hours
  - Type (`PTO`, `Sick`, `Holiday`, `Other`)
  - Notes
- View entries in a table with per-row delete buttons.
- Auto-calculated summary:
  - Total hours overall
  - Totals by type
  - Totals by month (using start date)
- Data persistence in `localStorage`.
- Export entries to JSON.
- Import entries from JSON (replaces current entries).

## Files

- `index.html` – app markup and sections
- `styles.css` – modern dark-friendly styling
- `app.js` – all app logic (state, rendering, persistence, import/export)
- `README.md` – usage notes

## Run

No server is required.

Open `index.html` in your browser:

- In Finder: double-click `index.html`
- Or from terminal:

```bash
open /Users/alexjohnson/Documents/Git/timeoff-tracker/index.html
```

## Storage

Entries are stored in browser local storage under key:

`timeoff-tracker-entries`

## Import JSON format

Import expects an array of objects like:

```json
[
  {
    "id": "abc123",
    "startDate": "2026-03-01",
    "endDate": "2026-03-01",
    "hours": 8,
    "type": "PTO",
    "notes": "Family event"
  }
]
```

`endDate` can be omitted or `null`.