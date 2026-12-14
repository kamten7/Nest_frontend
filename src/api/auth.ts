import request from './request'

export function adminLogout() {
  return request.post('/admin/auth/logout')
}
