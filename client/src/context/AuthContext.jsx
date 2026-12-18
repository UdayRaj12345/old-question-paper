import { useState, useEffect } from 'react'
import api, { clearStoredToken, setStoredToken } from '../services/api'
import { AuthContext } from './authContextValue'

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  const checkAuth = async () => {
    try {
      const res = await api.get('/auth/profile')
      if (res.data?.success) {
        setUser(res.data.data)
      } else {
        setUser(null)
      }
    } catch {
      setUser(null)
      clearStoredToken()
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    checkAuth()
  }, [])

  const login = async (email, password, remember = true) => {
    const res = await api.post('/auth/login', { email, password })
    if (res.data?.token) {
      setStoredToken(res.data.token, remember)
    }
    setUser(res.data.data)
    return res
  }

  const register = async (formData) => {
    return await api.post('/auth/register', formData)
  }

  const verifyEmail = async (email, otp) => {
    const res = await api.post('/auth/verify-email', { email, otp })
    if (res.data?.token) {
      setStoredToken(res.data.token, true)
    }
    setUser(res.data.data)
    return res
  }

  const resendVerification = async (email) => {
    return await api.post('/auth/resend-verification', { email })
  }

  const updateProfile = async (formData) => {
    const res = await api.put('/auth/profile', formData)
    setUser(res.data.data)
    return res
  }

  const logout = async () => {
    try {
      await api.post('/auth/logout')
    } catch {
      // ignore
    }
    clearStoredToken()
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, register, verifyEmail, resendVerification, updateProfile, checkAuth }}>
      {children}
    </AuthContext.Provider>
  )
}