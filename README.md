# Neon Arcade Tic-Tac-Toe

A dark-mode neon arcade Tic-Tac-Toe web application built with vanilla HTML, CSS, and JavaScript.

## Features
- **6 Neon Marker Themes**: Neon Emerald, Electric Cyan, Solar Amber, Cyber Violet, Crimson Pulse, and Prismatic Gradient with automatic color-swapping so X and O stay distinct.
- **4 Playable Board Maps**:
  - **Classic 3x3** (3 in a row)
  - **Tactical 4x4** (4 in a row)
  - **Fortress 4x4** (3 in a row with 2 blocked center cells)
  - **Grand 5x5** (4 in a row)
- **Local PvP & 3-Tier AI**: Play against a friend locally or challenge Casual, Smart, or Unbeatable AI (powered by alpha-beta pruned Minimax).
- **Persistent Scoreboard**: Tracks wins, losses, win rate, session stats, and streaks using `localStorage` with map filtering and editable player tags.

## Project Structure
```text
├── index.html   # App layout and semantic markup
├── style.css    # Dark-mode neon arcade styling & responsive grid
├── script.js    # Game engine, Minimax AI, map previews, and scoreboard
└── README.md    # Project documentation
```

## Quick Start
Open `index.html` directly in any modern browser, or deploy directly via GitHub Pages.
