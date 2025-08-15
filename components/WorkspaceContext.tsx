'use client'

import React, { createContext, useContext, useState, useEffect, useCallback, useRef, ReactNode } from 'react'

export interface Message {
  id: string
  role: 'user' | 'assistant' | 'system' | 'log' | 'plan' | 'note'
  text: string
  timestamp: Date
  pinned?: boolean
  // Structured content for AI responses
  plan?: string
  executionLog?: string
  output?: string
  // Auto-expand details for risky/long tasks
  shouldAutoExpand?: boolean
  // Task metadata
  taskType?: 'simple' | 'complex' | 'risky'
  estimatedDuration?: string
}

export interface ChatTile {
  id: string
  title: string
  x: number
  y: number
  width: number
  height: number
  collapsed: boolean
  closed?: boolean
  messages: Message[]
  isStreaming: boolean
  pinned: boolean
  createdAt: Date
  updatedAt: Date
}

export interface FocusItem {
  id: string
  text: string
  pinned: boolean
  done: boolean
  createdAt: Date
}

export interface Workspace {
  id: string
  name: string
  createdAt: Date
  chatTiles: ChatTile[]
  focusList: FocusItem[]
  // Canvas transform state
  canvasTransform: {
    panX: number
    panY: number
    scale: number
  }
}

interface WorkspaceContextType {
  workspaces: Workspace[]
  currentWorkspace: Workspace | null
  createWorkspace: (name: string) => void
  renameWorkspace: (id: string, newName: string) => void
  switchWorkspace: (id: string) => void
  deleteWorkspace: (id: string) => void
  updateCurrentWorkspace: (updates: Partial<Workspace>) => void
  updateCurrentWorkspaceDebounced: (updates: Partial<Workspace>) => void
  getWorkspaceStats: (workspaceId?: string) => { chats: number; focusItems: number }
}

const WorkspaceContext = createContext<WorkspaceContextType | undefined>(undefined)

export const useWorkspace = () => {
  const context = useContext(WorkspaceContext)
  if (context === undefined) {
    throw new Error('useWorkspace must be used within a WorkspaceProvider')
  }
  return context
}

interface WorkspaceProviderProps {
  children: ReactNode
}

export const WorkspaceProvider: React.FC<WorkspaceProviderProps> = ({ children }) => {
  const [workspaces, setWorkspaces] = useState<Workspace[]>([])
  const [currentWorkspace, setCurrentWorkspace] = useState<Workspace | null>(null)
  const prevWorkspacesRef = useRef<string>('')
  const prevCurrentWorkspaceRef = useRef<string>('')
  const isUpdatingRef = useRef(false)
  const debounceTimersRef = useRef<{ [key: string]: NodeJS.Timeout }>({})

  // Migration function to convert legacy data to new format
  const migrateLegacyData = useCallback((legacyWorkspace: any): Workspace => {
    const now = new Date()
    
    // Convert legacy tiles to chat tiles if they exist
    const legacyTiles = Array.isArray(legacyWorkspace.tiles) ? legacyWorkspace.tiles : []
    const legacyChats = Array.isArray(legacyWorkspace.chats) ? legacyWorkspace.chats : []
    
    // Convert legacy tiles to chat tiles
    const tilesAsChats: ChatTile[] = legacyTiles.map((tile: any) => ({
      id: tile.id || `tile-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      title: tile.title || 'Legacy Tile',
      x: tile.x || 100,
      y: tile.y || 100,
      width: tile.width || 300,
      height: tile.height || 200,
      collapsed: false,
      closed: false,
      messages: [{
        id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        role: 'note',
        text: tile.content || 'Legacy tile content',
        timestamp: now,
        pinned: false
      }],
      isStreaming: false,
      pinned: false,
      createdAt: tile.createdAt ? new Date(tile.createdAt) : now,
      updatedAt: now
    }))
    
    // Convert legacy chats to chat tiles
    const chatsAsTiles: ChatTile[] = legacyChats.map((chat: any) => ({
      id: chat.id || `chat-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      title: chat.title || 'Legacy Chat',
      x: chat.position?.x || chat.x || 100,
      y: chat.position?.y || chat.y || 100,
      width: chat.size?.width || chat.width || 360,
      height: chat.size?.height || chat.height || 500,
      collapsed: false,
      closed: false,
      messages: Array.isArray(chat.messages) ? chat.messages.map((msg: any) => ({
        id: msg.id || `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        role: msg.type === 'user' ? 'user' : 'assistant',
        text: msg.content || '',
        timestamp: msg.timestamp ? new Date(msg.timestamp) : now,
        pinned: false
      })) : [],
      isStreaming: chat.isStreaming || false,
      pinned: false,
      createdAt: chat.createdAt ? new Date(chat.createdAt) : now,
      updatedAt: now
    }))
    
    // Merge legacy focus-related arrays
    const legacyTodos = Array.isArray(legacyWorkspace.todos) ? legacyWorkspace.todos : []
    const legacyImportant = Array.isArray(legacyWorkspace.important) ? legacyWorkspace.important : []
    const legacyFocusItems = Array.isArray(legacyWorkspace.focusItems) ? legacyWorkspace.focusItems : []
    
    const mergedFocusList: FocusItem[] = [
      ...legacyTodos.map((todo: any) => ({
        id: todo.id || `todo-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        text: todo.text || todo.content || 'Legacy todo',
        pinned: todo.pinned || false,
        done: todo.done || todo.completed || false,
        createdAt: todo.createdAt ? new Date(todo.createdAt) : now
      })),
      ...legacyImportant.map((item: any) => ({
        id: item.id || `important-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        text: item.text || item.content || 'Legacy important item',
        pinned: item.pinned || true,
        done: item.done || false,
        createdAt: item.createdAt ? new Date(item.createdAt) : now
      })),
      ...legacyFocusItems.map((item: any) => ({
        id: item.id || `focus-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        text: item.text || item.content || 'Legacy focus item',
        pinned: item.pinned || false,
        done: item.done || false,
        createdAt: item.createdAt ? new Date(item.createdAt) : now
      }))
    ]
    
    // Combine all chat tiles
    const allChatTiles = [...tilesAsChats, ...chatsAsTiles]
    
    return {
      id: legacyWorkspace.id,
      name: legacyWorkspace.name,
      createdAt: legacyWorkspace.createdAt ? new Date(legacyWorkspace.createdAt) : now,
      chatTiles: allChatTiles,
      focusList: mergedFocusList,
      // Canvas transform state
      canvasTransform: {
        panX: 0,
        panY: 0,
        scale: 1
      }
    }
  }, [])

  // Load workspaces from localStorage on mount
  useEffect(() => {
    const loadWorkspaces = () => {
      try {
        const savedWorkspaces = localStorage.getItem('onir-workspaces')
        const savedCurrentWorkspaceId = localStorage.getItem('onir-current-workspace')
        
        if (savedWorkspaces) {
          const parsedWorkspaces = JSON.parse(savedWorkspaces).map((ws: any) => {
            // Check if this is legacy data that needs migration
            if (ws.tiles || ws.chats || ws.todos || ws.important || ws.focusItems) {
              return migrateLegacyData(ws)
            }
            
            // Already in new format, just parse dates
            return {
              ...ws,
              createdAt: ws.createdAt ? new Date(ws.createdAt) : new Date(),
              chatTiles: Array.isArray(ws.chatTiles) ? ws.chatTiles.map((chat: any) => ({
                ...chat,
                closed: chat.closed ?? false,
                createdAt: chat.createdAt ? new Date(chat.createdAt) : new Date(),
                updatedAt: chat.updatedAt ? new Date(chat.updatedAt) : new Date(),
                messages: Array.isArray(chat.messages) ? chat.messages.map((message: any) => ({
                  ...message,
                  timestamp: message?.timestamp ? new Date(message.timestamp) : new Date()
                })) : []
              })) : [],
              focusList: Array.isArray(ws.focusList) ? ws.focusList.map((item: any) => ({
                ...item,
                createdAt: item.createdAt ? new Date(item.createdAt) : new Date()
              })) : [],
              // Canvas transform state
              canvasTransform: ws.canvasTransform || {
                panX: 0,
                panY: 0,
                scale: 1
              }
            }
          })
          setWorkspaces(parsedWorkspaces)
          
          // Set current workspace
          if (savedCurrentWorkspaceId) {
            const found = parsedWorkspaces.find((ws: Workspace) => ws.id === savedCurrentWorkspaceId)
            if (found) {
              setCurrentWorkspace(found)
              return
            }
          }
          
          // If no current workspace or it doesn't exist, use the first one
          if (parsedWorkspaces.length > 0) {
            setCurrentWorkspace(parsedWorkspaces[0])
            localStorage.setItem('onir-current-workspace', parsedWorkspaces[0].id)
          }
        } else {
          // Create default workspace if none exist
          const defaultWorkspace: Workspace = {
            id: 'default',
            name: 'Life',
            createdAt: new Date(),
            chatTiles: [], // Start with no chat tiles
            focusList: [],
            // Canvas transform state
            canvasTransform: {
              panX: 0,
              panY: 0,
              scale: 1
            }
          }
          setWorkspaces([defaultWorkspace])
          setCurrentWorkspace(defaultWorkspace)
          localStorage.setItem('onir-workspaces', JSON.stringify([defaultWorkspace]))
          localStorage.setItem('onir-current-workspace', defaultWorkspace.id)
        }
      } catch (error) {
        console.error('Error loading workspaces:', error)
        // Create default workspace on error
        const defaultWorkspace: Workspace = {
          id: 'default',
          name: 'Life',
          createdAt: new Date(),
          chatTiles: [],
          focusList: [],
          // Canvas transform state
          canvasTransform: {
            panX: 0,
            panY: 0,
            scale: 1
          }
        }
        setWorkspaces([defaultWorkspace])
        setCurrentWorkspace(defaultWorkspace)
        localStorage.setItem('onir-workspaces', JSON.stringify([defaultWorkspace]))
        localStorage.setItem('onir-current-workspace', defaultWorkspace.id)
      }
    }

    loadWorkspaces()
  }, [migrateLegacyData])

  // Save workspaces to localStorage whenever they change
  useEffect(() => {
    if (workspaces.length > 0) {
      const workspacesString = JSON.stringify(workspaces)
      
      // Only save if workspaces actually changed
      if (prevWorkspacesRef.current !== workspacesString) {
        prevWorkspacesRef.current = workspacesString
        
        // Convert Date objects to ISO strings for localStorage
        const serializedWorkspaces = workspaces.map(ws => ({
          ...ws,
          createdAt: (ws.createdAt instanceof Date ? ws.createdAt : new Date(ws.createdAt)).toISOString(),
          chatTiles: Array.isArray(ws.chatTiles) ? ws.chatTiles.map((chat: any) => ({
            ...chat,
            closed: chat.closed ?? false,
            createdAt: chat.createdAt instanceof Date ? chat.createdAt.toISOString() : chat.createdAt,
            updatedAt: chat.updatedAt instanceof Date ? chat.updatedAt.toISOString() : chat.updatedAt,
            messages: Array.isArray(chat.messages) ? chat.messages.map((message: any) => ({
              ...message,
              timestamp: message.timestamp instanceof Date ? message.timestamp.toISOString() : message.timestamp
            })) : []
          })) : [],
          focusList: Array.isArray(ws.focusList) ? ws.focusList.map((item: any) => ({
            ...item,
            createdAt: item.createdAt instanceof Date ? item.createdAt.toISOString() : item.createdAt
          })) : [],
          // Canvas transform state
          canvasTransform: ws.canvasTransform || {
            panX: 0,
            panY: 0,
            scale: 1
          }
        }))
        localStorage.setItem('onir-workspaces', JSON.stringify(serializedWorkspaces))
      }
    }
  }, [workspaces])

  // Save current workspace ID to localStorage whenever it changes
  useEffect(() => {
    if (currentWorkspace) {
      const currentWorkspaceString = JSON.stringify(currentWorkspace)
      
      // Only save if current workspace actually changed
      if (prevCurrentWorkspaceRef.current !== currentWorkspaceString) {
        prevCurrentWorkspaceRef.current = currentWorkspaceString
        localStorage.setItem('onir-current-workspace', currentWorkspace.id)
      }
    }
  }, [currentWorkspace])

  const createWorkspace = useCallback((name: string) => {
    const trimmedName = name.trim()
    if (!trimmedName) return
    
    // Check if workspace name already exists
    if (workspaces.some(ws => ws.name.toLowerCase() === trimmedName.toLowerCase())) {
      alert('A workspace with this name already exists.')
      return
    }
    
    const newWorkspace: Workspace = {
      id: Date.now().toString(),
      name: trimmedName,
      createdAt: new Date(),
      chatTiles: [], // Start with no chat tiles
      focusList: [],
      // Canvas transform state
      canvasTransform: {
        panX: 0,
        panY: 0,
        scale: 1
      }
    }
    
    setWorkspaces(prev => [...prev, newWorkspace])
    setCurrentWorkspace(newWorkspace)
  }, [workspaces])

  const renameWorkspace = useCallback((id: string, newName: string) => {
    const trimmedName = newName.trim()
    if (!trimmedName) return
    
    // Check if workspace name already exists (excluding current workspace)
    if (workspaces.some(ws => ws.id !== id && ws.name.toLowerCase() === trimmedName.toLowerCase())) {
      alert('A workspace with this name already exists.')
      return
    }
    
    setWorkspaces(prev => 
      prev.map(ws => 
        ws.id === id ? { ...ws, name: trimmedName } : ws
      )
    )
    
    if (currentWorkspace?.id === id) {
      setCurrentWorkspace(prev => prev ? { ...prev, name: trimmedName } : null)
    }
  }, [workspaces, currentWorkspace?.id])

  const switchWorkspace = useCallback((id: string) => {
    const workspace = workspaces.find(ws => ws.id === id)
    if (workspace) {
      // Clear any pending debounced updates when switching workspaces
      Object.values(debounceTimersRef.current).forEach(timer => clearTimeout(timer))
      debounceTimersRef.current = {}
      
      setCurrentWorkspace(workspace)
    }
  }, [workspaces])

  const deleteWorkspace = useCallback((id: string) => {
    if (workspaces.length <= 1) return // Don't delete the last workspace
    
    setWorkspaces(prev => prev.filter(ws => ws.id !== id))
    
    if (currentWorkspace?.id === id) {
      // Switch to the first available workspace
      const remainingWorkspaces = workspaces.filter(ws => ws.id !== id)
      if (remainingWorkspaces.length > 0) {
        setCurrentWorkspace(remainingWorkspaces[0])
      }
    }
  }, [workspaces, currentWorkspace?.id])

  const updateCurrentWorkspace = useCallback((updates: Partial<Workspace>) => {
    if (!currentWorkspace || isUpdatingRef.current) return
    
    isUpdatingRef.current = true
    
    const updatedWorkspace = { ...currentWorkspace, ...updates }
    
    // Use functional updates to prevent stale closure issues
    setCurrentWorkspace(updatedWorkspace)
    
    setWorkspaces(prev => 
      prev.map(ws => 
        ws.id === currentWorkspace.id ? updatedWorkspace : ws
      )
    )
    
    // Reset the flag after a short delay
    setTimeout(() => {
      isUpdatingRef.current = false
    }, 50)
  }, [currentWorkspace])

  const updateCurrentWorkspaceDebounced = useCallback((updates: Partial<Workspace>) => {
    if (!currentWorkspace) return
    
    // Clear existing timer for this update type
    const updateKey = Object.keys(updates).sort().join(',')
    if (debounceTimersRef.current[updateKey]) {
      clearTimeout(debounceTimersRef.current[updateKey])
    }
    
    // Set new timer for 300ms debouncing
    debounceTimersRef.current[updateKey] = setTimeout(() => {
      updateCurrentWorkspace(updates)
      // Clean up the timer reference
      delete debounceTimersRef.current[updateKey]
    }, 300)
  }, [currentWorkspace, updateCurrentWorkspace])

  const getWorkspaceStats = useCallback((workspaceId?: string) => {
    const targetWorkspace = workspaceId 
      ? workspaces.find(ws => ws.id === workspaceId) 
      : currentWorkspace
    
    if (!targetWorkspace) {
      return { chats: 0, focusItems: 0 }
    }
    
    return {
      chats: Array.isArray(targetWorkspace.chatTiles) ? targetWorkspace.chatTiles.length : 0,
      focusItems: Array.isArray(targetWorkspace.focusList) ? targetWorkspace.focusList.length : 0
    }
  }, [workspaces, currentWorkspace])

  const value: WorkspaceContextType = {
    workspaces,
    currentWorkspace,
    createWorkspace,
    renameWorkspace,
    switchWorkspace,
    deleteWorkspace,
    updateCurrentWorkspace,
    updateCurrentWorkspaceDebounced,
    getWorkspaceStats
  }

  return (
    <WorkspaceContext.Provider value={value}>
      {children}
    </WorkspaceContext.Provider>
  )
} 