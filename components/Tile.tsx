import React, { useEffect, useState } from 'react'
import { Rnd } from 'react-rnd'

interface TileProps {
  title: string
  status: 'idle' | 'running' | 'needs_input' | 'thinking'
  children?: React.ReactNode
  x: number
  y: number
  width: number
  height: number
  isHighlighted?: boolean
  onResize?: (width: number, height: number) => void
  onDrag?: (x: number, y: number) => void
  onClose?: () => void
  onAddToFocus?: (content: string) => void
  onFocus?: () => void
}

const Tile: React.FC<TileProps> = ({
  title,
  status,
  children,
  x,
  y,
  width,
  height,
  isHighlighted = false,
  onResize,
  onDrag,
  onClose,
  onAddToFocus,
  onFocus
}) => {
  const [isNew, setIsNew] = useState(true)
  const [zIndex, setZIndex] = useState(10)

  // Pop-in animation for new tiles
  useEffect(() => {
    if (isNew) {
      setIsNew(false)
      // Bring to front when created
      setZIndex(50)
      setTimeout(() => setZIndex(10), 100)
    }
  }, [isNew])

  // Handle focus and bring to front
  const handleFocus = () => {
    setZIndex(50)
    onFocus?.()
    setTimeout(() => setZIndex(10), 2000)
  }

  const getStatusColor = (status: 'idle' | 'running' | 'needs_input' | 'thinking') => {
    switch (status) {
      case 'idle':
        return 'bg-gray-400'
      case 'running':
        return 'bg-blue-400'
      case 'needs_input':
        return 'bg-yellow-400'
      case 'thinking':
        return 'bg-purple-400'
      default:
        return 'bg-gray-400'
    }
  }

  const getStatusAnimation = (status: 'idle' | 'running' | 'needs_input' | 'thinking') => {
    if (status === 'thinking') {
      return 'thinking-pulse'
    }
    return ''
  }

  const getTileClasses = (status: 'idle' | 'running' | 'needs_input' | 'thinking') => {
    const baseClasses = 'w-full h-full bg-white/10 backdrop-blur-md border border-white/20 rounded-xl shadow-lg tile-status-transition tile-backdrop'
    
    if (status === 'thinking') {
      return `${baseClasses} tile-glow`
    } else if (status === 'running') {
      return `${baseClasses} border-blue-400/50 tile-running-glow`
    } else if (status === 'needs_input') {
      return `${baseClasses} border-yellow-400/50 tile-input-glow`
    }
    
    return baseClasses
  }

  return (
    <Rnd
      bounds="parent"
      position={{ x, y }}
      size={{ width, height }}
      minWidth={200}
      minHeight={150}
      dragHandleClassName="tile-header"
      onDrag={(e, d) => {
        onDrag?.(d.x, d.y)
      }}
      onDragStop={(e, d) => {
        console.log('Rnd drag stop:', { x: d.x, y: d.y, originalX: x, originalY: y })
        onDrag?.(d.x, d.y)
        handleFocus()
      }}
      onResizeStop={(e, direction, ref, delta, position) => {
        console.log('Rnd resize stop:', { width: ref.offsetWidth, height: ref.offsetHeight })
        onResize?.(ref.offsetWidth, ref.offsetHeight)
        handleFocus()
      }}
      className={`tile-appear ${isNew ? 'animate-pop-in' : ''}`}
      style={{ zIndex }}
      enableResizing={true}
    >
      <div 
        className={`${getTileClasses(status)} transition-all duration-300 ${
          isHighlighted ? 'ring-2 ring-blue-400 ring-opacity-75 shadow-lg' : ''
        }`}
        onClick={handleFocus}
      >
        {/* Header Bar */}
        <div className="tile-header flex items-center justify-between px-4 py-3 border-b border-white/20 cursor-move">
          <div className="flex items-center gap-3">
            <h3 className="text-white font-medium text-sm truncate">{title}</h3>
            <div className={`w-2 h-2 rounded-full ${getStatusColor(status)} ${getStatusAnimation(status)}`} />
          </div>
          <div className="flex items-center gap-2">
            {onAddToFocus && (
              <button
                onClick={() => onAddToFocus(title + ': ' + (children as React.ReactElement)?.props?.children)}
                className="text-xs text-blue-400 hover:text-blue-300 transition-colors px-2 py-1 rounded hover:bg-blue-400/20"
                title="Add to Focus List"
              >
                + Focus
              </button>
            )}
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-white transition-colors duration-200 text-lg font-bold leading-none w-5 h-5 flex items-center justify-center rounded hover:bg-white/10"
            >
              ×
            </button>
          </div>
        </div>
        
        {/* Content Area */}
        <div className="p-4 h-[calc(100%-60px)] overflow-auto">
          {children}
        </div>
      </div>
    </Rnd>
  )
}

export default Tile 