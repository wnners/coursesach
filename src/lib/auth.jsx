import { useCallback, useEffect, useState } from 'react'
import { api } from './api'
import { AuthContext } from './auth-context'

export function AuthProvider({ children }) {
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)

  const loadProfile = useCallback(async () => {
    try {
      const data = await api('/api/me')
      setProfile(data?.authenticated ? data : null)
      return data?.authenticated ? data : null
    } catch {
      setProfile(null)
      return null
    }
  }, [])

  useEffect(() => {
    let active = true
    api('/api/me')
      .then((data) => active && setProfile(data?.authenticated ? data : null))
      .catch(() => active && setProfile(null))
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
  }, [])

  const login = useCallback(async (username, password) => {
    const data = await api('/api/auth/login', {
      method: 'POST',
      body: { username, password },
    })
    setProfile(data)
    return data
  }, [])

  const register = useCallback(async (name, email, password, phone) => {
    const data = await api('/api/auth/register', {
      method: 'POST',
      body: { name, email, password, phone },
    })
    setProfile(data)
    return data
  }, [])

  const logout = useCallback(async () => {
    await api('/api/auth/logout', { method: 'POST' })
    setProfile(null)
  }, [])

  const googleLogin = useCallback(() => {
    const base = import.meta.env.VITE_API_BASE_URL || ''
    window.location.href = `${base}/api/auth/google/start`
  }, [])

  return (
    <AuthContext.Provider
      value={{
        user: profile,
        profile,
        loading,
        admin: Boolean(profile?.admin),
        login,
        register,
        logout,
        googleLogin,
        refreshProfile: loadProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}
