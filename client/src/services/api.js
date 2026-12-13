import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000,
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('configvault_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('configvault_token')
      window.dispatchEvent(new Event('configvault:unauthorized'))
    }
    return Promise.reject(error)
  },
)

export function errorMessage(error) {
  return error.response?.data?.message || error.message || 'Something went wrong'
}

export default api
