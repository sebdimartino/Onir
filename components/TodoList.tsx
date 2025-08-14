'use client'

import React, { useState, useEffect, useRef } from 'react'
import { useWorkspace } from './WorkspaceContext'

export interface TodoItem {
  id: string
  text: string
  completed: boolean
  createdAt: Date
  priority: 'low' | 'medium' | 'high'
}

interface TodoListProps {
  className?: string
}

const TodoList: React.FC<TodoListProps> = ({ className = '' }) => {
  const { currentWorkspace, updateCurrentWorkspaceDebounced } = useWorkspace()
  const [todos, setTodos] = useState<TodoItem[]>([])
  const [newTodoText, setNewTodoText] = useState('')
  const [filter, setFilter] = useState<'all' | 'active' | 'completed'>('all')
  const [sortBy, setSortBy] = useState<'created' | 'priority'>('created')
  const isInitializedRef = useRef(false)
  const prevTodosRef = useRef<string>('')

  // Load todos from current workspace
  useEffect(() => {
    isInitializedRef.current = false
    
    if (currentWorkspace && currentWorkspace.todos.length > 0 && !isInitializedRef.current) {
      const todosWithDates = currentWorkspace.todos.map((todo: any) => ({
        ...todo,
        createdAt: new Date(todo.createdAt)
      }))
      setTodos(todosWithDates)
      isInitializedRef.current = true
    } else if (currentWorkspace && !isInitializedRef.current) {
      // Initialize with sample todos if none exist
      const sampleTodos: TodoItem[] = [
        {
          id: '1',
          text: 'Welcome to your todo list!',
          completed: false,
          createdAt: new Date(),
          priority: 'medium'
        }
      ]
      setTodos(sampleTodos)
      isInitializedRef.current = true
    }
  }, [currentWorkspace?.id])

  // Save todos to current workspace whenever they change
  useEffect(() => {
    if (currentWorkspace?.id && todos.length > 0 && isInitializedRef.current) {
      const newTodosString = JSON.stringify(todos)
      
      if (prevTodosRef.current !== newTodosString) {
        prevTodosRef.current = newTodosString
        updateCurrentWorkspaceDebounced({ todos })
      }
    }
  }, [todos, currentWorkspace?.id, updateCurrentWorkspaceDebounced])

  const addTodo = (text: string) => {
    if (!text.trim()) return
    
    const newTodo: TodoItem = {
      id: Date.now().toString(),
      text: text.trim(),
      completed: false,
      createdAt: new Date(),
      priority: 'medium'
    }
    
    setTodos(prev => [...prev, newTodo])
    setNewTodoText('')
  }

  const toggleTodo = (id: string) => {
    setTodos(prev => 
      prev.map(todo => 
        todo.id === id ? { ...todo, completed: !todo.completed } : todo
      )
    )
  }

  const deleteTodo = (id: string) => {
    setTodos(prev => prev.filter(todo => todo.id !== id))
  }

  const updateTodoText = (id: string, text: string) => {
    if (!text.trim()) return
    setTodos(prev => 
      prev.map(todo => 
        todo.id === id ? { ...todo, text: text.trim() } : todo
      )
    )
  }

  const updateTodoPriority = (id: string, priority: 'low' | 'medium' | 'high') => {
    setTodos(prev => 
      prev.map(todo => 
        todo.id === id ? { ...todo, priority } : todo
      )
    )
  }

  const filteredAndSortedTodos = todos
    .filter(todo => {
      if (filter === 'active') return !todo.completed
      if (filter === 'completed') return todo.completed
      return true
    })
    .sort((a, b) => {
      if (sortBy === 'priority') {
        const priorityOrder = { high: 3, medium: 2, low: 1 }
        return priorityOrder[b.priority] - priorityOrder[a.priority]
      }
      return b.createdAt.getTime() - a.createdAt.getTime()
    })

  const priorityColors = {
    low: 'text-green-400',
    medium: 'text-yellow-400',
    high: 'text-red-400'
  }

  const priorityLabels = {
    low: 'Low',
    medium: 'Medium',
    high: 'High'
  }

  return (
    <div className={`bg-white/10 backdrop-blur-xl border border-white/20 rounded-xl p-4 ${className}`}>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-white">Todo List</h3>
        <div className="flex items-center gap-2">
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value as 'all' | 'active' | 'completed')}
            className="bg-white/10 border border-white/20 rounded px-2 py-1 text-sm text-white"
          >
            <option value="all">All</option>
            <option value="active">Active</option>
            <option value="completed">Completed</option>
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'created' | 'priority')}
            className="bg-white/10 border border-white/20 rounded px-2 py-1 text-sm text-white"
          >
            <option value="created">Created</option>
            <option value="priority">Priority</option>
          </select>
        </div>
      </div>

      {/* Add new todo */}
      <div className="flex gap-2 mb-4">
        <input
          type="text"
          value={newTodoText}
          onChange={(e) => setNewTodoText(e.target.value)}
          onKeyPress={(e) => e.key === 'Enter' && addTodo(newTodoText)}
          placeholder="Add a new todo..."
          className="flex-1 bg-white/10 border border-white/20 rounded px-3 py-2 text-white placeholder-gray-400 outline-none focus:border-blue-400"
        />
        <button
          onClick={() => addTodo(newTodoText)}
          disabled={!newTodoText.trim()}
          className="px-4 py-2 bg-blue-500/20 border border-blue-400/30 text-blue-300 rounded hover:bg-blue-500/30 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          Add
        </button>
      </div>

      {/* Todo list */}
      <div className="space-y-2 max-h-96 overflow-y-auto">
        {filteredAndSortedTodos.map((todo) => (
          <div
            key={todo.id}
            className={`flex items-center gap-3 p-3 rounded-lg border transition-all duration-200 ${
              todo.completed
                ? 'bg-white/5 border-white/10 opacity-60'
                : 'bg-white/10 border-white/20'
            }`}
          >
            <input
              type="checkbox"
              checked={todo.completed}
              onChange={() => toggleTodo(todo.id)}
              className="w-4 h-4 text-blue-500 bg-white/10 border-white/20 rounded focus:ring-blue-400"
            />
            
            <div className="flex-1 min-w-0">
              <input
                type="text"
                value={todo.text}
                onChange={(e) => updateTodoText(todo.id, e.target.value)}
                className={`w-full bg-transparent border-none outline-none ${
                  todo.completed ? 'line-through text-gray-400' : 'text-white'
                }`}
              />
              <div className="text-xs text-gray-400 mt-1">
                {todo.createdAt.toLocaleDateString()}
              </div>
            </div>

            <select
              value={todo.priority}
              onChange={(e) => updateTodoPriority(todo.id, e.target.value as 'low' | 'medium' | 'high')}
              className={`bg-white/10 border border-white/20 rounded px-2 py-1 text-xs ${priorityColors[todo.priority]}`}
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>

            <button
              onClick={() => deleteTodo(todo.id)}
              className="text-gray-400 hover:text-red-400 p-1 rounded transition-colors"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        ))}
      </div>

      {filteredAndSortedTodos.length === 0 && (
        <div className="text-center text-gray-400 py-8">
          {filter === 'all' ? 'No todos yet' : `No ${filter} todos`}
        </div>
      )}
    </div>
  )
}

export default TodoList 