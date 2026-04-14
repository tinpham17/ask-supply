"use client"

import { useState, useEffect, useRef } from 'react'
import { BotMessageSquare, X, MessageSquare, Plus, Trash2, Send } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { AiResponse, Message, ConversationWithMessages } from '@/lib/types'

export function AiSidebar({ isOpen, onOpenChange }: { isOpen: boolean; onOpenChange: (open: boolean) => void }) {
  const [showConversations, setShowConversations] = useState(false)
  const [conversations, setConversations] = useState<ConversationWithMessages[]>([])
  const [currentConversation, setCurrentConversation] = useState<ConversationWithMessages | null>(null)
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  // Load conversations from API
  const loadConversations = async () => {
    try {
      const response = await fetch('/api/conversations')
      if (!response.ok) throw new Error('Failed to fetch conversations')
      const data = await response.json()
      const formattedConversations = data.conversations.map((c: {
        id: string
        title: string
        created_at: string
        updated_at: string
        messages: Array<{
          id: string
          role: string
          content: string
          source_data: unknown
          confidence: string
          created_at: string
        }>
      }) => {
        const messages: Message[] = c.messages.map((m) => ({
          id: m.id,
          role: m.role as 'user' | 'assistant',
          content: m.content,
          timestamp: new Date(m.created_at),
          response: m.role === 'assistant' ? {
            answer: m.content,
            sourceData: m.source_data as Array<{ type: string; data: unknown }> || [],
            confidence: m.confidence as 'high' | 'medium' | 'low'
          } as AiResponse : undefined
        }))
        return {
          id: c.id,
          title: c.title,
          messages: messages.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime()),
          createdAt: new Date(c.created_at),
          updatedAt: new Date(c.updated_at)
        }
      })
      // Deduplicate conversations by ID using Map
      const conversationMap = new Map<string, ConversationWithMessages>()
      formattedConversations.forEach((conv: ConversationWithMessages) => {
        conversationMap.set(conv.id, conv)
      })
      setConversations(Array.from(conversationMap.values()))
    } catch {
      setError('Failed to load conversations')
    }
  }

  // Load conversations when sidebar opens
  useEffect(() => {
    if (isOpen) {
      loadConversations()
    }
  }, [isOpen, onOpenChange])

  // Load conversation details when selected
  const loadConversationDetails = async (conversationId: string) => {
    try {
      const response = await fetch(`/api/conversations/${conversationId}`)
      if (!response.ok) throw new Error('Failed to fetch conversation')
      const data = await response.json()
      const conversation = data.conversation as {
        id: string
        title: string
        created_at: string
        updated_at: string
        messages: Array<{
          id: string
          role: string
          content: string
          source_data: unknown
          confidence: string
          created_at: string
        }>
      }
      const messages: Message[] = conversation.messages.map((m) => ({
        id: m.id,
        role: m.role as 'user' | 'assistant',
        content: m.content,
        timestamp: new Date(m.created_at),
        response: m.role === 'assistant' ? {
          answer: m.content,
          sourceData: m.source_data as Array<{ type: string; data: unknown }> || [],
          confidence: m.confidence as 'high' | 'medium' | 'low'
        } as AiResponse : undefined
      }))
      const formattedConversation = {
        id: conversation.id,
        title: conversation.title,
        messages: messages.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime()),
        createdAt: new Date(conversation.created_at),
        updatedAt: new Date(conversation.updated_at)
      }
      setCurrentConversation(formattedConversation)
    } catch {
      setError('Failed to load conversation details')
    }
  }

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [currentConversation?.messages])

  const createNewConversation = async () => {
    try {
      const response = await fetch('/api/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: 'New Conversation' })
      })

      if (!response.ok) throw new Error('Failed to create conversation')

      const data = await response.json()
      const newConversation: ConversationWithMessages = {
        id: data.conversation.id,
        title: data.conversation.title,
        messages: [],
        createdAt: new Date(data.conversation.created_at),
        updatedAt: new Date(data.conversation.updated_at)
      }
      setConversations(prev => [newConversation, ...prev])
      setCurrentConversation(newConversation)
      setShowConversations(false)
    } catch {
      setError('Failed to create conversation')
    }
  }

  const selectConversation = (conversation: ConversationWithMessages) => {
    loadConversationDetails(conversation.id)
    setShowConversations(false)
  }

  const deleteConversation = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation()
    try {
      const response = await fetch(`/api/conversations/${id}`, {
        method: 'DELETE'
      })
      if (!response.ok) throw new Error('Failed to delete conversation')
      setConversations(prev => prev.filter(c => c.id !== id))
      if (currentConversation?.id === id) {
        setCurrentConversation(null)
      }
    } catch {
      setError('Failed to delete conversation')
    }
  }

  const sendMessage = async () => {
    if (!input.trim() || !currentConversation || isLoading) return

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: input,
      timestamp: new Date()
    }

    const updatedConversation = {
      ...currentConversation,
      messages: [...currentConversation.messages, userMessage],
      updatedAt: new Date(),
      title: currentConversation.messages.length === 0 ? input.slice(0, 30) + (input.length > 30 ? '...' : '') : currentConversation.title
    }

    setCurrentConversation(updatedConversation)
    setInput('')
    setIsLoading(true)
    setError(null)
    setShowConversations(false) // Force stay on chat panel during loading

    try {
      const response = await fetch('/api/ai/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: input })
      })

      if (!response.ok) {
        // AI failed, use friendly error message
        const answer = 'I apologize, but I encountered an error processing your request. This might be due to a temporary issue with the AI service. Please try again later.'

        // Save user message
        await fetch(`/api/conversations/${currentConversation.id}/messages`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            role: 'user',
            content: input
          })
        })

        // Save assistant message
        await fetch(`/api/conversations/${currentConversation.id}/messages`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            role: 'assistant',
            content: answer,
            sourceData: [],
            confidence: 'low'
          })
        })

        const assistantMessage: Message = {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content: answer,
          timestamp: new Date(),
          response: {
            answer,
            sourceData: [],
            confidence: 'low'
          }
        }

        const finalConversation = {
          ...updatedConversation,
          messages: [...updatedConversation.messages, assistantMessage],
          updatedAt: new Date()
        }

        setCurrentConversation(finalConversation)
        setConversations(prev => prev.map(c => c.id === finalConversation.id ? finalConversation : c))
        setIsLoading(false)
        return
      }

      // Handle streaming response
      const reader = response.body?.getReader()
      const decoder = new TextDecoder()
      let fullAnswer = ''
      let sourceData: Array<{ type: string; data: unknown }> = []
      let confidence: 'high' | 'medium' | 'low' = 'medium'
      let firstChunkReceived = false

      // Create initial assistant message with "Thinking..."
      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: 'Thinking...',
        timestamp: new Date(),
        response: {
          answer: '',
          sourceData: [],
          confidence: 'medium'
        }
      }

      const conversationWithStreaming = {
        ...updatedConversation,
        messages: [...updatedConversation.messages, assistantMessage],
        updatedAt: new Date()
      }

      setCurrentConversation(conversationWithStreaming)

      // Small delay to ensure "Thinking..." is rendered
      await new Promise(resolve => setTimeout(resolve, 100))

      if (reader) {
        while (true) {
          const { done, value } = await reader.read()
          if (done) break

          const chunk = decoder.decode(value)
          const lines = chunk.split('\n')

          for (const line of lines) {
            if (line.startsWith('data: ')) {
              try {
                const data = JSON.parse(line.slice(6))

                if (data.type === 'content') {
                  fullAnswer += data.content
                  if (!firstChunkReceived) {
                    firstChunkReceived = true
                  }
                  setCurrentConversation(prev => {
                    if (!prev) return prev
                    const updatedMessages = prev.messages.map(msg =>
                      msg.id === assistantMessage.id
                        ? { ...msg, content: fullAnswer, response: { ...msg.response!, answer: fullAnswer } }
                        : msg
                    )
                    return { ...prev, messages: updatedMessages }
                  })
                } else if (data.type === 'done') {
                  sourceData = data.sourceData
                  confidence = data.confidence
                  fullAnswer = data.content || fullAnswer
                } else if (data.type === 'error') {
                  throw new Error(data.error)
                }
              } catch {
                // Skip invalid JSON
              }
            }
          }
        }
      }

      // Save user message to database
      await fetch(`/api/conversations/${currentConversation.id}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: 'user',
          content: input
        })
      })

      // Save assistant message to database
      await fetch(`/api/conversations/${currentConversation.id}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: 'assistant',
          content: fullAnswer,
          sourceData,
          confidence
        })
      })

      const finalAssistantMessage: Message = {
        id: assistantMessage.id,
        role: 'assistant',
        content: fullAnswer,
        timestamp: new Date(),
        response: {
          answer: fullAnswer,
          sourceData,
          confidence
        }
      }

      const finalConversation = {
        ...conversationWithStreaming,
        messages: conversationWithStreaming.messages.map(msg =>
          msg.id === assistantMessage.id ? finalAssistantMessage : msg
        ),
        updatedAt: new Date()
      }

      setCurrentConversation(finalConversation)
      setConversations(prev => prev.map(c => c.id === finalConversation.id ? finalConversation : c))

    } catch {
      // Unexpected error, still save user message and error response
      // Save user message
      await fetch(`/api/conversations/${currentConversation.id}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: 'user',
          content: input
        })
      })

      // Save assistant message
      await fetch(`/api/conversations/${currentConversation.id}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: 'assistant',
          content: 'I apologize, but I encountered an unexpected error. Please try again.',
          sourceData: [],
          confidence: 'low'
        })
      })

      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: 'I apologize, but I encountered an unexpected error. Please try again.',
        timestamp: new Date(),
        response: {
          answer: 'I apologize, but I encountered an unexpected error. Please try again.',
          sourceData: [],
          confidence: 'low'
        }
      }

      const finalConversation = {
        ...updatedConversation,
        messages: [...updatedConversation.messages, assistantMessage],
        updatedAt: new Date()
      }

      setCurrentConversation(finalConversation)
      setConversations(prev => prev.map(c => c.id === finalConversation.id ? finalConversation : c))
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <>
      {/* Sidebar */}
      {isOpen && (
        <div className="fixed right-0 top-0 h-full w-[450px] bg-white border-l shadow-xl z-50 flex flex-col">
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b">
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold">Assistant</h2>
              {isLoading && (
                <span className="text-xs text-gray-500">Processing...</span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowConversations(!showConversations)}
                disabled={isLoading}
              >
                <MessageSquare className="h-4 w-4 mr-2" />
                History
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={createNewConversation}
                disabled={isLoading}
              >
                <Plus className="h-4 w-4 mr-2" />
                New
              </Button>
              <Button
                onClick={() => onOpenChange(false)}
                variant="ghost"
                size="icon"
              >
                <X className="h-5 w-5" />
              </Button>
            </div>
          </div>

          {/* Conversations Panel */}
          {showConversations && (
            <div className="flex-1 overflow-y-auto p-3">
              <h3 className="font-semibold mb-3 text-sm">Conversations</h3>
              <div className="space-y-1">
                {conversations.map(conversation => (
                  <div
                    key={conversation.id}
                    className={`flex items-center gap-2 p-2 rounded-md cursor-pointer hover:bg-gray-50 transition-colors ${
                      currentConversation?.id === conversation.id ? 'bg-gray-100' : ''
                    }`}
                    onClick={() => selectConversation(conversation)}
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{conversation.title}</p>
                      <p className="text-xs text-gray-500">
                        {conversation.messages.length} messages
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 flex-shrink-0"
                      onClick={(e) => deleteConversation(e, conversation.id)}
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Chat Panel */}
          {!showConversations && (
            <>
              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-4" ref={scrollRef}>
                {!currentConversation ? (
                  <div className="text-center text-gray-500 mt-20">
                    <BotMessageSquare className="h-12 w-12 mx-auto mb-4 text-gray-400" />
                    <p className="text-sm">Select or create a conversation to start chatting</p>
                  </div>
                ) : currentConversation.messages.length === 0 ? (
                  <div className="text-center text-gray-500 mt-20">
                    <BotMessageSquare className="h-12 w-12 mx-auto mb-4 text-gray-400" />
                    <p className="text-sm">Ask about products, prices, stock, and more</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {currentConversation.messages.map(message => (
                      <div
                        key={message.id}
                        className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[85%] rounded-lg p-3 ${
                            message.role === 'user'
                              ? 'bg-blue-600 text-white'
                              : 'bg-gray-100 text-gray-900'
                          }`}
                        >
                          <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                          {message.response && (
                            <div className="mt-3 space-y-2">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-medium opacity-90">Confidence:</span>
                                <Badge
                                  variant={
                                    message.response.confidence === 'high'
                                      ? 'default'
                                      : message.response.confidence === 'medium'
                                      ? 'secondary'
                                      : 'destructive'
                                  }
                                  className="text-xs"
                                >
                                  {message.response.confidence}
                                </Badge>
                              </div>
                              {message.response.sourceData.length > 0 && (
                                <div className="text-xs opacity-90">
                                  <span className="font-medium">Source:</span>{' '}
                                  {message.response.sourceData.map(s => `${s.type}: ${Array.isArray(s.data) ? s.data.length : 0} records`).join(', ')}
                                </div>
                              )}
                            </div>
                          )}
                          <p className="text-xs opacity-70 mt-2">
                            {message.timestamp.toLocaleTimeString()}
                          </p>
                        </div>
                      </div>
                    ))}
                    {isLoading && !currentConversation?.messages.some(m => m.role === 'assistant' && m.content === 'Thinking...') && (
                      <div className="flex justify-start">
                        <div className="bg-gray-100 rounded-lg p-3">
                          <div className="flex gap-1">
                            <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" />
                            <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce delay-100" />
                            <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce delay-200" />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Error */}
              {error && (
                <div className="px-4 pb-2">
                  <div className="text-sm text-red-600 bg-red-50 p-3 rounded-md border border-red-200">
                    {error}
                  </div>
                </div>
              )}

              {/* Input */}
              <div className="p-4 border-t">
                <div className="flex gap-2">
                  <Input
                    placeholder="Ask about products, prices, stock..."
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyPress={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault()
                        sendMessage()
                      }
                    }}
                    disabled={!currentConversation}
                    className="flex-1"
                  />
                  <Button
                    onClick={sendMessage}
                    disabled={!input.trim() || !currentConversation || isLoading}
                    size="icon"
                  >
                    <Send className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </>
  )
}
