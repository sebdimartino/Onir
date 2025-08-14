'use client'

import React, { useState } from 'react'
import { useWorkspace, Workspace } from './WorkspaceContext'

interface WorkspaceSidebarProps {
  isOpen: boolean
  onClose: () => void
  onJumpToChat?: (chatId: string) => void
  onBringChatsIntoView?: () => void
  chatCount?: number
}

const WorkspaceSidebar: React.FC<WorkspaceSidebarProps> = ({ isOpen, onClose, onJumpToChat, onBringChatsIntoView, chatCount }) => {
  const { 
    workspaces, 
    currentWorkspace, 
    createWorkspace, 
    renameWorkspace, 
    switchWorkspace, 
    deleteWorkspace,
    getWorkspaceStats
  } = useWorkspace()
  
  const [isCreating, setIsCreating] = useState(false)
  const [newWorkspaceName, setNewWorkspaceName] = useState('')
  const [editingWorkspaceId, setEditingWorkspaceId] = useState<string | null>(null)
  const [editingName, setEditingName] = useState('')

  const handleCreateWorkspace = () => {
    if (newWorkspaceName.trim()) {
      createWorkspace(newWorkspaceName.trim())
      setNewWorkspaceName('')
      setIsCreating(false)
    }
  }

  const handleRenameWorkspace = (workspace: Workspace) => {
    if (editingName.trim()) {
      renameWorkspace(workspace.id, editingName.trim())
      setEditingWorkspaceId(null)
      setEditingName('')
    }
  }

  const startEditing = (workspace: Workspace) => {
    setEditingWorkspaceId(workspace.id)
    setEditingName(workspace.name)
  }

  const cancelEditing = () => {
    setEditingWorkspaceId(null)
    setEditingName('')
  }

  const handleKeyPress = (e: React.KeyboardEvent, action: () => void) => {
    if (e.key === 'Enter') {
      action()
    } else if (e.key === 'Escape') {
      cancelEditing()
      setIsCreating(false)
      setNewWorkspaceName('')
    }
  }

  const formatDate = (date: Date) => {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    }).format(date)
  }

  const formatStats = (workspace: Workspace) => {
    const stats = getWorkspaceStats(workspace.id)
    const parts = []
    
    if (stats.chats > 0) parts.push(`${stats.chats} chats`)
    if (stats.focusItems > 0) parts.push(`${stats.focusItems} focus items`)
    
    return parts.length > 0 ? parts.join(' • ') : 'Empty workspace'
  }

  return (
    <>
      {/* Backdrop Overlay */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40"
          onClick={onClose}
        />
      )}
      
      {/* Sidebar */}
      <div className={`fixed left-0 top-0 h-full z-50 transition-transform duration-300 ease-in-out ${
        isOpen ? 'translate-x-0' : '-translate-x-full'
      }`}>
        <div className="w-80 h-full bg-gray-800/90 backdrop-blur-md border-r border-white/20 shadow-2xl">
          {/* Sidebar Header */}
          <div className="p-6 border-b border-white/20">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold text-white">Workspaces</h2>
              <button
                onClick={onClose}
                className="text-gray-400 hover:text-white transition-colors duration-200"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>
          
          {/* Sidebar Content */}
          <div className="p-6 space-y-6">
            {/* Current Workspace Info */}
            {currentWorkspace && (
              <div className="bg-white/10 rounded-lg p-4 border border-white/20">
                <div className="text-sm text-gray-400 mb-1">Current Workspace</div>
                <div className="text-lg font-medium text-white">{currentWorkspace.name}</div>
                <div className="text-xs text-gray-500 mt-1">
                  Created {formatDate(currentWorkspace.createdAt)}
                </div>
                <div className="text-xs text-gray-400 mt-2">
                  {formatStats(currentWorkspace)}
                </div>
              </div>
            )}

            {/* Create New Workspace */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-lg font-medium text-white">Workspaces</h3>
                <button
                  onClick={() => setIsCreating(true)}
                  className="text-blue-400 hover:text-blue-300 transition-colors duration-200 p-1"
                  title="Create new workspace"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                </button>
              </div>

              {/* Create Workspace Input */}
              {isCreating && (
                <div className="mb-4 p-3 bg-white/10 rounded-lg border border-white/20">
                  <input
                    type="text"
                    value={newWorkspaceName}
                    onChange={(e) => setNewWorkspaceName(e.target.value)}
                    onKeyDown={(e) => handleKeyPress(e, handleCreateWorkspace)}
                    placeholder="Workspace name..."
                    className="w-full bg-white/10 border border-white/20 rounded px-3 py-2 text-white placeholder-gray-400 outline-none focus:border-blue-400 text-sm"
                    autoFocus
                  />
                  <div className="flex gap-2 mt-2">
                    <button
                      onClick={handleCreateWorkspace}
                      disabled={!newWorkspaceName.trim()}
                      className="px-3 py-1 bg-blue-500 text-white text-xs rounded hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200"
                    >
                      Create
                    </button>
                    <button
                      onClick={() => {
                        setIsCreating(false)
                        setNewWorkspaceName('')
                      }}
                      className="px-3 py-1 bg-gray-600 text-white text-xs rounded hover:bg-gray-700 transition-colors duration-200"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {/* Workspace List */}
              <div className="space-y-2">
                {workspaces.map((workspace) => (
                  <div
                    key={workspace.id}
                    className={`group relative p-3 rounded-lg transition-all duration-200 cursor-pointer ${
                      currentWorkspace?.id === workspace.id
                        ? 'bg-blue-500/20 border border-blue-400/50'
                        : 'bg-white/10 border border-white/20 hover:bg-white/20'
                    }`}
                    onClick={() => switchWorkspace(workspace.id)}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex-1 min-w-0">
                        {editingWorkspaceId === workspace.id ? (
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={editingName}
                              onChange={(e) => setEditingName(e.target.value)}
                              onKeyDown={(e) => handleKeyPress(e, () => handleRenameWorkspace(workspace))}
                              onBlur={() => handleRenameWorkspace(workspace)}
                              className="flex-1 bg-white/10 border border-white/20 rounded px-2 py-1 text-sm text-white outline-none focus:border-blue-400"
                              autoFocus
                            />
                            <button
                              onClick={() => handleRenameWorkspace(workspace)}
                              className="text-green-400 hover:text-green-300 p-1"
                              title="Save name"
                            >
                              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                              </svg>
                            </button>
                            <button
                              onClick={cancelEditing}
                              className="text-red-400 hover:text-red-300 p-1"
                              title="Cancel edit"
                            >
                              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                              </svg>
                            </button>
                          </div>
                        ) : (
                          <div className="text-sm font-medium text-white truncate">
                            {workspace.name}
                          </div>
                        )}
                        <div className="text-xs text-gray-400 mt-1">
                          {formatStats(workspace)}
                        </div>
                      </div>
                      
                      {/* Action Buttons */}
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            startEditing(workspace)
                          }}
                          className="text-gray-400 hover:text-blue-400 p-1 rounded hover:bg-white/10 transition-colors duration-200"
                          title="Rename workspace"
                        >
                          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                        </button>
                        
                        {workspaces.length > 1 && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation()
                              if (confirm(`Are you sure you want to delete "${workspace.name}"? This action cannot be undone.`)) {
                                deleteWorkspace(workspace.id)
                              }
                            }}
                            className="text-gray-400 hover:text-red-400 p-1 rounded hover:bg-white/10 transition-colors duration-200"
                            title="Delete workspace"
                          >
                            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Tile Management Section */}
            <div className="pt-6 border-t border-white/20">
              <h3 className="text-lg font-medium text-white mb-3">Tile Management</h3>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                                      <span className="text-sm text-gray-400">Active Chats</span>
                  <span className="text-sm text-white font-medium">
                    {chatCount || currentWorkspace?.chatTiles?.length || 0}
                  </span>
                </div>
                
                {currentWorkspace?.tiles && currentWorkspace.tiles.length > 0 && (
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {currentWorkspace.tiles.map((tile) => (
                      <div
                        key={tile.id}
                        className="flex items-center justify-between p-2 bg-white/5 rounded-lg border border-white/10 hover:bg-white/10 transition-all duration-200"
                      >
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-medium text-white truncate">
                            {tile.title}
                          </div>
                          <div className="text-xs text-gray-400">
                            {tile.status} • {tile.width}×{tile.height}
                          </div>
                        </div>
                        <button
                          onClick={() => onJumpToChat?.(tile.id)}
                          className="text-blue-400 hover:text-blue-300 p-1 rounded hover:bg-blue-400/20 transition-colors duration-200"
                                                      title="Jump to chat"
                        >
                          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
                          </svg>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                
                <button
                  onClick={onBringChatsIntoView}
                  className="w-full px-3 py-2 bg-blue-500/20 border border-blue-400/50 text-blue-300 rounded-lg hover:bg-blue-500/30 transition-all duration-200 text-sm"
                >
                  🎯 Bring tiles into view
                </button>
              </div>
            </div>

            {/* Account Section */}
            <div className="pt-6 border-t border-white/20">
              <h3 className="text-lg font-medium text-white mb-3">Account</h3>
              <div className="space-y-2">
                <div className="text-gray-400 text-sm cursor-pointer hover:text-white transition-colors duration-200">
                  Profile Settings
                </div>
                <div className="text-gray-400 text-white text-sm cursor-pointer hover:text-white transition-colors duration-200">
                  Preferences
                </div>
                <div className="text-gray-400 text-sm cursor-pointer hover:text-white transition-colors duration-200">
                  Logout
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}

export default WorkspaceSidebar 