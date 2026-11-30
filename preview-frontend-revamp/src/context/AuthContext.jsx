import { createContext, useContext, useState, useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { API_ORIGIN, setAccessToken } from '../services/api.js'

const AuthContext = createContext(null)

const API_BASE = API_ORIGIN
const TOKEN_KEY = 'access_token'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const queryClient = useQueryClient()

  // Check session on mount
  useEffect(() => {
    async function checkSession() {
      try {
        // Also send the stored Bearer token, for browsers that block cookies
        const headers = { 'Content-Type': 'application/json' }
        const storedToken = sessionStorage.getItem(TOKEN_KEY)
        if (storedToken) {
          headers['Authorization'] = `Bearer ${storedToken}`
        }
        const res = await fetch(`${API_BASE}/api/auth/status`, {
          credentials: 'include',
          headers,
        })
        if (res.ok) {
          const data = await res.json()
          if (data.authenticated) {
            setUser(data.user)
          } else {
            setAccessToken(null)
          }
        }
      } catch {
        // Network error — stay logged out
      } finally {
        setIsLoading(false)
      }
    }
    checkSession()
  }, [])

  async function login(email, password) {
    const res = await fetch(`${API_BASE}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ email, password }),
    })

    if (!res.ok) {
      const err = await res.json().catch(() => ({}))
      throw new Error(err.detail || 'Login failed')
    }

    const data = await res.json()
    queryClient.clear()
    setUser(data.user)
    if (data.access_token) {
      setAccessToken(data.access_token)
    }
    return data.user
  }

  async function logout() {
    setAccessToken(null)
    try {
      await fetch(`${API_BASE}/api/auth/logout`, {
        method: 'POST',
        credentials: 'include',
      })
    } catch {
      // Best effort
    }
    // Drop every cached query so the next person on this browser starts clean
    queryClient.clear()
    setUser(null)
  }

  const value = {
    user,
    isAuthenticated: !!user,
    isLoading,
    login,
    logout,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
