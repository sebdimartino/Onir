# Onir — User Guide

## Start

1) Open the workspace page. 2) Use the bottom bar to create a new chat. 3) Move/resize tiles as you like.

## Chats

- Two states only
  - Active: header + messages + small input.
  - Collapsed mini: title + 3‑line recap from the latest assistant message (fallback to first 3 sentences).

- Create & continue
  - Bottom bar creates one new centered chat.
  - Typing inside a chat continues that chat.

- Collapse vs Close
  - Collapse: mini preview card stays on the canvas.
  - Close: removes from canvas; find it in the Chats Drawer (top‑right) and click “Reopen”.

## Moving & Resizing

- Drag by the header; resize by edges/corners.
- Positions and sizes update continuously and persist (300ms debounced save).
- Movement is constrained to the canvas; if a chat is off‑screen on load, it snaps back inside.

## Minimap

- Shows one dot per chat; click a dot to center/highlight the chat.
- Tiny button next to “Bring all chat tiles into view” expands/collapses the minimap.

## Tips

- New chats spawn centered with safe insets; never overlap bottom input or right drawer.
- All content stays inside each chat (no separate plan/log/output windows).