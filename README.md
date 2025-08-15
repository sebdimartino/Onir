# Onir — Simple, Stable Chats

## Overview

Onir is a minimalist, canvas‑based chat workspace. Each chat is a draggable, resizable tile with two UI states: Active and Collapsed. Positions and sizes persist, and the UI stays smooth and predictable.

## Core Features

- Simple Chat Tiles
  - Two states only: Active (header + messages + small input) and Collapsed mini (title + 3‑line recap from the latest assistant message).
  - Drag/resize is smooth; x, y, width, height bind directly to the draggable; state updates continuously with a 300ms debounced save.
  - Tiles are constrained to the canvas; if a tile loads off‑screen, it snaps back inside.

- Global Bottom Bar
  - Creates one new centered chat, avoiding the bottom input and right drawer areas.
  - Typing inside a chat continues that chat.

- Collapse vs Close
  - Collapse turns the tile into a mini preview on the canvas.
  - Close removes it from the canvas and adds it to the Chats Drawer (top‑right). “Reopen” restores it to center.

- Minimap & Jump
  - Minimap shows one dot per chat (active or collapsed). Clicking a dot centers and highlights the chat.
  - A small toggle next to “Bring all chat tiles into view” expands/collapses the minimap.

## Data Model

```ts
interface Message {
  id: string
  role: 'user' | 'assistant'
  text: string
  timestamp: Date
}

interface ChatTile {
  id: string
  title: string
  x: number
  y: number
  width: number
  height: number
  collapsed: boolean
  closed?: boolean
  messages: Message[]
  createdAt: Date
  updatedAt: Date
}
```

## Main Components

- `app/workspace/page.tsx`: Workspace shell with global bar and Chats Drawer
- `components/Canvas.tsx`: Renders chat tiles, minimap, and brings tiles into view
- `components/ChatTile.tsx`: Two‑state chat tile with drag/resize and input
- `components/ChatTileMinimap.tsx`: Minimap dots; supports expanded view
- `components/WorkspaceContext.tsx`: Workspaces and persistent storage

## Getting Started

```bash
git clone <repository-url>
cd Onir
npm install
npm run dev
```

Open http://localhost:3000 and:
- Use the bottom bar to create a new chat
- Move/resize tiles; collapse or close to drawer; try the minimap toggle

## Notes

- New chats spawn centered with safe insets; they pop in and come to front.
- Items never overlap the bottom input or right drawers on spawn.
- All content stays inside the chat (no separate plan/log/output windows).

## Known Issues & Future Fixes

### Tile Glitching Issue
**Problem**: When moving or clicking a tile that's behind another one, other tiles briefly glitch and appear in the top-left corner for less than a second before returning to their correct positions.

**Root Cause**: The issue appears to be related to `react-rnd` component's internal state management and unnecessary re-renders during tile sorting operations. When a tile is focused/moved, it triggers timestamp updates that cause all tiles to re-sort, leading to brief position glitches.

**Attempted Fixes** (not fully resolved):
- Added position change threshold checks to prevent unnecessary updates
- Optimized focus handling to avoid re-sorting when tiles are already at the front
- Added drag state tracking to prevent focus conflicts during drag operations

**Future Investigation Needed**:
- Investigate `react-rnd` component's internal state management
- Consider alternative drag-and-drop libraries or custom implementation
- Analyze React rendering cycles during tile position updates
- Test with React DevTools Profiler to identify unnecessary re-renders