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

interface CanvasTransform {
  panX: number
  panY: number
  scale: number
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
  zoomToFit: () => void;
  resetView: () => void;
  bringIntoView: (tileId: string, flashHighlight?: boolean) => void;
  centerView: () => void;
}, CanvasProps>(({ className = '', onStreamStart, onStreamEnd, onAddToFocus }, ref) => {
  const { currentWorkspace, updateCurrentWorkspace, updateCurrentWorkspaceDebounced } = useWorkspace()
  const [chatTiles, setChatTiles] = useState<ChatTileType[]>([])
  const [highlightedTileId, setHighlightedTileId] = useState<string | null>(null)
  const [canvasViewport, setCanvasViewport] = useState({ width: 0, height: 0 })
  const [minimapExpanded, setMinimapExpanded] = useState(false)
  
  // Canvas transform state
  const [transform, setTransform] = useState<CanvasTransform>({ panX: 0, panY: 0, scale: 1 })
  const [isDragging, setIsDragging] = useState(false)
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 })
  const [lastPanPoint, setLastPanPoint] = useState({ x: 0, y: 0 })
  const [spacePressed, setSpacePressed] = useState(false)
  
  // Touch state for pinch-to-zoom
  const [touchStart, setTouchStart] = useState<{ x: number; y: number; distance: number } | null>(null)
  const [lastTouchDistance, setLastTouchDistance] = useState<number>(0)
  
  // Help overlay state
  const [showHelp, setShowHelp] = useState(false)
  
  // Close help overlay when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (showHelp && !(e.target as Element).closest('.help-overlay')) {
        setShowHelp(false)
      }
    }

    if (showHelp) {
      document.addEventListener('mousedown', handleClickOutside)
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [showHelp])
  
  const canvasRef = useRef<HTMLDivElement>(null)
  const worldContainerRef = useRef<HTMLDivElement>(null)
  const isInitializedRef = useRef(false)
  const prevChatTilesRef = useRef<string>('')
  const chatTileUpdateTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const transformUpdateTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const animationFrameRef = useRef<number>()

  const currentRunId = useRef<string>('')
  const isStreaming = useRef<boolean>(false)

  // Constants
  const MIN_SCALE = 0.25
  const MAX_SCALE = 2.0
  const ANIMATION_DURATION = 250 // ms
  const SAFE_INSET_RIGHT = 320 // Width of chat drawer + margin
  const SAFE_INSET_BOTTOM = 120 // Height of bottom command bar + margin

  // Calculate safe spawn position that avoids UI elements
  const getSafeSpawnPosition = useCallback(() => {
    if (!worldContainerRef.current) return { x: 0, y: 0 }
    
    // Convert viewport center to world coordinates
    const viewportCenterX = canvasViewport.width / 2
    const viewportCenterY = canvasViewport.height / 2
    const worldCenterX = (viewportCenterX - transform.panX) / transform.scale
    const worldCenterY = (viewportCenterY - transform.panY) / transform.scale
    
    // Add some randomness to prevent perfect overlap
    const randomOffsetX = (Math.random() - 0.5) * 100
    const randomOffsetY = (Math.random() - 0.5) * 60
    
    // Ensure the spawn position is within the current viewport
    const tileWidth = 350
    const tileHeight = 250
    const viewportLeft = -transform.panX / transform.scale
    const viewportTop = -transform.panY / transform.scale
    const viewportRight = (canvasViewport.width - transform.panX) / transform.scale
    const viewportBottom = (canvasViewport.height - transform.panY) / transform.scale
    
    const adjustedX = Math.max(viewportLeft + 50, Math.min(viewportRight - tileWidth - 50, worldCenterX + randomOffsetX))
    const adjustedY = Math.max(viewportTop + 50, Math.min(viewportBottom - tileHeight - 50, worldCenterY + randomOffsetY))
    
    return {
      x: adjustedX,
      y: adjustedY
    }
  }, [canvasViewport, transform])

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

  // Load canvas transform from current workspace
  useEffect(() => {
    if (currentWorkspace?.canvasTransform) {
      setTransform(currentWorkspace.canvasTransform)
    }
  }, [currentWorkspace?.canvasTransform])

  // Debounced save transform to current workspace
  const saveTransformDebounced = useCallback((newTransform: CanvasTransform) => {
    if (transformUpdateTimeoutRef.current) {
      clearTimeout(transformUpdateTimeoutRef.current)
    }
    
    transformUpdateTimeoutRef.current = setTimeout(() => {
      if (currentWorkspace?.id) {
        updateCurrentWorkspaceDebounced({ canvasTransform: newTransform })
      }
    }, 300) // 300ms debounce
  }, [currentWorkspace?.id, updateCurrentWorkspaceDebounced])

  // Save transform to current workspace whenever it changes
  useEffect(() => {
    if (currentWorkspace?.id) {
      saveTransformDebounced(transform)
    }
  }, [transform, currentWorkspace?.id, saveTransformDebounced])

  // Cleanup timeouts on unmount
  useEffect(() => {
    return () => {
      if (chatTileUpdateTimeoutRef.current) {
        clearTimeout(chatTileUpdateTimeoutRef.current)
      }
      if (transformUpdateTimeoutRef.current) {
        clearTimeout(transformUpdateTimeoutRef.current)
      }
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current)
      }
    }
  }, [])

  // Handle wheel zoom (centered on cursor)
  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault()
    
    const rect = canvasRef.current?.getBoundingClientRect()
    if (!rect) return
    
    const mouseX = e.clientX - rect.left
    const mouseY = e.clientY - rect.top
    
    // Calculate zoom factor
    const zoomFactor = e.deltaY > 0 ? 0.9 : 1.1
    const newScale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, transform.scale * zoomFactor))
    
    if (newScale !== transform.scale) {
      // Calculate new pan to keep mouse position fixed
      const scaleRatio = newScale / transform.scale
      const newPanX = mouseX - (mouseX - transform.panX) * scaleRatio
      const newPanY = mouseY - (mouseY - transform.panY) * scaleRatio
      
      setTransform({
        panX: newPanX,
        panY: newPanY,
        scale: newScale
      })
    }
  }, [transform])

  // Handle mouse down for panning
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (e.button === 1 || (e.button === 0 && spacePressed)) { // Middle mouse or left + space
      e.preventDefault()
      setIsDragging(true)
      setDragStart({ x: e.clientX, y: e.clientY })
      setLastPanPoint({ x: transform.panX, y: transform.panY })
    }
  }, [transform, spacePressed])

  // Throttled transform update for performance
  const throttledSetTransform = useCallback((newTransform: CanvasTransform) => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current)
    }
    
    animationFrameRef.current = requestAnimationFrame(() => {
      setTransform(newTransform)
    })
  }, [])

  // Handle mouse move for panning with throttling
  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (isDragging) {
      const deltaX = e.clientX - dragStart.x
      const deltaY = e.clientY - dragStart.y
      
      const newTransform = {
        ...transform,
        panX: lastPanPoint.x + deltaX,
        panY: lastPanPoint.y + deltaY
      }
      
      throttledSetTransform(newTransform)
    }
  }, [isDragging, dragStart, lastPanPoint, transform, throttledSetTransform])

  // Handle mouse up
  const handleMouseUp = useCallback(() => {
    setIsDragging(false)
  }, [])

  // Calculate distance between two touch points
  const getTouchDistance = (touches: React.TouchList) => {
    if (touches.length < 2) return 0
    const dx = touches[0].clientX - touches[1].clientX
    const dy = touches[0].clientY - touches[1].clientY
    return Math.sqrt(dx * dx + dy * dy)
  }

  // Calculate center point between two touch points
  const getTouchCenter = (touches: React.TouchList) => {
    if (touches.length < 2) return { x: 0, y: 0 }
    const x = (touches[0].clientX + touches[1].clientX) / 2
    const y = (touches[0].clientY + touches[1].clientY) / 2
    return { x, y }
  }

  // Handle touch start
  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    e.preventDefault()
    
    if (e.touches.length === 2) {
      // Two finger touch - start pinch-to-zoom
      const distance = getTouchDistance(e.touches)
      const center = getTouchCenter(e.touches)
      
      setTouchStart({
        x: center.x,
        y: center.y,
        distance
      })
      setLastTouchDistance(distance)
    } else if (e.touches.length === 1) {
      // Single finger touch - start panning
      const touch = e.touches[0]
      setIsDragging(true)
      setDragStart({ x: touch.clientX, y: touch.clientY })
      setLastPanPoint({ x: transform.panX, y: transform.panY })
    }
  }, [transform])

  // Handle touch move
  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    e.preventDefault()
    
    if (e.touches.length === 2 && touchStart) {
      // Two finger touch - handle pinch-to-zoom
      const distance = getTouchDistance(e.touches)
      const center = getTouchCenter(e.touches)
      
      if (lastTouchDistance > 0) {
        const scaleFactor = distance / lastTouchDistance
        const newScale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, transform.scale * scaleFactor))
        
        if (newScale !== transform.scale) {
          // Calculate new pan to keep center point fixed
          const rect = canvasRef.current?.getBoundingClientRect()
          if (rect) {
            const mouseX = center.x - rect.left
            const mouseY = center.y - rect.top
            const scaleRatio = newScale / transform.scale
            const newPanX = mouseX - (mouseX - transform.panX) * scaleRatio
            const newPanY = mouseY - (mouseY - transform.panY) * scaleRatio
            
            setTransform({
              panX: newPanX,
              panY: newPanY,
              scale: newScale
            })
          }
        }
      }
      
      setLastTouchDistance(distance)
    } else if (e.touches.length === 1 && isDragging) {
      // Single finger touch - handle panning
      const touch = e.touches[0]
      const deltaX = touch.clientX - dragStart.x
      const deltaY = touch.clientY - dragStart.y
      
      const newTransform = {
        ...transform,
        panX: lastPanPoint.x + deltaX,
        panY: lastPanPoint.y + deltaY
      }
      
      throttledSetTransform(newTransform)
    }
  }, [touchStart, lastTouchDistance, transform, isDragging, dragStart, lastPanPoint, throttledSetTransform])

  // Handle touch end
  const handleTouchEnd = useCallback((e: React.TouchEvent) => {
    e.preventDefault()
    
    if (e.touches.length === 0) {
      // All touches ended
      setIsDragging(false)
      setTouchStart(null)
      setLastTouchDistance(0)
    } else if (e.touches.length === 1) {
      // One finger lifted, switch to panning mode
      setTouchStart(null)
      setLastTouchDistance(0)
      
      const touch = e.touches[0]
      setIsDragging(true)
      setDragStart({ x: touch.clientX, y: touch.clientY })
      setLastPanPoint({ x: transform.panX, y: transform.panY })
    }
  }, [transform])

  // Animate smoothly to a specific transform
  const animateToTransform = useCallback((targetTransform: CanvasTransform, duration: number = 300) => {
    const startTransform = { ...transform }
    const startTime = Date.now()
    
    const animate = () => {
      const elapsed = Date.now() - startTime
      const progress = Math.min(elapsed / duration, 1)
      
      // Easing function (ease-out)
      const easeProgress = 1 - Math.pow(1 - progress, 3)
      
      const newTransform = {
        panX: startTransform.panX + (targetTransform.panX - startTransform.panX) * easeProgress,
        panY: startTransform.panY + (targetTransform.panY - startTransform.panY) * easeProgress,
        scale: startTransform.scale + (targetTransform.scale - startTransform.scale) * easeProgress
      }
      
      setTransform(newTransform)
      
      if (progress < 1) {
        requestAnimationFrame(animate)
      }
    }
    
    requestAnimationFrame(animate)
  }, [transform])

  // Center view on current workspace
  const centerView = useCallback(() => {
    const targetTransform = {
      panX: 0,
      panY: 0,
      scale: 1
    }
    animateToTransform(targetTransform, 300)
  }, [animateToTransform])

  // Enhanced reset view with smooth animation
  const resetView = useCallback(() => {
    centerView()
  }, [centerView])

  // Enhanced zoom to fit with smooth animation
  const zoomToFit = useCallback(() => {
    const visibleTiles = chatTiles.filter(t => !t.closed)
    if (visibleTiles.length === 0) return
    
    // Calculate bounds of all visible tiles
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
    
    visibleTiles.forEach(tile => {
      minX = Math.min(minX, tile.x)
      minY = Math.min(minY, tile.y)
      maxX = Math.max(maxX, tile.x + tile.width)
      maxY = Math.max(maxY, tile.y + tile.height)
    })
    
    // Add padding
    const padding = 100
    minX -= padding
    minY -= padding
    maxX += padding
    maxY += padding
    
    const tileWidth = maxX - minX
    const tileHeight = maxY - minY
    
    // Calculate scale to fit tiles in viewport
    const scaleX = (canvasViewport.width - SAFE_INSET_RIGHT) / tileWidth
    const scaleY = (canvasViewport.height - SAFE_INSET_BOTTOM) / tileHeight
    const newScale = Math.min(scaleX, scaleY, MAX_SCALE)
    
    // Calculate pan to center tiles
    const newPanX = (canvasViewport.width - tileWidth * newScale) / 2 - minX * newScale
    const newPanY = (canvasViewport.height - tileHeight * newScale) / 2 - minY * newScale
    
    const targetTransform = {
      panX: newPanX,
      panY: newPanY,
      scale: newScale
    }
    
    animateToTransform(targetTransform, 500)
  }, [chatTiles, canvasViewport, animateToTransform])

  // Bring a specific tile into view with flash highlight
  const bringIntoView = useCallback((tileId: string, flashHighlight: boolean = true) => {
    const chatTile = chatTiles.find(t => t.id === tileId)
    if (chatTile && canvasRef.current) {
      // Calculate world position of the tile
      const tileCenterX = chatTile.x + chatTile.width / 2
      const tileCenterY = chatTile.y + chatTile.height / 2
      
      // Calculate pan to center the tile in the viewport
      const newPanX = (canvasViewport.width / 2) - (tileCenterX * transform.scale)
      const newPanY = (canvasViewport.height / 2) - (tileCenterY * transform.scale)
      
      const targetTransform = {
        panX: newPanX,
        panY: newPanY,
        scale: transform.scale
      }
      
      // Animate to the new position
      animateToTransform(targetTransform, 400)
      
      // Flash highlight if requested
      if (flashHighlight) {
        setHighlightedTileId(tileId)
        setTimeout(() => setHighlightedTileId(null), 2000)
      }
    }
  }, [chatTiles, canvasViewport, transform.scale, animateToTransform])

  // Handle keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      
      if (e.metaKey || e.ctrlKey) {
        switch (e.key) {
          case '=':
          case '+':
            e.preventDefault()
            setTransform(prev => ({
              ...prev,
              scale: Math.min(MAX_SCALE, prev.scale * 1.2)
            }))
            break
          case '-':
            e.preventDefault()
            setTransform(prev => ({
              ...prev,
              scale: Math.max(MIN_SCALE, prev.scale * 0.8)
            }))
            break
          case '0':
            e.preventDefault()
            resetView()
            break
          case '1':
            e.preventDefault()
            setTransform(prev => ({ ...prev, scale: 1 }))
            break
        }
      } else if (e.shiftKey && e.key === '2') {
        e.preventDefault()
        zoomToFit()
      } else if (e.key === ' ') {
        e.preventDefault()
        setSpacePressed(true)
      } else if (e.key === 'Home') {
        e.preventDefault()
        centerView()
      } else if (e.key === '?') {
        e.preventDefault()
        setShowHelp(true)
      }
    }

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === ' ') {
        e.preventDefault()
        setSpacePressed(false)
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    document.addEventListener('keyup', handleKeyUp)
    
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('keyup', handleKeyUp)
    }
  }, [zoomToFit, resetView, centerView])

  // Check if a tile is off-screen
  const isTileOffScreen = useCallback((tile: ChatTileType) => {
    const tileRight = tile.x + tile.width
    const tileBottom = tile.y + tile.height
    
    // Convert viewport bounds to world coordinates
    const viewportLeft = -transform.panX / transform.scale
    const viewportTop = -transform.panY / transform.scale
    const viewportRight = (canvasViewport.width - transform.panX) / transform.scale
    const viewportBottom = (canvasViewport.height - transform.panY) / transform.scale
    
    return tile.x < viewportLeft || tileRight > viewportRight || 
           tile.y < viewportTop || tileBottom > viewportBottom
  }, [transform, canvasViewport])

  // Bring all off-screen chat tiles into view
  const bringTilesIntoView = useCallback(() => {
    if (!worldContainerRef.current) return
    
    const rect = worldContainerRef.current.getBoundingClientRect()
    const worldWidth = rect.width
    const worldHeight = rect.height
    
    // Calculate safe area in world coordinates
    const safeArea = {
      left: 50,
      top: 50,
      right: worldWidth - 370,
      bottom: worldHeight - 170
    }
    
    setChatTiles(prevChatTiles => prevChatTiles.map((chatTile, index) => {
      if (chatTile.closed) return chatTile
      
      const isOffScreen = chatTile.x < safeArea.left || chatTile.x > safeArea.right || 
                         chatTile.y < safeArea.top || chatTile.y > safeArea.bottom
      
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
    isInitializedRef.current = false
    if (currentWorkspace && currentWorkspace.chatTiles.length > 0 && !isInitializedRef.current) {
      setChatTiles(currentWorkspace.chatTiles)
      isInitializedRef.current = true
    } else if (currentWorkspace && !isInitializedRef.current) {
      setChatTiles([])
      isInitializedRef.current = true
    }
  }, [currentWorkspace?.id])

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

  const updateChatTile = (id: string, updates: Partial<ChatTileType>, options: { updateTimestamp?: boolean } = {}) => {
    const { updateTimestamp = true } = options
    setChatTiles(prevChatTiles =>
      prevChatTiles.map(chatTile =>
        chatTile.id === id ? { ...chatTile, ...updates, updatedAt: updateTimestamp ? new Date() : chatTile.updatedAt } : chatTile
      )
    )
  }

  const removeChatTile = (id: string) => {
    setChatTiles(prevChatTiles => prevChatTiles.filter(chatTile => chatTile.id !== chatTile.id))
  }

  const bringTileToFront = (id: string) => {
    // Only update timestamp if the tile isn't already at the front
    const currentTile = chatTiles.find(t => t.id === id)
    if (currentTile) {
      const sortedTiles = [...chatTiles].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      const isAlreadyAtFront = sortedTiles[0]?.id === id
      
      if (!isAlreadyAtFront) {
        updateChatTile(id, { updatedAt: new Date() })
      }
    }
    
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
    bringIntoView(tileId, true)
  }, [bringIntoView])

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
    reopenChat,
    zoomToFit,
    resetView,
    bringIntoView,
    centerView
  }))

  return (
    <div 
      ref={canvasRef}
      className={`relative w-full h-full canvas-container ${className}`}
      style={{ 
        minHeight: '100vh',
        position: 'relative',
        overflow: 'hidden',
        cursor: isDragging ? 'grabbing' : spacePressed ? 'grab' : 'default',
        userSelect: isDragging ? 'none' : 'auto'
      }}
      onWheel={handleWheel}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {/* World Container with Transform */}
      <div
        ref={worldContainerRef}
        className={`absolute inset-0 world-container ${isDragging ? 'dragging' : ''}`}
        style={{
          transform: `translate(${transform.panX}px, ${transform.panY}px) scale(${transform.scale})`,
          transformOrigin: '0 0',
          width: '200000px',
          height: '200000px',
          pointerEvents: 'auto'
        }}
      >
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
                  scale={transform.scale}
                  onUpdate={(updates) => {
                    console.log('Chat tile updated:', updates)
                    const isPositional =
                      Object.prototype.hasOwnProperty.call(updates, 'x') ||
                      Object.prototype.hasOwnProperty.call(updates, 'y') ||
                      Object.prototype.hasOwnProperty.call(updates, 'width') ||
                      Object.prototype.hasOwnProperty.call(updates, 'height')
                    updateChatTile(chatTile.id, updates, { updateTimestamp: !isPositional })
                  }}
                  onClose={() => updateChatTile(chatTile.id, { closed: true, collapsed: true })}
                  onAddToFocus={onAddToFocus || (() => {})}
                  onFocus={() => {
                    // Only bring to front if not already there, to prevent unnecessary re-renders
                    const sortedTiles = [...chatTiles].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
                    const isAlreadyAtFront = sortedTiles[0]?.id === chatTile.id
                    if (!isAlreadyAtFront) {
                      bringTileToFront(chatTile.id)
                    }
                  }}
                  isHighlighted={highlightedTileId === chatTile.id}
                />
              )
            })}
        </div>
      </div>

      {/* Canvas Controls */}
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
          onClick={zoomToFit}
          className="w-10 h-10 bg-white/10 backdrop-blur-md border border-white/20 rounded-lg hover:bg-white/20 transition-all duration-200 flex items-center justify-center"
          title="Zoom to fit all tiles (Shift+2)"
        >
          <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v3m0 0v3m0-3h3m-3 0H7" />
          </svg>
        </button>
        <button
          onClick={centerView}
          className="w-10 h-10 bg-white/10 backdrop-blur-md border border-white/20 rounded-lg hover:bg-white/20 transition-all duration-200 flex items-center justify-center"
          title="Center view (Home)"
        >
          <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
          </svg>
        </button>
        <button
          onClick={resetView}
          className="w-10 h-10 bg-white/10 backdrop-blur-md border border-white/20 rounded-lg hover:bg-white/20 transition-all duration-200 flex items-center justify-center"
          title="Reset view (Ctrl+0)"
        >
          <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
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
        <button
          onClick={() => setShowHelp(v => !v)}
          className="w-10 h-10 bg-white/10 backdrop-blur-md border border-white/20 rounded-lg hover:bg-white/20 transition-all duration-200 flex items-center justify-center"
          title="Show help (?)"
        >
          <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </button>
      </div>

      {/* Help Overlay */}
      {showHelp && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 help-overlay">
          <div className="bg-gray-800/95 backdrop-blur-xl border border-white/20 rounded-xl shadow-2xl max-w-2xl w-full max-h-[80vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-semibold text-white">Canvas Navigation Help</h2>
                <button
                  onClick={() => setShowHelp(false)}
                  className="text-gray-400 hover:text-white transition-colors duration-200"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              
              <div className="space-y-6">
                <div>
                  <h3 className="text-lg font-medium text-white mb-3">Mouse & Touch</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm text-gray-300">
                    <div>• <strong>Wheel:</strong> Zoom in/out (centered on cursor)</div>
                    <div>• <strong>Space + Drag:</strong> Pan the canvas</div>
                    <div>• <strong>Middle Mouse:</strong> Pan the canvas</div>
                    <div>• <strong>Pinch:</strong> Zoom in/out on touch devices</div>
                    <div>• <strong>Touch Drag:</strong> Pan on touch devices</div>
                  </div>
                </div>
                
                <div>
                  <h3 className="text-lg font-medium text-white mb-3">Keyboard Shortcuts</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm text-gray-300">
                    <div>• <strong>Ctrl/Cmd + +:</strong> Zoom in</div>
                    <div>• <strong>Ctrl/Cmd + -:</strong> Zoom out</div>
                    <div>• <strong>Ctrl/Cmd + 0:</strong> Reset view</div>
                    <div>• <strong>Ctrl/Cmd + 1:</strong> 100% zoom</div>
                    <div>• <strong>Shift + 2:</strong> Zoom to fit all tiles</div>
                    <div>• <strong>Home:</strong> Center view</div>
                    <div>• <strong>Space:</strong> Hold for pan mode</div>
                  </div>
                </div>
                
                <div>
                  <h3 className="text-lg font-medium text-white mb-3">Navigation</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm text-gray-300">
                    <div>• <strong>Minimap:</strong> Click/drag to navigate</div>
                    <div>• <strong>Tile Click:</strong> Jump to tile</div>
                    <div>• <strong>Zoom to Fit:</strong> Fit all tiles in view</div>
                    <div>• <strong>Bring into View:</strong> Snap off-screen tiles</div>
                  </div>
                </div>
                
                <div>
                  <h3 className="text-lg font-medium text-white mb-3">Tips</h3>
                  <div className="text-sm text-gray-300 space-y-2">
                    <div>• New chat tiles spawn at the visual center of your current view</div>
                    <div>• Use the minimap to quickly navigate large workspaces</div>
                    <div>• Hold Space to temporarily enable pan mode</div>
                    <div>• Zoom to fit is great for getting an overview of your workspace</div>
                    <div>• All view changes are automatically saved per workspace</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Zoom Level Indicator */}
      <div className="fixed bottom-8 right-8 z-40 bg-white/10 backdrop-blur-md border border-white/20 rounded-lg px-3 py-2">
        <div className="text-sm text-white">
          {Math.round(transform.scale * 100)}%
        </div>
      </div>

      {/* Pan Mode Indicator */}
      {spacePressed && (
        <div className="fixed top-8 right-8 z-40 bg-blue-500/20 backdrop-blur-md border border-blue-400/50 rounded-lg px-3 py-2">
          <div className="text-sm text-blue-400 flex items-center gap-2">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4" />
            </svg>
            Pan Mode
          </div>
        </div>
      )}

      {/* Viewport Center Indicator */}
      {spacePressed && (
        <div 
          className="fixed z-30 w-4 h-4 border-2 border-blue-400 bg-blue-400/20 rounded-full pointer-events-none"
          style={{
            left: '50%',
            top: '50%',
            transform: 'translate(-50%, -50%)'
          }}
        />
      )}

      {/* Chat Tile Minimap */}
      <ChatTileMinimap
        chatTiles={chatTiles}
        canvasViewport={canvasViewport}
        transform={transform}
        onTileClick={jumpToTile}
        onPanChange={(panX, panY) => setTransform(prev => ({ ...prev, panX, panY }))}
        expanded={minimapExpanded}
      />
    </div>
  )
})

Canvas.displayName = 'Canvas'

export default React.memo(Canvas) 