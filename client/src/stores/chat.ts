import { defineStore } from 'pinia'
import { ref } from 'vue'
import { chatApi } from '@/api'

export interface Message {
  type: 'human' | 'ai' | 'system'
  content: string
  timestamp: string
  ragTrace?: any
}

export interface Session {
  sessionId: string
  updatedAt: string
  messageCount: number
}

export const useChatStore = defineStore('chat', () => {
  const messages = ref<Message[]>([])
  const sessions = ref<Session[]>([])
  const currentSessionId = ref<string>(`session_${Date.now()}`)
  const isLoading = ref(false)

  async function fetchSessions() {
    const { data } = await chatApi.getSessions()
    sessions.value = data.sessions
  }

  async function fetchMessages(sessionId: string) {
    const { data } = await chatApi.getSessionMessages(sessionId)
    messages.value = data.messages
  }

  async function sendMessage(content: string) {
    isLoading.value = true
    try {
      const { data } = await chatApi.chat(content, currentSessionId.value)
      messages.value.push({
        type: 'human',
        content,
        timestamp: new Date().toISOString(),
      })
      messages.value.push({
        type: 'ai',
        content: data.response,
        timestamp: new Date().toISOString(),
        ragTrace: data.ragTrace,
      })
    } finally {
      isLoading.value = false
    }
  }

  async function deleteSession(sessionId: string) {
    await chatApi.deleteSession(sessionId)
    sessions.value = sessions.value.filter((s) => s.sessionId !== sessionId)
  }

  function newSession() {
    currentSessionId.value = `session_${Date.now()}`
    messages.value = []
  }

  return {
    messages,
    sessions,
    currentSessionId,
    isLoading,
    fetchSessions,
    fetchMessages,
    sendMessage,
    deleteSession,
    newSession,
  }
})
