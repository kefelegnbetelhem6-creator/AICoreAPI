import axios from 'axios'

const configuredApiBase = import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, '') || ''

export const apiClient = axios.create({
  baseURL: `${configuredApiBase}/api`,
  timeout: 30000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
})

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      window.dispatchEvent(new Event('linguistai:unauthorized'))
    }
    return Promise.reject(error)
  },
)

export const api = {
  getHealth: async () => (await apiClient.get('/health')).data,
  register: async (account) => (await apiClient.post('/auth/register', account)).data,
  login: async (credentials) => (await apiClient.post('/auth/login', credentials)).data,
  logout: async () => (await apiClient.post('/auth/logout')).data,
  getSession: async () => (await apiClient.get('/auth/me')).data,
  translate: async (payload) => (await apiClient.post('/v1/process/translate', payload)).data,
  analyze: async (payload) => (await apiClient.post('/v1/process/analyze', payload)).data,
  getStats: async () => (await apiClient.get('/v1/system/stats')).data,
  getLogs: async (limit = 15) => (await apiClient.get('/v1/system/logs', { params: { limit } })).data,
}

export function getApiErrorMessage(error) {
  const detail = error?.response?.data?.detail
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail)) {
    return detail.map((item) => item?.msg).filter(Boolean).join(' ')
  }
  if (error?.code === 'ECONNABORTED') return 'The request timed out. Please try again.'
  if (error?.message === 'Network Error') return 'Unable to reach the API. Check the backend connection.'
  return error?.message || 'The request failed.'
}
