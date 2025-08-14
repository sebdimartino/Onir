'use client'

import React, { useState, useRef, useEffect } from 'react'
import Link from 'next/link'
import { useWorkspace } from '../components/WorkspaceContext'

// Type declarations for Web Speech API
interface SpeechRecognition extends EventTarget {
  continuous: boolean
  interimResults: boolean
  lang: string
  start(): void
  stop(): void
  onstart: ((this: SpeechRecognition, ev: Event) => any) | null
  onend: ((this: SpeechRecognition, ev: Event) => any) | null
  onresult: ((this: SpeechRecognition, ev: SpeechRecognitionEvent) => any) | null
  onerror: ((this: SpeechRecognition, ev: SpeechRecognitionErrorEvent) => any) | null
}

interface SpeechRecognitionEvent extends Event {
  resultIndex: number
  results: SpeechRecognitionResultList
}

interface SpeechRecognitionResultList {
  length: number
  [index: number]: SpeechRecognitionResult
}

interface SpeechRecognitionResult {
  isFinal: boolean
  [index: number]: SpeechRecognitionAlternative
}

interface SpeechRecognitionAlternative {
  transcript: string
  confidence: number
}

interface SpeechRecognitionErrorEvent extends Event {
  error: string
}

declare global {
  interface Window {
    SpeechRecognition: new () => SpeechRecognition
    webkitSpeechRecognition: new () => SpeechRecognition
  }
}

export default function Home() {
  const { currentWorkspace } = useWorkspace()
  const [inputValue, setInputValue] = useState('')
  const [isListening, setIsListening] = useState(false)
  const [isSupported, setIsSupported] = useState(false)
  const [showTooltip, setShowTooltip] = useState(false)
  const recognitionRef = useRef<any>(null)

  useEffect(() => {
    // Check if Web Speech API is supported
    const SpeechRecognition = window.SpeechRecognition || (window as any).webkitSpeechRecognition
    if (SpeechRecognition) {
      setIsSupported(true)
      recognitionRef.current = new SpeechRecognition()
      recognitionRef.current.continuous = false
      recognitionRef.current.interimResults = true
      recognitionRef.current.lang = 'en-US'

      recognitionRef.current.onstart = () => {
        setIsListening(true)
      }

      recognitionRef.current.onend = () => {
        setIsListening(false)
      }

      recognitionRef.current.onresult = (event: any) => {
        let finalTranscript = ''
        let interimTranscript = ''

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const transcript = event.results[i][0].transcript
          if (event.results[i].isFinal) {
            finalTranscript += transcript
          } else {
            interimTranscript += transcript
          }
        }

        // Update input with interim results
        if (interimTranscript) {
          setInputValue(prev => prev + interimTranscript)
        }

        // Handle final results
        if (finalTranscript) {
          setInputValue(prev => prev + finalTranscript)
          // Auto-trigger submit handler
          handleSubmit()
        }
      }

      recognitionRef.current.onerror = (event: any) => {
        console.error('Speech recognition error:', event.error)
        setIsListening(false)
      }
    }
  }, [])

  const toggleMic = () => {
    if (!isSupported) {
      setShowTooltip(true)
      setTimeout(() => setShowTooltip(false), 3000)
      return
    }

    if (isListening) {
      recognitionRef.current?.stop()
    } else {
      recognitionRef.current?.start()
    }
  }

  const handleSubmit = () => {
    // Handle the submit logic here
    console.log('Submitting:', inputValue)
    // You can add your submit logic here
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInputValue(e.target.value)
  }

  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      handleSubmit()
    }
  }

  return (
    <main className="min-h-screen bg-gradient-to-b from-gray-900 via-gray-800 to-black relative">
      {/* Top-left hamburger menu */}
      <div className="absolute top-6 left-6 z-10">
        <button className="text-gray-400 hover:text-white transition-colors duration-200">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
      </div>

      {/* Top-right workspace link with current workspace name */}
      <div className="absolute top-6 right-6 z-10">
        <Link 
          href="/workspace"
          className="text-gray-400 hover:text-white transition-colors duration-200 px-4 py-2 rounded-lg border border-gray-400/30 hover:border-white/50 hover:bg-white/10"
        >
          {currentWorkspace ? `${currentWorkspace.name} Workspace` : 'Workspace'}
        </Link>
      </div>

      {/* Centered content */}
      <div className="flex flex-col items-center justify-center min-h-screen px-4">
        <h1 className="text-8xl md:text-9xl font-extralight tracking-[0.2em] text-white mb-4">
          ONIR
        </h1>
        <p className="text-xl md:text-2xl text-gray-400 font-light tracking-wide mb-2">
          everything, here
        </p>
        {currentWorkspace && (
          <p className="text-lg text-gray-500 font-light">
            Current: {currentWorkspace.name}
          </p>
        )}
      </div>

      {/* Bottom-center glassmorphism command bar */}
      <div className="absolute bottom-8 left-1/2 transform -translate-x-1/2 w-full max-w-[720px] px-4">
        <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl p-4 shadow-2xl">
          <div className="flex items-center gap-3">
            <input
              type="text"
              value={inputValue}
              onChange={handleInputChange}
              onKeyPress={handleKeyPress}
              placeholder={currentWorkspace ? `Ask me anything in ${currentWorkspace.name}...` : "Ask me anything..."}
              className="flex-1 bg-transparent text-white placeholder-gray-400 outline-none text-lg"
            />
            <button 
              onClick={toggleMic}
              className={`relative text-gray-400 hover:text-white transition-colors duration-200 p-2 ${
                isListening ? 'text-red-400' : ''
              }`}
              title={isSupported ? (isListening ? 'Stop listening' : 'Start listening') : 'Voice not supported'}
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 18.5a6.5 6.5 0 0 0 6.5-6.5v-4a6.5 6.5 0 1 0-13 0v4a6.5 6.5 0 0 0 6.5 6.5Z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 10v2a7 7 0 0 1-14 0v-2" />
                <line strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} x1="12" y1="19" x2="12" y2="23" />
                <line strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} x1="8" y1="23" x2="16" y2="23" />
              </svg>
              {isListening && (
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-2 h-2 bg-red-400 rounded-full animate-pulse"></div>
                </div>
              )}
            </button>
            {showTooltip && !isSupported && (
              <div className="absolute bottom-full right-0 mb-2 px-3 py-2 bg-gray-800 text-white text-sm rounded-lg shadow-lg">
                Voice not supported in this browser.
                <div className="absolute top-full right-4 w-0 h-0 border-l-4 border-r-4 border-t-4 border-transparent border-t-gray-800"></div>
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  )
} 