import axios from 'axios'

export const getStoredToken = () =>
  localStorage.getItem('token') || sessionStorage.getItem('token')

export const setStoredToken = (token, remember = true) => {
  localStorage.removeItem('token')
  sessionStorage.removeItem('token')
  if (token) {
    if (remember) localStorage.setItem('token', token)
    else sessionStorage.setItem('token', token)
  }
}

export const clearStoredToken = () => {
  localStorage.removeItem('token')
  sessionStorage.removeItem('token')
}

export const getApiBaseUrl = () => {
  const configuredUrl = import.meta.env.VITE_API_URL?.trim()
  if (configuredUrl) return configuredUrl.replace(/\/$/, '')
  if (import.meta.env.DEV) return '/api'
  return 'https://paperhub-api-lzjq.onrender.com/api'
}

const api = axios.create({
  baseURL: getApiBaseUrl(),
  withCredentials: true,
})

// Attach token from localStorage if present
api.interceptors.request.use((config) => {
  const token = getStoredToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      clearStoredToken()
    }
    return Promise.reject(err)
  }
)

export const getPapers = async (params = {}) => {
  const { data } = await api.get('/papers', { params })
  return data
}

export const getPaper = async (id) => {
  const { data } = await api.get(`/papers/${id}`)
  return data.data
}

export const getApiHealth = async () => {
  const { data } = await api.get('/health')
  return data
}

export const getUniversities = async () => {
  const { data } = await api.get('/academic/universities')
  return data.data
}

export const getCourses = async () => {
  const { data } = await api.get('/academic/courses')
  return data.data
}

export const getSubjects = async () => {
  const { data } = await api.get('/academic/subjects')
  return data.data
}

export default api