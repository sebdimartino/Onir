'use client'

import React, { useState, useEffect, useRef } from 'react'
import { useWorkspace } from './WorkspaceContext'

export interface FocusItem {
  id: string
  text: string
  pinned: boolean
  done: boolean
  createdAt: Date
}

interface FocusListProps {
  className?: string
  isOpen: boolean
  onClose: () => void
}

const FocusList: React.FC<FocusListProps> = ({ className = '', isOpen, onClose }) => {
  const { currentWorkspace, updateCurrentWorkspaceDebounced } = useWorkspace()
  const [focusItems, setFocusItems] = useState<FocusItem[]>([])
  const [newItemText, setNewItemText] = useState('')
  const isInitializedRef = useRef(false)
  const prevFocusItemsRef = useRef<string>('')

  // Load focus items from current workspace
  useEffect(() => {
    isInitializedRef.current = false
    
    if (currentWorkspace && currentWorkspace.focusItems && currentWorkspace.focusItems.length > 0 && !isInitializedRef.current) {
      setFocusItems(currentWorkspace.focusItems)
      isInitializedRef.current = true
    } else if (currentWorkspace && !isInitializedRef.current) {
      // Initialize with sample items if none exist
      const sampleItems: FocusItem[] = [
        {
          id: '1',
          text: 'Welcome to your Focus List!',
          pinned: true,
          done: false,
          createdAt: new Date()
        }
      ]
      setFocusItems(sampleItems)
      isInitializedRef.current = true
    }
  }, [currentWorkspace?.id])

  // Save focus items to current workspace whenever they change
  useEffect(() => {
    if (currentWorkspace?.id && focusItems.length > 0 && isInitializedRef.current) {
      const newItemsString = JSON.stringify(focusItems)
      
      if (prevFocusItemsRef.current !== newItemsString) {
        prevFocusItemsRef.current = newItemsString
        updateCurrentWorkspaceDebounced({ focusItems })
      }
    }
  }, [focusItems, currentWorkspace?.id, updateCurrentWorkspaceDebounced])

  const addFocusItem = (text: string) => {
    if (!text.trim()) return
    
    const newItem: FocusItem = {
      id: Date.now().toString(),
      text: text.trim(),
      pinned: false,
      done: false,
      createdAt: new Date()
    }
    
    setFocusItems(prev => [...prev, newItem])
    setNewItemText('')
  }

  const toggleDone = (id: string) => {
    setFocusItems(prev => 
      prev.map(item => 
        item.id === id ? { ...item, done: !item.done } : item
      )
    )
  }

  const togglePin = (id: string) => {
    setFocusItems(prev => 
      prev.map(item => 
        item.id === id ? { ...item, pinned: !item.pinned } : item
      )
    )
  }

  const deleteFocusItem = (id: string) => {
    setFocusItems(prev => prev.filter(item => item.id !== id))
  }

  const updateFocusItemText = (id: string, text: string) => {
    if (!text.trim()) return
    setFocusItems(prev => 
      prev.map(item => 
        item.id === id ? { ...item, text: text.trim() } : item
      )
    )
  }

  // Sort items: pinned first, then by creation order, with done items at the bottom
  const sortedItems = focusItems.sort((a, b) => {
    // First, separate done and active items
    if (a.done && !b.done) return 1
    if (!a.done && b.done) return -1
    
    // Within active items, pinned first
    if (!a.done && !b.done) {
      if (a.pinned && !b.pinned) return -1
      if (!a.pinned && b.pinned) return 1
    }
    
    // Within done items, pinned first
    if (a.done && b.done) {
      if (a.pinned && !b.pinned) return -1
      if (!a.pinned && b.pinned) return 1
    }
    
    return 0
  })

  const activeItems = sortedItems.filter(item => !item.done)
  const doneItems = sortedItems.filter(item => item.done)

  if (!isOpen) return null

  return (
    <div className={`fixed right-6 top-20 z-50 w-96 max-h-[600px] bg-white/10 backdrop-blur-xl border border-white/20 rounded-xl shadow-2xl shadow-black/20 ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-white/10">
        <h3 className="text-lg font-semibold text-white">Focus List</h3>
        <button
          onClick={onClose}
          className="text-gray-400 hover:text-white transition-colors duration-200 p-1 rounded hover:bg-white/10"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      {/* Add new item */}
      <div className="p-4 border-b border-white/10">
        <div className="flex gap-2">
          <input
            type="text"
            value={newItemText}
            onChange={(e) => setNewItemText(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && addFocusItem(newItemText)}
            placeholder="Add a new focus item..."
            className="flex-1 bg-white/10 border border-white/20 rounded-lg px-3 py-2 text-white placeholder-gray-400 outline-none focus:border-blue-400"
          />
          <button
            onClick={() => addFocusItem(newItemText)}
            disabled={!newItemText.trim()}
            className="px-4 py-2 bg-blue-500/20 border border-blue-400/30 text-blue-300 rounded-lg hover:bg-blue-500/30 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            Add
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="p-4 space-y-4 max-h-96 overflow-y-auto">
        {/* Active Items */}
        {activeItems.length > 0 && (
          <div>
            <h4 className="text-sm font-medium text-gray-300 mb-3">Active</h4>
            <div className="space-y-2">
              {activeItems.map((item) => (
                <div
                  key={item.id}
                  className={`flex items-start gap-3 p-3 rounded-lg border transition-all duration-200 ${
                    item.pinned
                      ? 'bg-yellow-500/10 border-yellow-400/30'
                      : 'bg-white/10 border-white/20'
                  }`}
                >
                  <button
                    onClick={() => toggleDone(item.id)}
                    className="flex-shrink-0 mt-1 text-gray-400 hover:text-green-400 transition-colors"
                    title="Mark as done"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </button>
                  
                  <div className="flex-1 min-w-0">
                    <input
                      type="text"
                      value={item.text}
                      onChange={(e) => updateFocusItemText(item.id, e.target.value)}
                      className="w-full bg-transparent border-none outline-none text-white"
                    />
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => togglePin(item.id)}
                      className={`p-1 rounded transition-colors ${
                        item.pinned 
                          ? 'text-yellow-400 hover:text-yellow-300' 
                          : 'text-gray-400 hover:text-yellow-400'
                      }`}
                      title={item.pinned ? 'Unpin item' : 'Pin item'}
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
                      </svg>
                    </button>

                    <button
                      onClick={() => deleteFocusItem(item.id)}
                      className="text-gray-400 hover:text-red-400 p-1 rounded transition-colors"
                      title="Delete item"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Done Items */}
        {doneItems.length > 0 && (
          <div>
            <h4 className="text-sm font-medium text-gray-400 mb-3">Done</h4>
            <div className="space-y-2">
              {doneItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start gap-3 p-3 rounded-lg border bg-white/5 border-white/10 opacity-60"
                >
                  <button
                    onClick={() => toggleDone(item.id)}
                    className="flex-shrink-0 mt-1 text-green-400 hover:text-green-300 transition-colors"
                    title="Mark as active"
                  >
                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                  </button>
                  
                  <div className="flex-1 min-w-0">
                    <input
                      type="text"
                      value={item.text}
                      onChange={(e) => updateFocusItemText(item.id, e.target.value)}
                      className="w-full bg-transparent border-none outline-none text-gray-400 line-through"
                    />
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => togglePin(item.id)}
                      className={`p-1 rounded transition-colors ${
                        item.pinned 
                          ? 'text-yellow-400 hover:text-yellow-300' 
                          : 'text-gray-400 hover:text-yellow-400'
                      }`}
                      title={item.pinned ? 'Unpin item' : 'Pin item'}
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
                      </svg>
                    </button>

                    <button
                      onClick={() => deleteFocusItem(item.id)}
                      className="text-gray-400 hover:text-red-400 p-1 rounded transition-colors"
                      title="Delete item"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Empty state */}
        {focusItems.length === 0 && (
          <div className="text-center text-gray-400 py-8">
            <div className="text-4xl mb-2">📋</div>
            <div>No focus items yet</div>
            <div className="text-sm mt-1">Add items to stay focused on what matters</div>
          </div>
        )}
      </div>
    </div>
  )
}

export default FocusList 