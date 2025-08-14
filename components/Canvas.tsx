import React, { useState, useRef, useEffect, useCallback } from 'react'
import ChatTile from './ChatTile'
import ChatTileMinimap from './ChatTileMinimap'
import { useWorkspace, ChatTile as ChatTileType, Message } from './WorkspaceContext'

// Legacy interface - kept for backward compatibility during transition
export interface TileData {
  id: string
  title: string
  status: 'idle' | 'running' | 'needs_input' | 'thinking'
  content: string
  x: number
  y: number
  width: number
  height: number
  type?: 'plan' | 'log' | 'output'
  runId?: string
}

interface CanvasProps {
  className?: string
  onStreamStart?: () => void
  onStreamEnd?: () => void
  onAddToFocus?: (text: string) => void
}

const Canvas = React.forwardRef<{ 
  startStream: (prompt: string) => Promise<void>; 
  killStream: () => void; 
  handleSingleEvent: (event: { type: string; text: string }) => Promise<void>;
  jumpToTile: (tileId: string) => void;
  bringTilesIntoView: () => void;
  getTileCount: () => number;
  addNewChat: (prompt: string) => string;
  reopenChat: (tileId: string) => void;
}, CanvasProps>(({ className = '', onStreamStart, onStreamEnd, onAddToFocus }, ref) => {
  const { currentWorkspace, updateCurrentWorkspace, updateCurrentWorkspaceDebounced } = useWorkspace()
  const [chatTiles, setChatTiles] = useState<ChatTileType[]>([])
  const [highlightedTileId, setHighlightedTileId] = useState<string | null>(null)
  const [canvasViewport, setCanvasViewport] = useState({ width: 0, height: 0 })
  const [minimapExpanded, setMinimapExpanded] = useState(false)
  const canvasRef = useRef<HTMLDivElement>(null)
  const isInitializedRef = useRef(false)
  const prevChatTilesRef = useRef<string>('')
  const chatTileUpdateTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  const currentRunId = useRef<string>('')
  const isStreaming = useRef<boolean>(false)

  // Calculate safe spawn position that avoids UI elements
  const getSafeSpawnPosition = useCallback(() => {
    const rightChatArea = 320 // Width of chat drawer + margin
    const bottomInputHeight = 120 // Height of bottom command bar + margin
    const tileWidth = 350
    const tileHeight = 250
    
    // Center in visible area, avoiding right chat area and bottom input
    const centerX = Math.max(100, (canvasViewport.width - rightChatArea - tileWidth) / 2)
    const centerY = Math.max(100, (canvasViewport.height - bottomInputHeight - tileHeight) / 2)
    
    // Add some randomness to prevent perfect overlap
    const randomOffsetX = (Math.random() - 0.5) * 100
    const randomOffsetY = (Math.random() - 0.5) * 60
    
    return {
      x: Math.max(50, Math.min(centerX + randomOffsetX, canvasViewport.width - rightChatArea - tileWidth - 50)),
      y: Math.max(50, Math.min(centerY + randomOffsetY, canvasViewport.height - bottomInputHeight - tileHeight - 50))
    }
  }, [canvasViewport])

  // Update canvas viewport dimensions
  useEffect(() => {
    const updateViewport = () => {
      if (canvasRef.current) {
        const rect = canvasRef.current.getBoundingClientRect()
        setCanvasViewport({
          width: rect.width,
          height: rect.height
        })
      }
    }

    updateViewport()
    window.addEventListener('resize', updateViewport)
    return () => window.removeEventListener('resize', updateViewport)
  }, [])

  // Bring all off-screen chat tiles into view
  const bringTilesIntoView = useCallback(() => {
    if (!canvasRef.current) return
    const rect = canvasRef.current.getBoundingClientRect()
    const safeArea = {
      left: 50,
      top: 50,
      right: rect.width - 370,
      bottom: rect.height - 170
    }
    setChatTiles(prevChatTiles => prevChatTiles.map((chatTile, index) => {
      if (chatTile.closed) return chatTile
      const isOffScreen = chatTile.x < safeArea.left || chatTile.x > safeArea.right || chatTile.y < safeArea.top || chatTile.y > safeArea.bottom
      if (!isOffScreen) return chatTile
      const gridCols = 3
      const col = index % gridCols
      const row = Math.floor(index / gridCols)
      const spacing = 20
      return {
        ...chatTile,
        x: safeArea.left + col * (chatTile.width + spacing),
        y: safeArea.top + row * (chatTile.height + spacing)
      }
    }))
  }, [])

  // Load chat tiles from current workspace
  useEffect(() => {
    // Reset initialization flag when workspace changes
    isInitializedRef.current = false
    
    if (currentWorkspace && currentWorkspace.chatTiles.length > 0 && !isInitializedRef.current) {
      setChatTiles(currentWorkspace.chatTiles)
      isInitializedRef.current = true
      // Snap any off-screen tiles back into view after initial render
      setTimeout(() => bringTilesIntoView(), 0)
    } else if (currentWorkspace && !isInitializedRef.current) {
      // Initialize with no chat tiles for new workspaces
      setChatTiles([])
      isInitializedRef.current = true
    }
  }, [currentWorkspace?.id, getSafeSpawnPosition, bringTilesIntoView])

  // Debounced save chat tiles to current workspace
  const saveChatTilesDebounced = useCallback((chatTilesToSave: ChatTileType[]) => {
    if (chatTileUpdateTimeoutRef.current) {
      clearTimeout(chatTileUpdateTimeoutRef.current)
    }
    
    chatTileUpdateTimeoutRef.current = setTimeout(() => {
      if (currentWorkspace?.id && chatTilesToSave.length > 0) {
        updateCurrentWorkspaceDebounced({ chatTiles: chatTilesToSave })
      }
    }, 300) // 300ms debounce
  }, [currentWorkspace?.id, updateCurrentWorkspaceDebounced])

  // Save chat tiles to current workspace whenever they change
  useEffect(() => {
    if (currentWorkspace?.id && chatTiles.length > 0 && isInitializedRef.current) {
      // Prevent infinite loop by checking if the data actually changed
      const newChatTilesString = JSON.stringify(chatTiles)
      
      // Only update if the chat tiles actually changed
      if (prevChatTilesRef.current !== newChatTilesString) {
        prevChatTilesRef.current = newChatTilesString
        saveChatTilesDebounced(chatTiles)
      }
    }
  }, [chatTiles, currentWorkspace?.id, saveChatTilesDebounced])

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (chatTileUpdateTimeoutRef.current) {
        clearTimeout(chatTileUpdateTimeoutRef.current)
      }
    }
  }, [])

  const updateChatTile = (id: string, updates: Partial<ChatTileType>) => {
    setChatTiles(prevChatTiles =>
      prevChatTiles.map(chatTile =>
        chatTile.id === id ? { ...chatTile, ...updates, updatedAt: new Date() } : chatTile
      )
    )
  }

  const removeChatTile = (id: string) => {
    setChatTiles(prevChatTiles => prevChatTiles.filter(chatTile => chatTile.id !== id))
  }

  const bringTileToFront = (id: string) => {
    // Bring tile to front by updating its timestamp
    updateChatTile(id, { updatedAt: new Date() })
    
    // Highlight the tile briefly
    setHighlightedTileId(id)
    setTimeout(() => setHighlightedTileId(null), 1500)
  }

  const addChatTile = (chatTile: Omit<ChatTileType, 'id' | 'createdAt' | 'updatedAt'>) => {
    const spawnPos = getSafeSpawnPosition()
    const now = new Date()
    const newChatTile: ChatTileType = {
      ...chatTile,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      x: chatTile.x || spawnPos.x,
      y: chatTile.y || spawnPos.y,
      closed: false,
      createdAt: now,
      updatedAt: now
    }
    
    setChatTiles(prevChatTiles => {
      const newChatTiles = [...prevChatTiles, newChatTile]
      console.log('Chat tiles after adding:', newChatTiles)
      return newChatTiles
    })
    
    // Bring new chat tile to front and highlight it with smooth animation
    setTimeout(() => {
      bringTileToFront(newChatTile.id)
    }, 100)
    
    return newChatTile.id
  }

  const addNewChat = (prompt: string) => {
    const title = prompt?.trim() || 'New Chat'
    return addChatTile({
      title,
      x: 0,
      y: 0,
      width: 360,
      height: 480,
      collapsed: false,
      closed: false,
      messages: [],
      isStreaming: false,
      pinned: false
    })
  }

  const reopenChat = (tileId: string) => {
    const spawnPos = getSafeSpawnPosition()
    updateChatTile(tileId, { closed: false, collapsed: false, x: spawnPos.x, y: spawnPos.y })
    bringTileToFront(tileId)
  }

  // Jump to a specific chat tile
  const jumpToTile = useCallback((tileId: string) => {
    const chatTile = chatTiles.find(t => t.id === tileId)
    if (chatTile && canvasRef.current) {
      // Scroll canvas to chat tile position
      canvasRef.current.scrollTo({
        left: Math.max(0, chatTile.x - 100),
        top: Math.max(0, chatTile.y - 100),
        behavior: 'smooth'
      })
      
      // Highlight the chat tile
      setHighlightedTileId(tileId)
      setTimeout(() => setHighlightedTileId(null), 2000)
    }
  }, [chatTiles])

  

  // Snap off-screen tiles into view on first load
  useEffect(() => {
    if (isInitializedRef.current) {
      bringTilesIntoView()
    }
  }, [isInitializedRef.current, bringTilesIntoView])

  // Get current chat tile count
  const getTileCount = useCallback(() => chatTiles.filter(t => !t.closed).length, [chatTiles])

  const handleStreamEvent = async (event: { type: string; text: string }) => {
    console.log('Handling stream event:', event.type, event.text)
    
    // Since we're now handling structured responses within the originating chat,
    // we don't need to create separate tiles for plan, log, and output
    // The structured content is now appended as messages in the same chat tile
    
    if (event.type === 'structured_response') {
      console.log('Received structured response, content will be handled by the chat tile')
      // The structured response is handled by the chat tile component
      // No need to create additional tiles
    }
  }

  const handleSingleEvent = async (event: { type: string; text: string }) => {
    console.log('Canvas received event:', event)
    
    // Set a new run ID if this is the first event
    if (!currentRunId.current) {
      currentRunId.current = Date.now().toString()
      isStreaming.current = true
      onStreamStart?.()
    }
    
    await handleStreamEvent(event)
  }

  const startStream = async (prompt: string) => {
    // This method is no longer used since workspace handles streaming
    // and structured responses are now appended as messages within the originating chat
    console.log('startStream called but streaming is handled by workspace')
    
    // Reset any existing run tracking
    currentRunId.current = ''
    isStreaming.current = false
  }

  const killStream = () => {
    // Set all streaming chat tiles to not streaming
    setChatTiles(prevChatTiles =>
      prevChatTiles.map(chatTile => {
        if (chatTile.isStreaming) {
          return { 
            ...chatTile, 
            isStreaming: false
          }
        }
        return chatTile
      })
    )
    
    // Reset run tracking
    currentRunId.current = ''
    isStreaming.current = false
    
    // Notify parent that streaming has ended
    onStreamEnd?.()
  }

  // Expose methods to parent component
  React.useImperativeHandle(ref, () => ({
    startStream,
    killStream,
    handleSingleEvent,
    jumpToTile,
    bringTilesIntoView,
    getTileCount,
    addNewChat,
    reopenChat
  }))

  return (
    <div 
      ref={canvasRef}
      className={`relative w-full h-full ${className}`}
      style={{ 
        minHeight: '100vh',
        position: 'relative'
      }}
    >
      {/* Chat Tile Management Controls */}
      <div className="fixed bottom-8 left-8 z-40 flex items-center gap-2">
        <button
          onClick={bringTilesIntoView}
          className="w-10 h-10 bg-white/10 backdrop-blur-md border border-white/20 rounded-lg hover:bg-white/20 transition-all duration-200 flex items-center justify-center"
          title="Bring all chat tiles into view"
        >
          <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-1.447-.894L15 4m0 13V4m0 0L9 7" />
          </svg>
        </button>
        <button
          onClick={() => setMinimapExpanded(v => !v)}
          className="w-10 h-10 bg-white/10 backdrop-blur-md border border-white/20 rounded-lg hover:bg-white/20 transition-all duration-200 flex items-center justify-center"
          title={minimapExpanded ? 'Collapse minimap' : 'Expand minimap'}
        >
          <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4h7v7H4V4zm9 0h7v7h-7V4zM4 13h7v7H4v-7zm9 7v-7h7v7h-7z" />
          </svg>
        </button>
      </div>

      {/* Chat Tiles Container */}
      <div className="relative w-full h-full" style={{ minHeight: '100vh' }}>
        {chatTiles
          .filter(chatTile => !chatTile.closed)
          .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
          .map((chatTile, index) => {
            console.log('Rendering chat tile:', chatTile, 'at position:', { x: chatTile.x, y: chatTile.y })
            return (
              <ChatTile
                key={chatTile.id}
                chatTile={chatTile}
                index={index}
                onUpdate={(updates) => {
                  console.log('Chat tile updated:', updates)
                  updateChatTile(chatTile.id, updates)
                  // Bring tile to front when updated
                  if (updates.x !== undefined || updates.y !== undefined) {
                    bringTileToFront(chatTile.id)
                  }
                }}
                onClose={() => updateChatTile(chatTile.id, { closed: true, collapsed: true })}
                onAddToFocus={onAddToFocus || (() => {})}
                onFocus={() => bringTileToFront(chatTile.id)}
                isHighlighted={highlightedTileId === chatTile.id}
              />
            )
          })}
      </div>

      {/* Chat Tile Minimap */}
      <ChatTileMinimap
        chatTiles={chatTiles}
        canvasViewport={canvasViewport}
        onTileClick={jumpToTile}
        expanded={minimapExpanded}
      />
    </div>
  )
})

Canvas.displayName = 'Canvas'

export default Canvas 