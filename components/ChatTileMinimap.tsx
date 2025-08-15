'use client'

import React, { useState, useRef, useCallback } from 'react'
import { ChatTile } from './WorkspaceContext'

interface CanvasTransform {
  panX: number
  panY: number
  scale: number
}

interface ChatTileMinimapProps {
  chatTiles: ChatTile[]
  canvasViewport: { width: number; height: number }
  transform: CanvasTransform
  onTileClick: (tileId: string) => void
  onPanChange: (panX: number, panY: number) => void
  expanded?: boolean
}

const ChatTileMinimap: React.FC<ChatTileMinimapProps> = ({
  chatTiles,
  canvasViewport,
  transform,
  onTileClick,
  onPanChange,
  expanded = false
}) => {
  // All hooks must be called at the top level, before any conditional returns
  const [isDragging, setIsDragging] = useState(false)
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 })
  const minimapRef = useRef<HTMLDivElement>(null)
  
  const visibleTiles = chatTiles.filter(t => !t.closed)
  
  // Helper functions that will be used in callbacks
  const minimapScale = expanded ? 0.3 : 0.15
  const minimapSize = expanded ? 300 : 200

  // Calculate world bounds
  const getWorldBounds = () => {
    if (visibleTiles.length === 0) {
      return { minX: 0, minY: 0, maxX: 1000, maxY: 1000 }
    }
    
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
    
    visibleTiles.forEach(tile => {
      minX = Math.min(minX, tile.x)
      minY = Math.min(minY, tile.y)
      maxX = Math.max(maxX, tile.x + tile.width)
      maxY = Math.max(maxY, tile.y + tile.height)
    })
    
    // Add padding
    const padding = 200
    return {
      minX: minX - padding,
      minY: minY - padding,
      maxX: maxX + padding,
      maxY: maxY + padding
    }
  }

  const worldBounds = getWorldBounds()
  const worldWidth = worldBounds.maxX - worldBounds.minX
  const worldHeight = worldBounds.maxY - worldBounds.minY

  // Convert world coordinates to minimap coordinates
  const worldToMinimap = (worldX: number, worldY: number) => {
    const minimapX = ((worldX - worldBounds.minX) / worldWidth) * minimapSize * minimapScale
    const minimapY = ((worldY - worldBounds.minY) / worldHeight) * minimapSize * minimapScale
    return { x: minimapX, y: minimapY }
  }

  // Convert minimap coordinates to world coordinates
  const minimapToWorld = (minimapX: number, minimapY: number) => {
    const worldX = (minimapX / (minimapSize * minimapScale)) * worldWidth + worldBounds.minX
    const worldY = (minimapY / (minimapSize * minimapScale)) * worldHeight + worldBounds.minY
    return { x: worldX, y: worldY }
  }

  // Get minimap position for a tile
  const getMinimapPosition = (tile: ChatTile) => {
    return worldToMinimap(tile.x, tile.y)
  }

  // Get minimap size for a tile
  const getMinimapSize = (tile: ChatTile) => {
    const width = (tile.width / worldWidth) * minimapSize * minimapScale
    const height = (tile.height / worldHeight) * minimapSize * minimapScale
    return { width: Math.max(width, 4), height: Math.max(height, 4) }
  }

  // Get current viewport indicator position and size
  const getViewportIndicator = () => {
    const viewportCenterX = canvasViewport.width / 2
    const viewportCenterY = canvasViewport.height / 2
    
    // Convert viewport center to world coordinates
    const worldCenterX = (viewportCenterX - transform.panX) / transform.scale
    const worldCenterY = (viewportCenterY - transform.panY) / transform.scale
    
    // Convert to minimap coordinates
    const minimapCenter = worldToMinimap(worldCenterX, worldCenterY)
    
    // Calculate viewport size in minimap coordinates
    const viewportWidth = (canvasViewport.width / transform.scale) / worldWidth * minimapSize * minimapScale
    const viewportHeight = (canvasViewport.height / transform.scale) / worldHeight * minimapSize * minimapScale
    
    return {
      x: minimapCenter.x - viewportWidth / 2,
      y: minimapCenter.y - viewportHeight / 2,
      width: viewportWidth,
      height: viewportHeight
    }
  }

  const getTileColor = (tile: ChatTile) => {
    if (tile.pinned) return 'bg-yellow-400'
    if (tile.isStreaming) return 'bg-purple-400'
    if (tile.collapsed) return 'bg-gray-400'
    return 'bg-blue-400'
  }
  
  // Handle minimap click/drag for navigation
  const handleMinimapMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault()
    setIsDragging(true)
    setDragStart({ x: e.clientX, y: e.clientY })
  }, [])

  const handleMinimapMouseMove = useCallback((e: React.MouseEvent) => {
    if (!isDragging || !minimapRef.current) return
    
    const rect = minimapRef.current.getBoundingClientRect()
    const minimapX = e.clientX - rect.left
    const minimapY = e.clientY - rect.top
    
    // Convert minimap coordinates to world coordinates
    const worldPos = minimapToWorld(minimapX, minimapY)
    
    // Calculate new pan to center the world position in the viewport
    const newPanX = (canvasViewport.width / 2) - (worldPos.x * transform.scale)
    const newPanY = (canvasViewport.height / 2) - (worldPos.y * transform.scale)
    
    onPanChange(newPanX, newPanY)
  }, [isDragging, canvasViewport, transform.scale, onPanChange])

  const handleMinimapMouseUp = useCallback(() => {
    setIsDragging(false)
  }, [])
  
  // Early return after all hooks have been called
  if (visibleTiles.length === 0) return null

  const viewportIndicator = getViewportIndicator()

  return (
    <div className="fixed bottom-6 left-6 z-40">
      <div className="relative">
        {/* Minimap Container */}
        <div 
          ref={minimapRef}
          className="bg-black/20 backdrop-blur-md border border-white/20 rounded-lg p-2 cursor-crosshair"
          style={{ width: minimapSize, height: minimapSize }}
          onMouseDown={handleMinimapMouseDown}
          onMouseMove={handleMinimapMouseMove}
          onMouseUp={handleMinimapMouseUp}
          onMouseLeave={handleMinimapMouseUp}
        >
          {/* World Boundary */}
          <div 
            className="absolute border border-white/30 rounded"
            style={{
              width: minimapSize * minimapScale,
              height: minimapSize * minimapScale,
              top: 0,
              left: 0
            }}
          />
          
          {/* Current Viewport Indicator */}
          <div 
            className="absolute border-2 border-blue-400 bg-blue-400/20 rounded"
            style={{
              left: Math.max(0, Math.min(minimapSize * minimapScale - viewportIndicator.width, viewportIndicator.x)),
              top: Math.max(0, Math.min(minimapSize * minimapScale - viewportIndicator.height, viewportIndicator.y)),
              width: Math.min(viewportIndicator.width, minimapSize * minimapScale),
              height: Math.min(viewportIndicator.height, minimapSize * minimapScale)
            }}
          />
          
          {/* Chat Tile Markers */}
          {visibleTiles.map((tile) => {
            const position = getMinimapPosition(tile)
            const size = getMinimapSize(tile)
            const color = getTileColor(tile)
            
            return (
              <button
                key={tile.id}
                onClick={(e) => {
                  e.stopPropagation()
                  onTileClick(tile.id)
                }}
                className={`absolute ${color} hover:scale-110 transition-transform duration-200 cursor-pointer rounded-sm shadow-sm`}
                style={{
                  left: Math.max(0, Math.min(minimapSize * minimapScale - size.width, position.x)),
                  top: Math.max(0, Math.min(minimapSize * minimapScale - size.height, position.y)),
                  width: size.width,
                  height: size.height,
                  minWidth: 4,
                  minHeight: 4
                }}
                title={`${tile.title}${tile.pinned ? ' (Pinned)' : ''}${tile.isStreaming ? ' (Streaming)' : ''}`}
              />
            )
          })}
        </div>
        
        {/* Minimap Label */}
        <div className="absolute -top-6 left-0 text-xs text-white/70 bg-black/20 px-2 py-1 rounded">
          {visibleTiles.length} chat{visibleTiles.length !== 1 ? 's' : ''} • {Math.round(transform.scale * 100)}%
        </div>
      </div>
    </div>
  )
}

export default ChatTileMinimap 