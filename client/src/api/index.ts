import axios from 'axios'
import { useAuthStore } from '@/stores/auth'

const api = axios.create({
  baseURL: '/api',
  timeout: 30000,
})

api.interceptors.request.use((config) => {
  const authStore = useAuthStore()
  if (authStore.token) {
    config.headers.Authorization = `Bearer ${authStore.token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const authStore = useAuthStore()
      authStore.logout()
      window.location.href = '/login'
    }
    return Promise.reject(error)
  }
)

export const authApi = {
  login: (username: string, password: string) =>
    api.post('/auth/login', { username, password }),

  register: (username: string, password: string, role?: string, adminCode?: string) =>
    api.post('/auth/register', { username, password, role, adminCode }),

  getMe: () => api.get('/auth/me'),
}

export const chatApi = {
  getSessions: () => api.get('/sessions'),

  getSessionMessages: (sessionId: string) =>
    api.get(`/sessions/${sessionId}`),

  deleteSession: (sessionId: string) =>
    api.delete(`/sessions/${sessionId}`),

  chat: (message: string, sessionId?: string) =>
    api.post('/chat', { message, sessionId }),

  chatStream: (message: string, sessionId?: string) => {
    return new EventSource(`/api/chat/stream?message=${encodeURIComponent(message)}&sessionId=${sessionId || 'default'}`)
  },
}

export const documentApi = {
  list: () => api.get('/documents'),

  upload: (formData: FormData) =>
    api.post('/documents/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),

  delete: (filename: string) =>
    api.delete(`/documents/${filename}`),
}

export default api
