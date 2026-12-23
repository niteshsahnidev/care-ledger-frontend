import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios'

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL as string | undefined
if (!apiBaseUrl) {
  throw new Error('VITE_API_BASE_URL is missing. Configure it in .env before running CareLedger.')
}

let accessToken: string | null = null
let onUnauthorized: (() => void) | null = null

export function setAccessToken(token: string | null) {
  accessToken = token
}

export function getAccessToken(): string | null {
  return accessToken
}

export function setUnauthorizedHandler(handler: () => void) {
  onUnauthorized = handler
}

export const api = axios.create({
  baseURL: apiBaseUrl,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
})

api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`
  }
  return config
})

let refreshPromise: Promise<string | null> | null = null

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined
    const isAuthEndpoint =
      original?.url?.includes('/auth/login') ||
      original?.url?.includes('/auth/refresh') ||
      original?.url?.includes('/auth/forgot-password') ||
      original?.url?.includes('/auth/reset-password') ||
      original?.url?.includes('/auth/verify-reset-token')

    if (error.response?.status === 401 && original && !original._retry && !isAuthEndpoint) {
      original._retry = true
      try {
        if (!refreshPromise) {
          refreshPromise = axios
            .post(`${apiBaseUrl}/auth/refresh`, {}, { withCredentials: true })
            .then((res) => {
              const token = res.data?.data?.accessToken as string | undefined
              if (token) {
                setAccessToken(token)
                return token
              }
              return null
            })
            .catch(() => null)
            .finally(() => {
              refreshPromise = null
            })
        }

        const newToken = await refreshPromise
        if (newToken) {
          original.headers.Authorization = `Bearer ${newToken}`
          return api(original)
        }
      } catch {
        // Fall through to unauthorized handler
      }

      setAccessToken(null)
      onUnauthorized?.()
    }

    return Promise.reject(error)
  }
)

export function extractErrorMessage(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as { error?: { message?: string; details?: Array<{ message: string }> } } | undefined
    if (data?.error?.details?.length) {
      return data.error.details.map((d) => d.message).join(' ')
    }
    if (data?.error?.message) {
      return data.error.message
    }
    if (err.message) {
      return err.message
    }
  }
  if (err instanceof Error) return err.message
  return 'Request failed. Try again.'
}
