<template>
  <el-container class="layout-container">
    <el-aside width="260px" class="sidebar">
      <div class="sidebar-header">
        <h2 class="brand">SuperMew</h2>
        <el-button type="primary" class="new-chat-btn" @click="handleNewChat">
          <el-icon><Plus /></el-icon>
          <span>新对话</span>
        </el-button>
      </div>

      <el-scrollbar class="session-list">
        <div
          v-for="session in chatStore.sessions"
          :key="session.sessionId"
          :class="['session-item', { active: session.sessionId === chatStore.currentSessionId }]"
          @click="selectSession(session.sessionId)"
        >
          <el-icon class="session-icon"><ChatDotRound /></el-icon>
          <span class="session-name">{{ formatSessionName(session.sessionId) }}</span>
          <el-button
            class="btn-delete"
            type="danger"
            :icon="Delete"
            circle
            size="small"
            @click.stop="handleDeleteSession(session.sessionId)"
          />
        </div>
        <el-empty v-if="chatStore.sessions.length === 0" description="暂无会话" :image-size="60" />
      </el-scrollbar>

      <div class="sidebar-footer">
        <el-dropdown trigger="click" @command="handleCommand">
          <div class="user-info">
            <el-avatar :size="32" class="user-avatar">
              {{ authStore.user?.username?.charAt(0)?.toUpperCase() }}
            </el-avatar>
            <div class="user-meta">
              <span class="user-name">{{ authStore.user?.username }}</span>
              <el-tag size="small" :type="authStore.isAdmin ? 'warning' : 'info'" effect="dark">
                {{ authStore.isAdmin ? '管理员' : '用户' }}
              </el-tag>
            </div>
            <el-icon class="arrow"><ArrowDown /></el-icon>
          </div>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item v-if="authStore.isAdmin" command="documents">
                <el-icon><FolderOpened /></el-icon>
                文档管理
              </el-dropdown-item>
              <el-dropdown-item command="logout" divided>
                <el-icon><SwitchButton /></el-icon>
                退出登录
              </el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
      </div>
    </el-aside>

    <el-main class="main-content">
      <router-view />
    </el-main>
  </el-container>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessageBox } from 'element-plus'
import { Plus, ChatDotRound, Delete, ArrowDown, FolderOpened, SwitchButton } from '@element-plus/icons-vue'
import { useAuthStore } from '@/stores/auth'
import { useChatStore } from '@/stores/chat'

const router = useRouter()
const authStore = useAuthStore()
const chatStore = useChatStore()

onMounted(() => {
  chatStore.fetchSessions()
})

function handleNewChat() {
  chatStore.newSession()
  router.push('/')
}

function selectSession(sessionId: string) {
  chatStore.currentSessionId = sessionId
  chatStore.fetchMessages(sessionId)
}

async function handleDeleteSession(sessionId: string) {
  try {
    await ElMessageBox.confirm('确定要删除这个会话吗？', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning',
    })
    await chatStore.deleteSession(sessionId)
    if (chatStore.currentSessionId === sessionId) {
      chatStore.newSession()
    }
  } catch {}
}

function handleCommand(command: string) {
  if (command === 'logout') {
    authStore.logout()
    router.push('/login')
  } else if (command === 'documents') {
    router.push('/documents')
  }
}

function formatSessionName(sessionId: string): string {
  const session = chatStore.sessions.find(s => s.sessionId === sessionId)
  if (!session) return '新对话'
  const date = new Date(session.updatedAt)
  return `${date.getMonth() + 1}/${date.getDate()} ${date.getHours()}:${String(date.getMinutes()).padStart(2, '0')}`
}
</script>

<style scoped>
.layout-container {
  height: 100vh;
  overflow: hidden;
}

.sidebar {
  background: #0a0a0a;
  border-right: 1px solid #363637;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.sidebar-header {
  padding: 20px 16px 16px;
  border-bottom: 1px solid #363637;
}

.brand {
  font-size: 20px;
  color: #409eff;
  margin-bottom: 14px;
  font-weight: 700;
  text-align: center;
}

.new-chat-btn {
  width: 100%;
}

.session-list {
  flex: 1;
  padding: 8px;
}

.session-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s;
  margin-bottom: 2px;
  color: #a3a6ad;
}

.session-item:hover {
  background: #1d1d1d;
  color: #e5eaf3;
}

.session-item.active {
  background: #409eff;
  color: #fff;
}

.session-icon {
  font-size: 16px;
  flex-shrink: 0;
}

.session-name {
  flex: 1;
  font-size: 13px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.session-item .btn-delete {
  opacity: 0;
  transition: opacity 0.2s;
  flex-shrink: 0;
}

.session-item:hover .btn-delete {
  opacity: 1;
}

.sidebar-footer {
  padding: 12px 16px;
  border-top: 1px solid #363637;
}

.user-info {
  display: flex;
  align-items: center;
  gap: 10px;
  cursor: pointer;
  padding: 6px 8px;
  border-radius: 8px;
  transition: background 0.2s;
}

.user-info:hover {
  background: #1d1d1d;
}

.user-avatar {
  background: #409eff;
  color: #fff;
  font-weight: 600;
  flex-shrink: 0;
}

.user-meta {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.user-name {
  font-size: 14px;
  font-weight: 500;
  color: #e5eaf3;
}

.arrow {
  color: #a3a6ad;
}

.main-content {
  padding: 0;
  overflow: hidden;
  background: #141414;
}
</style>
