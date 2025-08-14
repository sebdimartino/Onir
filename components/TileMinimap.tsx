import React from 'react'
import { TileData } from './Canvas'

interface TileMinimapProps {
  tiles: TileData[]
  canvasViewport: { width: number; height: number }
  onTileClick: (tileId: string) => void
  className?: string
}

const TileMinimap: React.FC<TileMinimapProps> = ({ 
  tiles, 
  canvasViewport, 
  onTileClick, 
  className = '' 
}) => {
  if (tiles.length === 0) return null

  // Calculate minimap dimensions and scale
  const minimapSize = 200
  const scale = Math.min(minimapSize / canvasViewport.width, minimapSize / canvasViewport.height)
  
  // Find the bounds of all tiles
  const bounds = tiles.reduce((acc, tile) => ({
    minX: Math.min(acc.minX, tile.x),
    minY: Math.min(acc.minY, tile.y),
    maxX: Math.max(acc.maxX, tile.x + tile.width),
    maxY: Math.max(acc.maxY, tile.y + tile.height)
  }), { minX: 0, minY: 0, maxX: canvasViewport.width, maxY: canvasViewport.height })

  // Calculate offset to center tiles in minimap
  const offsetX = (minimapSize - (bounds.maxX - bounds.minX) * scale) / 2
  const offsetY = (minimapSize - (bounds.maxY - bounds.minY) * scale) / 2

  return (
    <div className={`fixed bottom-8 left-8 z-40 ${className}`}>
      <div className="bg-gray-800/90 backdrop-blur-md border border-white/20 rounded-lg p-3 shadow-lg">
        <div className="text-xs text-white mb-2 font-medium">Tile Map</div>
        <div 
          className="relative bg-gray-900/50 border border-white/10 rounded"
          style={{ width: minimapSize, height: minimapSize }}
        >
          {/* Canvas bounds indicator */}
          <div 
            className="absolute border border-white/20 bg-white/5"
            style={{
              left: offsetX,
              top: offsetY,
              width: (bounds.maxX - bounds.minX) * scale,
              height: (bounds.maxY - bounds.minY) * scale
            }}
          />
          
          {/* Tile markers */}
          {tiles.map((tile) => {
            const markerX = offsetX + (tile.x - bounds.minX) * scale
            const markerY = offsetY + (tile.y - bounds.minY) * scale
            const markerSize = Math.max(4, Math.min(8, Math.min(tile.width, tile.height) * scale * 0.1))
            
            return (
              <button
                key={tile.id}
                onClick={() => onTileClick(tile.id)}
                className={`absolute rounded-full border-2 border-white transition-all duration-200 hover:scale-125 ${
                  tile.status === 'running' ? 'bg-blue-400' :
                  tile.status === 'thinking' ? 'bg-purple-400' :
                  tile.status === 'needs_input' ? 'bg-yellow-400' :
                  'bg-gray-400'
                }`}
                style={{
                  left: markerX,
                  top: markerY,
                  width: markerSize,
                  height: markerSize,
                  transform: 'translate(-50%, -50%)'
                }}
                title={`${tile.title} (${tile.status})`}
              />
            )
          })}
        </div>
        <div className="text-xs text-gray-400 mt-2 text-center">
          {tiles.length} tiles
        </div>
      </div>
    </div>
  )
}

export default TileMinimap 