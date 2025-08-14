'use client'

import React, { useState, useRef, useEffect } from 'react'
import { Rnd } from 'react-rnd'
import { Message, ChatTile as ChatTileType } from './WorkspaceContext'

interface ChatTileProps {
  chatTile: ChatTileType
  onUpdate: (updates: Partial<ChatTileType>) => void
  onClose: () => void
  onAddToFocus: (text: string) => void
  onFocus: () => void
  isHighlighted: boolean
  index?: number // Add index for z-index management
}

const ChatTile: React.FC<ChatTileProps> = ({
  chatTile,
  onUpdate,
  onClose,
  onAddToFocus,
  onFocus,
  isHighlighted,
  index = 0
}) => {
  const [isEditing, setIsEditing] = useState(false)
  const [editTitle, setEditTitle] = useState(chatTile.title)
  const [inputValue, setInputValue] = useState('')
  const [isStreaming, setIsStreaming] = useState(chatTile.isStreaming)
  const [expandedMessages, setExpandedMessages] = useState<Set<string>>(new Set())
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const isDraggingRef = useRef(false)

  // Update local streaming state when prop changes
  useEffect(() => {
    setIsStreaming(chatTile.isStreaming)
  }, [chatTile.isStreaming])

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [chatTile.messages])

  // Focus input when tile is focused
  useEffect(() => {
    if (isHighlighted && inputRef.current) {
      inputRef.current.focus()
    }
  }, [isHighlighted])

  // Auto-expand messages that should be expanded
  useEffect(() => {
    const newExpanded = new Set(expandedMessages)
    let hasChanges = false
    
    chatTile.messages.forEach(message => {
      if (message.shouldAutoExpand && !expandedMessages.has(message.id)) {
        newExpanded.add(message.id)
        hasChanges = true
      }
    })
    
    if (hasChanges) {
      setExpandedMessages(newExpanded)
    }
  }, [chatTile.messages, expandedMessages])

  const handleTitleEdit = () => {
    if (editTitle.trim()) {
      onUpdate({ title: editTitle.trim() })
      setIsEditing(false)
    }
  }

  const handleTitleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleTitleEdit()
    } else if (e.key === 'Escape') {
      setEditTitle(chatTile.title)
      setIsEditing(false)
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (inputValue.trim() && !isStreaming) {
      // Add user message
      const userMessage: Message = {
        id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        role: 'user',
        text: inputValue.trim(),
        timestamp: new Date(),
        pinned: false
      }

      onUpdate({
        messages: [...chatTile.messages, userMessage],
        updatedAt: new Date()
      })

      setInputValue('')
      
      // TODO: Trigger AI response here
      // For now, we'll add a placeholder assistant message
      setTimeout(() => {
        const assistantMessage: Message = {
          id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          role: 'assistant',
          text: 'I\'ll help you with that! Here\'s what I found and my recommended approach.',
          timestamp: new Date(),
          pinned: false,
          plan: '1. Analyze the user request\n2. Research relevant information\n3. Generate appropriate response\n4. Provide helpful information',
          executionLog: 'Step 1: Request analyzed successfully\nStep 2: Information researched\nStep 3: Response generated\nStep 4: Information provided',
          output: 'Based on my analysis, here are the key findings and recommendations for your request.',
          shouldAutoExpand: false,
          taskType: 'simple',
          estimatedDuration: '1-2 minutes'
        }
        
        onUpdate({
          messages: [...chatTile.messages, userMessage, assistantMessage],
          updatedAt: new Date()
        })
      }, 1000)
    }
  }

  const toggleCollapse = () => {
    onUpdate({ collapsed: !chatTile.collapsed })
  }

  const togglePin = () => {
    onUpdate({ pinned: !chatTile.pinned })
  }

  const toggleMessageExpansion = (messageId: string) => {
    const newExpanded = new Set(expandedMessages)
    if (newExpanded.has(messageId)) {
      newExpanded.delete(messageId)
    } else {
      newExpanded.add(messageId)
    }
    setExpandedMessages(newExpanded)
  }

  const formatTimestamp = (timestamp: Date) => {
    return timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  }

  const getTileClasses = () => {
    let baseClasses = 'w-full h-full backdrop-blur-xl border rounded-[14px] shadow-2xl shadow-black/20 flex flex-col transition-all duration-300'
    baseClasses += isStreaming ? ' border-purple-400/50 bg-purple-500/10' : ' border-white/20 bg-white/10'
    if (isHighlighted) baseClasses += ' ring-2 ring-blue-400/50 ring-offset-2 ring-offset-gray-900'
    return baseClasses
  }

  const getLatestAssistantText = (): string => {
    for (let i = chatTile.messages.length - 1; i >= 0; i--) {
      const m = chatTile.messages[i]
      if (m.role === 'assistant' && m.text?.trim()) return m.text
    }
    return chatTile.messages[chatTile.messages.length - 1]?.text || ''
  }

  const getRecapLines = (): string[] => {
    const text = getLatestAssistantText() || ''
    if (!text) return []
    const lines = text.split(/\r?\n/).map(s => s.trim()).filter(Boolean)
    const bulletLines = lines.filter(l => /^[-*\d+\.]/.test(l))
    if (bulletLines.length >= 3) return bulletLines.slice(0, 3).map(l => l.replace(/^[-*\d+\.]\s*/, ''))
    // Fallback to first 3 sentences
    const sentences = text.split(/(?<=[.!?])\s+/).map(s => s.trim()).filter(Boolean)
    return sentences.slice(0, 3)
  }

  const renderMessage = (message: Message) => {
    const isExpanded = expandedMessages.has(message.id)
    const hasDetails = message.plan || message.executionLog || message.output
    const shouldShowDetails = isExpanded && hasDetails
    const isStructuredResponse = message.plan || message.executionLog || message.output

    return (
      <div
        key={message.id}
        className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
      >
        <div
          className={`max-w-[85%] rounded-2xl px-3 py-2 ${
            message.role === 'user'
              ? 'bg-blue-500/20 border border-blue-400/30 text-blue-100'
              : message.role === 'log'
              ? 'bg-orange-500/20 border border-orange-400/30 text-orange-100'
              : message.role === 'plan'
              ? 'bg-green-500/20 border border-green-400/30 text-green-100'
              : message.role === 'note'
              ? 'bg-purple-500/20 border border-purple-400/30 text-purple-100'
              : 'bg-white/10 border border-white/20 text-gray-200'
          } ${message.pinned ? 'ring-2 ring-yellow-400/50' : ''}`}
        >
          {/* Main message text */}
          <div className="text-sm leading-tight whitespace-pre-line">
            {message.text}
          </div>

          {/* Task metadata for structured responses */}
          {isStructuredResponse && message.taskType && (
            <div className="mt-2 pt-2 border-t border-current/20">
              <div className="flex items-center gap-2 text-xs text-gray-400">
                <span className={`px-2 py-1 rounded-full text-xs ${
                  message.taskType === 'risky' ? 'bg-red-500/20 text-red-300' :
                  message.taskType === 'complex' ? 'bg-yellow-500/20 text-yellow-300' :
                  'bg-green-500/20 text-green-300'
                }`}>
                  {message.taskType}
                </span>
                {message.estimatedDuration && (
                  <span className="text-gray-400">⏱ {message.estimatedDuration}</span>
                )}
              </div>
            </div>
          )}

          {/* Details toggle link */}
          {hasDetails && (
            <div className="mt-2 pt-2 border-t border-current/20">
              <button
                onClick={() => toggleMessageExpansion(message.id)}
                className="text-xs text-blue-400 hover:text-blue-300 transition-colors flex items-center gap-1"
              >
                {isExpanded ? 'Hide details ▾' : 'View details ▸'}
              </button>
            </div>
          )}

          {/* Expanded details */}
          {shouldShowDetails && (
            <div className="mt-3 space-y-3">
              {message.plan && (
                <div className="bg-green-500/10 border border-green-400/20 rounded-lg p-3">
                  <div className="text-xs font-medium text-green-300 mb-2">📋 Plan</div>
                  <div className="text-xs text-green-200 whitespace-pre-line">{message.plan}</div>
                </div>
              )}
              
              {message.executionLog && (
                <div className="bg-blue-500/10 border border-blue-400/20 rounded-lg p-3">
                  <div className="text-xs font-medium text-blue-300 mb-2">📝 Execution Log</div>
                  <div className="text-xs text-blue-200 whitespace-pre-line">{message.executionLog}</div>
                </div>
              )}

              {message.output && (
                <div className="bg-purple-500/10 border border-purple-400/20 rounded-lg p-3">
                  <div className="text-xs font-medium text-purple-300 mb-2">🎯 Output</div>
                  <div className="text-xs text-purple-200 whitespace-pre-line">{message.output}</div>
                </div>
              )}
            </div>
          )}

          {/* Message footer */}
          <div className={`flex items-center justify-between mt-1.5 ${
            message.role === 'user' ? 'text-blue-300/70' : 'text-gray-400'
          }`}>
            <span className="text-xs">
              {formatTimestamp(message.timestamp)}
            </span>
            {message.role !== 'user' && (
              <div className="flex items-center gap-1">
                <button
                  onClick={() => onAddToFocus(message.text)}
                  className="text-xs text-blue-400 hover:text-blue-300 transition-colors px-2 py-1 rounded hover:bg-blue-400/20"
                  title="Add to Focus List"
                >
                  + Focus
                </button>
                {message.pinned && (
                  <span className="text-yellow-400 text-xs">📌</span>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    )
  }

  if (chatTile.collapsed) {
    const recap = getRecapLines()
    return (
      <Rnd
        bounds="parent"
        position={{ x: chatTile.x, y: chatTile.y }}
        size={{ width: Math.max(240, Math.min(chatTile.width || 260, 280)), height: 120 }}
        minWidth={240}
        minHeight={100}
        dragHandleClassName="chat-tile-header"
        onDragStart={() => { isDraggingRef.current = true }}
        onDrag={(e, d) => onUpdate({ x: d.x, y: d.y })}
        onDragStop={(e, d) => { onUpdate({ x: d.x, y: d.y }); setTimeout(() => { isDraggingRef.current = false }, 0) }}
        onResizeStart={() => { isDraggingRef.current = true }}
        onResize={(e, direction, ref, delta, position) => {
          onUpdate({ width: ref.offsetWidth, height: ref.offsetHeight, x: position.x, y: position.y })
        }}
        onResizeStop={(e, direction, ref, delta, position) => {
          onUpdate({ width: ref.offsetWidth, height: ref.offsetHeight, x: position.x, y: position.y });
          setTimeout(() => { isDraggingRef.current = false }, 0)
        }}
        className="z-30 transition-all duration-300 ease-out"
        style={{ zIndex: 1000 - index, animation: 'popIn 0.2s ease-out' }}
        onMouseDown={onFocus}
      >
        <div className={getTileClasses()} onClick={() => { if (isDraggingRef.current) { isDraggingRef.current = false; return } ; onUpdate({ collapsed: false }) }}>
          <div className="chat-tile-header flex items-center justify-between p-2 cursor-move">
            <span className="text-white font-medium truncate">{chatTile.title}</span>
            <button
              onClick={(e) => { e.stopPropagation(); onUpdate({ collapsed: false }) }}
              className="p-1 text-gray-400 hover:text-white transition-colors duration-200"
              title="Expand chat"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </button>
          </div>
          <div className="px-3 pb-3">
            <div className="text-xs text-gray-300 space-y-1">
              {recap.length === 0 ? (
                <div className="truncate">No recap yet</div>
              ) : (
                recap.map((line, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 bg-blue-400 rounded-full"></span>
                    <span className="truncate">{line}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </Rnd>
    )
  }

  return (
    <Rnd
      bounds="parent"
      position={{ x: chatTile.x, y: chatTile.y }}
      size={{ width: chatTile.width, height: chatTile.height }}
      minWidth={300}
      minHeight={400}
      dragHandleClassName="chat-tile-header"
      onDrag={(e, d) => onUpdate({ x: d.x, y: d.y })}
      onDragStop={(e, d) => onUpdate({ x: d.x, y: d.y })}
      onResize={(e, direction, ref, delta, position) => {
        onUpdate({ width: ref.offsetWidth, height: ref.offsetHeight, x: position.x, y: position.y })
      }}
      onResizeStop={(e, direction, ref, delta, position) => {
        onUpdate({ width: ref.offsetWidth, height: ref.offsetHeight, x: position.x, y: position.y })
      }}
      className="z-30 transition-all duration-300 ease-out"
      style={{ zIndex: 1000 - index, animation: 'popIn 0.2s ease-out' }}
      onMouseDown={onFocus}
    >
      <div className={getTileClasses()}>
        {/* Chat Header */}
        <div className="chat-tile-header flex items-center justify-between p-3 cursor-move border-b border-white/10">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {isStreaming && <span className="text-purple-400 flex-shrink-0">🔄</span>}
            
            {isEditing ? (
              <input
                type="text"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                onKeyPress={handleTitleKeyPress}
                onBlur={handleTitleEdit}
                className="flex-1 bg-transparent border-none outline-none text-white font-medium min-w-0"
                autoFocus
              />
            ) : (
              <button
                onClick={() => setIsEditing(true)}
                className="text-white font-medium truncate text-left hover:bg-white/10 px-2 py-1 rounded transition-colors duration-200 min-w-0 flex-1"
                title="Click to edit title"
              >
                {chatTile.title}
              </button>
            )}
          </div>
          
          <div className="flex items-center gap-1">
            <button
              onClick={toggleCollapse}
              className="p-1.5 text-gray-400 hover:text-white hover:bg-white/10 rounded transition-colors duration-200"
              title="Collapse chat"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </button>
            
            <button
              onClick={onClose}
              className="p-1.5 text-gray-400 hover:text-red-400 hover:bg-red-400/20 rounded transition-colors duration-200"
              title="Remove chat"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Chat Messages */}
        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 scrollbar-hide">
          {chatTile.messages.map(renderMessage)}
          
          {/* Working indicator while streaming */}
          {isStreaming && (
            <div className="flex justify-start">
              <div className="max-w-[85%] rounded-2xl px-3 py-2 bg-purple-500/20 border border-purple-400/30">
                <div className="flex items-center gap-2 text-purple-200">
                  <div className="flex space-x-1">
                    <div className="w-2 h-2 bg-purple-400 rounded-full animate-bounce"></div>
                    <div className="w-2 h-2 bg-purple-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                    <div className="w-2 h-2 bg-purple-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                  </div>
                  <span className="text-sm">Working...</span>
                </div>
              </div>
            </div>
          )}
          
          <div ref={messagesEndRef} />
        </div>

        {/* Chat Input */}
        <div className="px-4 py-3 border-t border-white/10">
          <form onSubmit={handleSubmit} className="flex items-center gap-2">
            <input
              ref={inputRef}
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder={isStreaming ? "Working..." : "Type here..."}
              disabled={isStreaming}
              className="flex-1 bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-400 outline-none disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!inputValue.trim() || isStreaming}
              className="text-gray-400 hover:text-white transition-colors duration-200 p-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
              </svg>
            </button>
          </form>
        </div>
      </div>
    </Rnd>
  )
}

export default ChatTile 