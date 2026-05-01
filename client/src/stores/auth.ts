import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { authApi } from '@/api'

interface User {
  id: number
  username: string
  role: string
}

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string>(localStorage.getItem('accessToken') || '')
  const user = ref<User | null>(null)

  const isAuthenticated = computed(() => !!token.value && !!user.value)
  const isAdmin = computed(() => user.value?.role === 'admin')

  async function login(username: string, password: string) {
    const { data } = await authApi.login(username, password)
    token.value = data.access_token
    user.value = {
      id: 0,
      username: data.username,
      role: data.role,
    }
    localStorage.setItem('accessToken', data.access_token)
  }

  async function register(username: string, password: string, role?: string, adminCode?: string) {
    const { data } = await authApi.register(username, password, role, adminCode)
    token.value = data.access_token
    user.value = {
      id: 0,
      username: data.username,
      role: data.role,
    }
    localStorage.setItem('accessToken', data.access_token)
  }

  async function fetchMe() {
    try {
      const { data } = await authApi.getMe()
      user.value = {
        id: data.id || 0,
        username: data.username,
        role: data.role,
      }
    } catch {
      logout()
    }
  }

  function logout() {
    token.value = ''
    user.value = null
    localStorage.removeItem('accessToken')
  }

  if (token.value) {
    fetchMe()
  }

  return {
    token,
    user,
    isAuthenticated,
    isAdmin,
    login,
    register,
    fetchMe,
    logout,
  }
})
