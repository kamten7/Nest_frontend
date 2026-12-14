<template>
  <div class="landlord-layout">

    <header class="nav-bar">
      <div class="nav-brand">🏠 Nest 安居</div>

      <nav class="nav-links">
        <router-link to="/landlord/map" class="nav-link" active-class="active">
          🗺️ 房源地图
        </router-link>
        <router-link to="/landlord/house/list" class="nav-link" active-class="active">
          🏠 我的房源
        </router-link>
        <router-link to="/landlord/house/create" class="nav-link" active-class="active">
          ➕ 添加房源
        </router-link>
        <router-link to="/landlord/appointment" class="nav-link" active-class="active">
          📅 预约管理
        </router-link>
        <router-link to="/landlord/chat" class="nav-link" active-class="active">
          💬 消息
          <el-badge v-if="unreadCount > 0" :value="unreadCount" class="nav-badge" />
        </router-link>
        <router-link to="/landlord/wallet" class="nav-link" active-class="active">
          💰 钱包
        </router-link>
        <router-link to="/landlord/rent" class="nav-link" active-class="active">
          📋 租房订单
        </router-link>
        <router-link v-if="isPlatformAdmin" to="/landlord/knowledge" class="nav-link" active-class="active">
          📚 知识库
        </router-link>
      </nav>

      <div class="nav-right">
        <router-link to="/landlord/profile" class="nav-link profile-link" active-class="active">
          👤 {{ landlordName }}
        </router-link>
        <el-button text size="small" @click="handleLogout">退出登录</el-button>
      </div>
    </header>

    <main class="nav-main">
      <router-view />
    </main>

    <NotificationHost />
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getAdminUnread } from '@/api/chat'
import { adminLogout } from '@/api/auth'
import { wsBaseUrl } from '@/api/request'
import { decodeJwt } from '@/utils/jwt'
import { useNotificationStore } from '@/stores/notification'
import NotificationHost from '@/components/NotificationHost.vue'

const route = useRoute()
const router = useRouter()
const notificationStore = useNotificationStore()

const landlordName = ref('房东')
const unreadCount = ref(0)
const isPlatformAdmin = ref(false)

async function refreshUnread() {
  try {
    const res: any = await getAdminUnread()
    unreadCount.value = Number(res.data || 0)
  } catch {

  }
}

let ws: WebSocket | null = null
let reconnectTimer: number | null = null
let reconnectAttempts = 0
const MAX_RECONNECT = 5

function connectWebSocket(landlordId: number) {

  if (ws) ws.close()

  const token = localStorage.getItem('adminToken') || ''
  const url = `${wsBaseUrl}/ws/chat/landlord/${landlordId}?token=${token}`
  ws = new WebSocket(url)

  ws.onopen = () => {
    console.log('WebSocket 已连接:', url)
    reconnectAttempts = 0
    refreshUnread()
  }

  ws.onmessage = (event) => {
    try {
      const data = JSON.parse(event.data)

      if (data.type !== 'chat' && data.type !== 'appointment') return

      const title = data.title || (data.type === 'appointment' ? '有新的预约看房请求' : '租客来消息了')
      const content = data.content || ''
      const inChat = route.path.startsWith('/landlord/chat')
      const inCreate = route.path.startsWith('/landlord/house/create')

      const silent = inCreate || (data.type === 'chat' && inChat)
      if (!silent) {

        const isChat = data.type === 'chat'
        notificationStore.push({
          title,
          content,
          type: isChat ? 'chat' : 'appointment',
          duration: 4000,
          onClick: () => {
            if (isChat) {
              router.push({
                path: '/landlord/chat',
                query: data.conversationId ? { conversationId: String(data.conversationId) } : {},
              })
            } else {
              router.push('/landlord/appointment')
            }
          },
        })
      }

      if (data.type === 'chat' && !inChat) {
        refreshUnread()
      }
    } catch (e) {
      console.error('WebSocket 消息解析失败:', e)
    }
  }

  ws.onclose = () => {
    console.log('WebSocket 已断开')

    if (reconnectAttempts < MAX_RECONNECT) {
      reconnectAttempts++
      reconnectTimer = window.setTimeout(() => {
        const token = localStorage.getItem('adminToken')
        const payload = token ? decodeJwt(token) : null
        if (payload?.userId) connectWebSocket(payload.userId)
      }, 3000)
    }
  }

  ws.onerror = (e) => {
    console.error('WebSocket 错误:', e)
  }
}

watch(
  () => route.path,
  (path, oldPath) => {
    if (path.startsWith('/landlord/chat')) {
      unreadCount.value = 0
    } else if (oldPath && oldPath.startsWith('/landlord/chat')) {
      refreshUnread()
    }
  }
)

onMounted(() => {
  const token = localStorage.getItem('adminToken')
  const payload = token ? decodeJwt(token) : null
  isPlatformAdmin.value = payload?.role === 'PLATFORM_ADMIN'
  if (payload?.userId) {

    landlordName.value = '房东' + (payload.userId ?? '')
    connectWebSocket(payload.userId)
    refreshUnread()
  }
})

onBeforeUnmount(() => {
  if (reconnectTimer) clearTimeout(reconnectTimer)
  if (ws) ws.close()
})

async function handleLogout() {
  if (ws) ws.close()
  try {
    await adminLogout()
  } catch {

  }
  localStorage.removeItem('adminToken')
  router.push('/landlord/login')
}
</script>

<style scoped>
.landlord-layout {
  height: 100vh;
  display: flex;
  flex-direction: column;
}

.nav-bar {
  height: 56px;
  display: flex;
  align-items: center;
  padding: 0 20px;
  background: #fff;
  border-bottom: 1px solid #e4e7ed;
  gap: 32px;
  flex-shrink: 0;
  z-index: 1001;
}

.nav-brand {
  font-size: 18px;
  font-weight: 700;
  color: #1a56db;
  white-space: nowrap;
}

.nav-links {
  display: flex;
  gap: 8px;
  flex: 1;
}

.nav-link {
  padding: 8px 16px;
  border-radius: 8px;
  font-size: 14px;
  color: #606266;
  text-decoration: none;
  transition: all 0.2s;
}

.nav-link:hover {
  background: #f5f7fa;
  color: #1a56db;
}

.nav-link.active {
  background: #ecf3ff;
  color: #1a56db;
  font-weight: 600;
}

.nav-badge {
  margin-left: 4px;
}

.nav-right {
  display: flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}

.profile-link {
  padding: 8px 12px;
}

.landlord-name {
  font-size: 14px;
  color: #303133;
}

.nav-main {
  flex: 1;
  overflow: hidden;
  position: relative;
}
</style>
