export type AiResponse = {
  answer: string
  sourceData: Array<{ type: string; data: unknown }>
  confidence: 'high' | 'medium' | 'low'
}

export type Message = {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: Date
  response?: AiResponse
}

export type Conversation = {
  id: string
  title: string
  messages: Message[]
  createdAt: Date
  updatedAt: Date
}

export type ConversationWithMessages = Conversation
