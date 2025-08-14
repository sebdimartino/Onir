# Onir — Architecture

## Stack

- Next.js (App Router) + TypeScript + Tailwind CSS
- react-rnd for drag/resize
- LocalStorage for persistence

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

interface Workspace {
  id: string
  name: string
  createdAt: Date
  chatTiles: ChatTile[]
}
```

## Flow

- Create chat
  - Bottom bar → spawn centered chat with safe insets (not overlapping bottom input or right drawer).
  - Bring to front and pop‑in.

- Drag and resize
  - `x, y, width, height` bind directly to the RND component.
  - Update state continuously on drag/resize; persist to LocalStorage with a 300ms debounce.
  - Constrain to canvas; on load, snap off‑screen chats back inside.

- Collapse vs close
  - Collapse → collapsed mini preview card on canvas.
  - Close → set `closed: true`; hidden from canvas; appears in the Chats Drawer. Reopen restores centered.

- Minimap
  - One dot per visible chat (active or collapsed). Clicking a dot pans/centers and highlights (2s pulse).
  - Small toggle button expands/collapses the minimap.

## Components

- `app/workspace/page.tsx`: Workspace shell with global bar and Chats Drawer
- `components/Canvas.tsx`: Manages tile array, debounced persistence, bring‑into‑view, minimap
- `components/ChatTile.tsx`: Two‑state chat tile, continuous drag/resize, input
- `components/ChatTileMinimap.tsx`: Dots + expand toggle
- `components/WorkspaceContext.tsx`: Workspaces and storage

## Persistence

- All workspace data serialized to LocalStorage. Date fields converted to ISO on save and parsed on load.

## Stability

- Z‑index based on recent interaction; new tiles come to front.
- Safe spawn insets prevent overlap with bottom bar/right drawer.