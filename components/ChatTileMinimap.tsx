'use client'

import React from 'react'
import { ChatTile } from './WorkspaceContext'

interface ChatTileMinimapProps {
  chatTiles: ChatTile[]
  canvasViewport: { width: number; height: number }
  onTileClick: (tileId: string) => void
  expanded?: boolean
}

const ChatTileMinimap: React.FC<ChatTileMinimapProps> = ({
  chatTiles,
  canvasViewport,
  onTileClick,
  expanded = false
}) => {
  const visibleTiles = chatTiles.filter(t => !t.closed)
  if (visibleTiles.length === 0) return null

  const minimapScale = expanded ? 0.3 : 0.15
  const minimapSize = expanded ? 300 : 200

  const getMinimapPosition = (tile: ChatTile) => {
    const x = (tile.x / canvasViewport.width) * minimapSize * minimapScale
    const y = (tile.y / canvasViewport.height) * minimapSize * minimapScale
    return { x, y }
  }

  const getMinimapSize = (tile: ChatTile) => {
    const width = (tile.width / canvasViewport.width) * minimapSize * minimapScale
    const height = (tile.height / canvasViewport.height) * minimapSize * minimapScale
    return { width: Math.max(width, 4), height: Math.max(height, 4) }
  }

  const getTileColor = (tile: ChatTile) => {
    if (tile.pinned) return 'bg-yellow-400'
    if (tile.isStreaming) return 'bg-purple-400'
    if (tile.collapsed) return 'bg-gray-400'
    return 'bg-blue-400'
  }

  return (
    <div className="fixed bottom-6 left-6 z-40">
      <div className="relative">
        {/* Minimap Container */}
        <div 
          className="bg-black/20 backdrop-blur-md border border-white/20 rounded-lg p-2"
          style={{ width: minimapSize, height: minimapSize }}
        >
          {/* Canvas Boundary */}
          <div 
            className="absolute border border-white/30 rounded"
            style={{
              width: minimapSize * minimapScale,
              height: minimapSize * minimapScale,
              top: 0,
              left: 0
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
                onClick={() => onTileClick(tile.id)}
                className={`absolute ${color} hover:scale-110 transition-transform duration-200 cursor-pointer rounded-sm shadow-sm`}
                style={{
                  left: position.x,
                  top: position.y,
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
          {visibleTiles.length} chat{visibleTiles.length !== 1 ? 's' : ''}
        </div>
      </div>
    </div>
  )
}

export default ChatTileMinimap 