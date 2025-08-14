'use client'

import React, { useState, useEffect, useRef } from 'react'
import { useWorkspace } from './WorkspaceContext'

export interface ImportantItem {
  id: string
  text: string
  category: 'idea' | 'reminder' | 'goal' | 'note'
  createdAt: Date
  isPinned: boolean
}

interface ImportantListProps {
  className?: string
}

const ImportantList: React.FC<ImportantListProps> = ({ className = '' }) => {
  const { currentWorkspace, updateCurrentWorkspaceDebounced } = useWorkspace()
  const [importantItems, setImportantItems] = useState<ImportantItem[]>([])
  const [newItemText, setNewItemText] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<'idea' | 'reminder' | 'goal' | 'note'>('idea')
  const [filter, setFilter] = useState<'all' | 'idea' | 'reminder' | 'goal' | 'note'>('all')
  const isInitializedRef = useRef(false)
  const prevImportantItemsRef = useRef<string>('')

  // Load important items from current workspace
  useEffect(() => {
    isInitializedRef.current = false
    
    if (currentWorkspace && currentWorkspace.important.length > 0 && !isInitializedRef.current) {
      const itemsWithDates = currentWorkspace.important.map((item: any) => ({
        ...item,
        createdAt: new Date(item.createdAt)
      }))
      setImportantItems(itemsWithDates)
      isInitializedRef.current = true
    } else if (currentWorkspace && !isInitializedRef.current) {
      // Initialize with sample items if none exist
      const sampleItems: ImportantItem[] = [
        {
          id: '1',
          text: 'Welcome to your important items!',
          category: 'note',
          createdAt: new Date(),
          isPinned: true
        }
      ]
      setImportantItems(sampleItems)
      isInitializedRef.current = true
    }
  }, [currentWorkspace?.id])

  // Save important items to current workspace whenever they change
  useEffect(() => {
    if (currentWorkspace?.id && importantItems.length > 0 && isInitializedRef.current) {
      const newItemsString = JSON.stringify(importantItems)
      
      if (prevImportantItemsRef.current !== newItemsString) {
        prevImportantItemsRef.current = newItemsString
        updateCurrentWorkspaceDebounced({ important: importantItems })
      }
    }
  }, [importantItems, currentWorkspace?.id, updateCurrentWorkspaceDebounced])

  const addImportantItem = (text: string, category: 'idea' | 'reminder' | 'goal' | 'note') => {
    if (!text.trim()) return
    
    const newItem: ImportantItem = {
      id: Date.now().toString(),
      text: text.trim(),
      category,
      createdAt: new Date(),
      isPinned: false
    }
    
    setImportantItems(prev => [...prev, newItem])
    setNewItemText('')
  }

  const deleteImportantItem = (id: string) => {
    setImportantItems(prev => prev.filter(item => item.id !== id))
  }

  const updateImportantItemText = (id: string, text: string) => {
    if (!text.trim()) return
    setImportantItems(prev => 
      prev.map(item => 
        item.id === id ? { ...item, text: text.trim() } : item
      )
    )
  }

  const updateImportantItemCategory = (id: string, category: 'idea' | 'reminder' | 'goal' | 'note') => {
    setImportantItems(prev => 
      prev.map(item => 
        item.id === id ? { ...item, category } : item
      )
    )
  }

  const togglePin = (id: string) => {
    setImportantItems(prev => 
      prev.map(item => 
        item.id === id ? { ...item, isPinned: !item.isPinned } : item
      )
    )
  }

  const filteredItems = importantItems
    .filter(item => filter === 'all' || item.category === filter)
    .sort((a, b) => {
      // Pinned items first, then by creation date
      if (a.isPinned && !b.isPinned) return -1
      if (!a.isPinned && b.isPinned) return 1
      return b.createdAt.getTime() - a.createdAt.getTime()
    })

  const categoryColors = {
    idea: 'text-purple-400',
    reminder: 'text-yellow-400',
    goal: 'text-green-400',
    note: 'text-blue-400'
  }

  const categoryIcons = {
    idea: '💡',
    reminder: '⏰',
    goal: '🎯',
    note: '📝'
  }

  const categoryLabels = {
    idea: 'Idea',
    reminder: 'Reminder',
    goal: 'Goal',
    note: 'Note'
  }

  return (
    <div className={`bg-white/10 backdrop-blur-xl border border-white/20 rounded-xl p-4 ${className}`}>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-white">Important Items</h3>
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value as 'all' | 'idea' | 'reminder' | 'goal' | 'note')}
          className="bg-white/10 border border-white/20 rounded px-2 py-1 text-sm text-white"
        >
          <option value="all">All</option>
          <option value="idea">Ideas</option>
          <option value="reminder">Reminders</option>
          <option value="goal">Goals</option>
          <option value="note">Notes</option>
        </select>
      </div>

      {/* Add new item */}
      <div className="flex gap-2 mb-4">
        <input
          type="text"
          value={newItemText}
          onChange={(e) => setNewItemText(e.target.value)}
          onKeyPress={(e) => e.key === 'Enter' && addImportantItem(newItemText, selectedCategory)}
          placeholder="Add something important..."
          className="flex-1 bg-white/10 border border-white/20 rounded px-3 py-2 text-white placeholder-gray-400 outline-none focus:border-blue-400"
        />
        <select
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value as 'idea' | 'reminder' | 'goal' | 'note')}
          className="bg-white/10 border border-white/20 rounded px-2 py-1 text-sm text-white"
        >
          <option value="idea">💡 Idea</option>
          <option value="reminder">⏰ Reminder</option>
          <option value="goal">🎯 Goal</option>
          <option value="note">📝 Note</option>
        </select>
        <button
          onClick={() => addImportantItem(newItemText, selectedCategory)}
          disabled={!newItemText.trim()}
          className="px-4 py-2 bg-blue-500/20 border border-blue-400/30 text-blue-300 rounded hover:bg-blue-500/30 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          Add
        </button>
      </div>

      {/* Items list */}
      <div className="space-y-2 max-h-96 overflow-y-auto">
        {filteredItems.map((item) => (
          <div
            key={item.id}
            className={`flex items-start gap-3 p-3 rounded-lg border transition-all duration-200 ${
              item.isPinned
                ? 'bg-yellow-500/10 border-yellow-400/30'
                : 'bg-white/10 border-white/20'
            }`}
          >
            <div className="flex-shrink-0 mt-1">
              <span className="text-lg">{categoryIcons[item.category]}</span>
            </div>
            
            <div className="flex-1 min-w-0">
              <input
                type="text"
                value={item.text}
                onChange={(e) => updateImportantItemText(item.id, e.target.value)}
                className="w-full bg-transparent border-none outline-none text-white"
              />
              <div className="flex items-center gap-2 mt-1">
                <span className={`text-xs ${categoryColors[item.category]}`}>
                  {categoryLabels[item.category]}
                </span>
                <span className="text-xs text-gray-400">
                  {item.createdAt.toLocaleDateString()}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <select
                value={item.category}
                onChange={(e) => updateImportantItemCategory(item.id, e.target.value as 'idea' | 'reminder' | 'goal' | 'note')}
                className="bg-white/10 border border-white/20 rounded px-2 py-1 text-xs text-white"
              >
                <option value="idea">💡</option>
                <option value="reminder">⏰</option>
                <option value="goal">🎯</option>
                <option value="note">📝</option>
              </select>

              <button
                onClick={() => togglePin(item.id)}
                className={`p-1 rounded transition-colors ${
                  item.isPinned 
                    ? 'text-yellow-400 hover:text-yellow-300' 
                    : 'text-gray-400 hover:text-yellow-400'
                }`}
                title={item.isPinned ? 'Unpin item' : 'Pin item'}
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
                </svg>
              </button>

              <button
                onClick={() => deleteImportantItem(item.id)}
                className="text-gray-400 hover:text-red-400 p-1 rounded transition-colors"
                title="Delete item"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>
        ))}
      </div>

      {filteredItems.length === 0 && (
        <div className="text-center text-gray-400 py-8">
          {filter === 'all' ? 'No important items yet' : `No ${filter}s yet`}
        </div>
      )}
    </div>
  )
}

export default ImportantList 