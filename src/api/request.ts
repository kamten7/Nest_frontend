import axios from 'axios'
import { ElMessage } from 'element-plus'

const env = ((import.meta as any).env || {}) as Record<string, string | undefined>
const pageHost = typeof window !== 'undefined' ? window.location.hostname : 'localhost'
const pageOrigin = typeof window !== 'undefined' ? window.location.origin : `http://${pageHost}`
const backendHost = env.VITE_BACKEND_HOST || pageHost || 'localhost'

function resolveApiBaseUrl(): string {
  const explicit = env.VITE_API_BASE_URL
  if (!explicit) {
    return `http://${backendHost}:${env.VITE_HTTP_PORT || '8080'}`
  }
  if (/^https?:\/\//i.test(explicit)) {
    return explicit.replace(/\/$/, '')
  }
  return new URL(explicit, pageOrigin).toString().replace(/\/$/, '')
}

function resolveWsBaseUrl(): string {
  const explicit = env.VITE_WS_BASE_URL
  const wsProtocol = typeof window !== 'undefined' && window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  if (explicit === 'same-origin' || explicit === '/') {
    const host = typeof window !== 'undefined' ? window.location.host : backendHost
    return `${wsProtocol}//${host}`
  }
  if (explicit && /^wss?:\/\//i.test(explicit)) {
    return explicit.replace(/\/$/, '')
  }
  if (explicit) {
    const host = typeof window !== 'undefined' ? window.location.host : backendHost
    return `${wsProtocol}//${host}${explicit.startsWith('/') ? explicit : `/${explicit}`}`.replace(/\/$/, '')
  }
  return `${wsProtocol}//${backendHost}:${env.VITE_WS_PORT || '8081'}`
}

export const apiBaseUrl = resolveApiBaseUrl()

export const wsBaseUrl = resolveWsBaseUrl()

const request = axios.create({
  baseURL: apiBaseUrl,
  timeout: 15000,
})

request.interceptors.request.use((config) => {
  const token = localStorage.getItem('adminToken')
  if (token) {
    config.headers['token'] = token
  }
  return config
})

request.interceptors.response.use(
  (res) => {
    const body = res.data
    if (body.code === 1) {
      return body
    }
    ElMessage.error(body.msg || '请求失败')
    return Promise.reject(new Error(body.msg))
  },
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('adminToken')
      window.location.href = '/landlord/login'
      ElMessage.error('登录已过期，请重新登录')
    } else if (err.response?.status === 403) {
      ElMessage.error('无权限操作')
    } else {
      ElMessage.error(err.message || '网络异常')
    }
    return Promise.reject(err)
  }
)

export default request
