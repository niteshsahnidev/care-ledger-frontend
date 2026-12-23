import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api, setAccessToken, setUnauthorizedHandler } from '@/api/client'
import type { ApiResponse, AuthUser } from '@/types'

interface AuthContextValue {
  user: AuthUser | null
  isLoading: boolean
  isSuperAdmin: boolean
  hasPermission: (permission: string) => boolean
  login: (email: string, password: string) => Promise<AuthUser>
  logout: () => Promise<void>
  refreshUser: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  const clearSession = useCallback(() => {
    setAccessToken(null)
    setUser(null)
  }, [])

  useEffect(() => {
    setUnauthorizedHandler(clearSession)
  }, [clearSession])

  const refreshUser = useCallback(async () => {
    try {
      const res = await api.post<ApiResponse<{ accessToken: string; user: AuthUser }>>('/auth/refresh')
      setAccessToken(res.data.data.accessToken)
      setUser(res.data.data.user)
    } catch {
      clearSession()
    } finally {
      setIsLoading(false)
    }
  }, [clearSession])

  useEffect(() => {
    let active = true
    api
      .post<ApiResponse<{ accessToken: string; user: AuthUser }>>('/auth/refresh')
      .then((res) => {
        if (!active) return
        setAccessToken(res.data.data.accessToken)
        setUser(res.data.data.user)
      })
      .catch(() => {
        if (!active) return
        clearSession()
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [clearSession])

  const login = useCallback(async (email: string, password: string): Promise<AuthUser> => {
    const res = await api.post<ApiResponse<{ accessToken: string; user: AuthUser }>>('/auth/login', {
      email,
      password,
    })
    setAccessToken(res.data.data.accessToken)
    setUser(res.data.data.user)
    return res.data.data.user
  }, [])

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout')
    } finally {
      clearSession()
    }
  }, [clearSession])

  const isSuperAdmin = user?.isSuperAdmin === true

  const hasPermission = useCallback(
    (permission: string) => {
      if (!user) return false
      if (isSuperAdmin) return true
      return user.permissions.includes(permission)
    },
    [user, isSuperAdmin]
  )

  return (
    <AuthContext.Provider value={{ user, isLoading, isSuperAdmin, hasPermission, login, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
