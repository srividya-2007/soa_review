import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface AuthState {
  accessToken: string | null
  refreshToken: string | null
  userId: string | null
  role: string | null
  fullName: string | null
  isAuthenticated: boolean
  setAuth: (data: {
    accessToken: string
    refreshToken: string
    userId: string
    role: string
    fullName?: string
  }) => void
  setFullName: (fullName: string) => void
  logout: () => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      accessToken: null,
      refreshToken: null,
      userId: null,
      role: null,
      fullName: null,
      isAuthenticated: false,

      setAuth: ({ accessToken, refreshToken, userId, role, fullName }) =>
        set({ accessToken, refreshToken, userId, role, fullName: fullName ?? null, isAuthenticated: true }),

      setFullName: (fullName) => set({ fullName }),

      logout: () =>
        set({ accessToken: null, refreshToken: null, userId: null, role: null, fullName: null, isAuthenticated: false }),
    }),
    { name: 'prosumex-auth' }
  )
)
