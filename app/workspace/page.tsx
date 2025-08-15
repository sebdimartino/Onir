'use client'

import React, { useState, useRef, useEffect } from 'react'
import Canvas from '../../components/Canvas'
import WorkspaceSidebar from '../../components/WorkspaceSidebar'
import FocusList from '../../components/FocusList'
import { useWorkspace } from '../../components/WorkspaceContext'

export default function Workspace() {
  const { currentWorkspace, updateCurrentWorkspace } = useWorkspace()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [showFocusList, setShowFocusList] = useState(false)
  const [isStreaming, setIsStreaming] = useState(false)
  const [inputValue, setInputValue] = useState('')
  const [showChatList, setShowChatList] = useState(false)
  
  const canvasRef = useRef<{ 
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
  }>(null)

  // Close chat list when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Element
      if (showChatList && !target.closest('.chat-list-container') && !target.closest('.chat-toggle-button')) {
        setShowChatList(false)
      }
    }

    if (showChatList) {
      document.addEventListener('mousedown', handleClickOutside)
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [showChatList])

  const addToFocusList = (text: string) => {
    if (!currentWorkspace?.id || !text.trim()) return
    
    const newFocusItem = {
      id: Date.now().toString(),
      text: text.trim(),
      pinned: false,
      done: false,
      createdAt: new Date()
    }
    
    const updatedFocusList = [...(currentWorkspace.focusList || []), newFocusItem]
    updateCurrentWorkspace({ focusList: updatedFocusList })
    
    // Show the focus list to confirm the item was added
    setShowFocusList(true)
  }

  const handleQuickAction = (action: string) => {
    if (action === 'Important things' || action === 'Task that I\'m doing') {
      setShowFocusList(true)
    } else {
      setInputValue(action)
      // Focus the input field
      const inputElement = document.querySelector('input[type="text"]') as HTMLInputElement
      if (inputElement) {
        inputElement.focus()
      }
    }
  }

  const createNewChat = (prompt: string) => {
    if (canvasRef.current?.addNewChat) {
      canvasRef.current.addNewChat(prompt)
    }
    setInputValue('')
  }

  const toggleChatList = () => {
    setShowChatList(!showChatList)
  }

  return (
    <main className="min-h-screen bg-gradient-to-b from-gray-900 via-gray-800 to-black relative" style={{ height: '100vh', overflow: 'visible' }}>
      {/* Workspace Sidebar */}
      <WorkspaceSidebar 
        isOpen={sidebarOpen} 
        onClose={() => setSidebarOpen(false)}
        onJumpToChat={(chatId) => canvasRef.current?.jumpToTile(chatId)}
        onBringChatsIntoView={() => canvasRef.current?.bringTilesIntoView()}
        chatCount={canvasRef.current?.getTileCount() || 0}
      />

      {/* Sidebar Toggle Button */}
      <button 
        onClick={() => setSidebarOpen(!sidebarOpen)}
        className="fixed top-6 left-6 z-30 text-gray-400 hover:text-white transition-colors duration-200"
      >
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </button>

      {/* Workspace Indicator */}
      <div className="fixed top-6 left-20 z-30 bg-white/10 backdrop-blur-md border border-white/20 rounded-lg px-3 py-2">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 bg-blue-400 rounded-full animate-pulse"></div>
          <span className="text-sm font-medium text-white">
            {currentWorkspace?.name || 'Loading...'}
          </span>
        </div>
      </div>

      {/* Main Canvas Area */}
      <div 
        className="relative w-full h-full" 
        style={{ 
          minHeight: '100vh',
          width: '100%',
          height: '100%',
          position: 'relative',
          overflow: 'visible'
        }}
      >
        <Canvas 
          ref={canvasRef}
          className="w-full h-full" 
          onStreamStart={() => setIsStreaming(true)}
          onStreamEnd={() => setIsStreaming(false)}
          onAddToFocus={addToFocusList}
        />
      </div>

      {/* Chats Drawer Button - Floating */}
      <button
        onClick={toggleChatList}
        className={`chat-toggle-button fixed right-6 top-6 z-40 w-12 h-12 bg-gray-800/90 backdrop-blur-md border border-white/20 rounded-xl flex items-center justify-center transition-all duration-300 hover:bg-gray-700/90 hover:scale-105 ${
          ((currentWorkspace?.chatTiles || []).filter(c => c.closed).length) > 0 ? 'bg-blue-500/20 border-blue-400/50' : 'bg-gray-800/90 border-white/20'
        }`}
      >
        <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
        </svg>
        
        {/* Closed Chats Count Badge */}
        {((currentWorkspace?.chatTiles || []).filter(c => c.closed).length) > 0 && (
          <div className="absolute -top-1 -right-1 w-5 h-5 bg-blue-500 text-white text-xs rounded-full flex items-center justify-center font-medium">
            {(currentWorkspace?.chatTiles || []).filter(c => c.closed).length}
          </div>
        )}
      </button>

      {/* Chats Drawer */}
      {showChatList && (
        <div className="chat-list-container fixed right-20 top-6 z-50 w-96 bg-gray-800/95 backdrop-blur-xl border border-white/20 rounded-xl shadow-2xl shadow-black/20 p-4">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-medium text-white">Chats Drawer</h3>
            <button
              onClick={toggleChatList}
              className="text-gray-400 hover:text-white transition-colors duration-200"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
          
          {((currentWorkspace?.chatTiles || []).filter(c => c.closed).length) === 0 ? (
            <div className="text-gray-400 text-sm text-center py-4">No closed chats</div>
          ) : (
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {/* Closed chats only */}
              {currentWorkspace && currentWorkspace.chatTiles.filter(c => c.closed).map((chat) => (
                <div
                  key={chat.id}
                  className="flex items-center justify-between p-3 rounded-lg transition-all duration-200 bg-gray-700/50 border border-gray-600/50"
                >
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div className="w-2 h-2 rounded-full bg-gray-400"></div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium text-white truncate">
                        {chat.title}
                      </div>
                      <div className="text-xs text-gray-400 truncate">
                        {(chat.messages[chat.messages.length - 1]?.text || '').slice(0, 80)}
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => canvasRef.current?.reopenChat(chat.id)}
                      className="p-1.5 text-blue-400 hover:text-blue-300 hover:bg-blue-400/20 rounded transition-all duration-200"
                      title="Reopen"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
                      </svg>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Floating Focus List Button */}
      <div className="fixed bottom-8 right-8 z-40">
        <div className="relative group">
          <button 
            onClick={() => setShowFocusList(!showFocusList)}
            className={`w-10 h-10 backdrop-blur-md border border-white/20 rounded-lg hover:bg-white/20 transition-all duration-200 flex items-center justify-center ${
              showFocusList 
                ? 'bg-blue-500/20 border-blue-400/50' 
                : 'bg-white/10 border-white/20'
            }`}
          >
            <span className="text-sm">📋</span>
          </button>
          {/* Tooltip */}
          <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-2 py-1 bg-gray-800 text-white text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none whitespace-nowrap">
            Focus List
          </div>
        </div>
      </div>

      {/* Focus List */}
      <FocusList 
        isOpen={showFocusList}
        onClose={() => setShowFocusList(false)}
      />

      {/* Bottom Command Bar */}
      <div className="fixed bottom-8 left-1/2 transform -translate-x-1/2 w-full max-w-[720px] px-4 z-50">
        <form 
          onSubmit={(e) => {
            e.preventDefault()
            if (inputValue.trim() && !isStreaming) {
              createNewChat(inputValue)
            }
          }}
          className="bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl p-4 shadow-2xl"
        >
          <div className="flex items-center gap-3">
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder={isStreaming ? "Thinking..." : `Create new chat in ${currentWorkspace?.name || 'Life'}...`}
              disabled={isStreaming}
              className="flex-1 bg-transparent text-white placeholder-gray-400 outline-none text-lg disabled:opacity-50"
            />
            {isStreaming ? (
              <div className="flex items-center gap-2 text-purple-400">
                <div className="w-2 h-2 bg-purple-400 rounded-full animate-pulse"></div>
                <span className="text-sm">Thinking...</span>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <button 
                  type="submit"
                  disabled={!inputValue.trim()}
                  className="text-gray-400 hover:text-white transition-colors duration-200 p-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                  </svg>
                </button>
                <button 
                  type="button"
                  onClick={() => {
                    if (inputValue.trim()) {
                      addToFocusList(inputValue)
                      setInputValue('')
                    }
                  }}
                  disabled={!inputValue.trim()}
                  className="text-blue-400 hover:text-blue-300 transition-colors duration-200 p-2 disabled:opacity-50 disabled:cursor-not-allowed"
                  title="Add to Focus List"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                  </svg>
                </button>
              </div>
            )}
          </div>
        </form>
      </div>
    </main>
  )
} 