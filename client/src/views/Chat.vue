<template>
  <div class="chat-container">
    <div class="chat-header">
      <h3>智能问答</h3>
      <el-button v-if="authStore.isAdmin" text @click="router.push('/documents')">
        <el-icon><FolderOpened /></el-icon>
        文档管理
      </el-button>
    </div>

    <div class="messages-area" ref="messagesContainer">
      <template v-if="chatStore.messages.length === 0">
        <div class="empty-state">
          <el-icon class="empty-icon"><ChatDotRound /></el-icon>
          <h3>开始新对话</h3>
          <p>输入你的问题，AI 将基于知识库为你解答</p>
        </div>
      </template>

      <div
        v-for="(msg, index) in chatStore.messages"
        :key="index"
        :class="['message-wrapper', msg.type]"
      >
        <el-avatar :size="36" class="msg-avatar" :class="msg.type">
          <span>{{ msg.type === 'human' ? 'U' : 'AI' }}</span>
        </el-avatar>
        <div class="msg-body">
          <div class="msg-content markdown-body" v-html="parseMarkdown(msg.content)"></div>
          <div v-if="msg.ragTrace" class="rag-trace">
            <el-collapse>
              <el-collapse-item title="检索信息">
                <pre>{{ JSON.stringify(msg.ragTrace, null, 2) }}</pre>
              </el-collapse-item>
            </el-collapse>
          </div>
          <span class="msg-time">{{ formatTime(msg.timestamp) }}</span>
        </div>
      </div>

      <div v-if="chatStore.isLoading" class="message-wrapper ai">
        <el-avatar :size="36" class="msg-avatar ai"><span>AI</span></el-avatar>
        <div class="msg-body">
          <div class="msg-content loading-content">
            <el-icon class="loading-icon"><Loading /></el-icon>
            <span>思考中...</span>
          </div>
        </div>
      </div>
    </div>

    <div class="input-area">
      <el-input
        v-model="inputMessage"
        type="textarea"
        :autosize="{ minRows: 1, maxRows: 6 }"
        placeholder="输入你的问题... (Enter 发送, Shift+Enter 换行)"
        @keydown.enter.exact.prevent="handleSend"
        :disabled="chatStore.isLoading"
        resize="none"
      />
      <el-button
        type="primary"
        :icon="Promotion"
        :loading="chatStore.isLoading"
        :disabled="!inputMessage.trim()"
        @click="handleSend"
      >
        发送
      </el-button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { marked } from 'marked'
import hljs from 'highlight.js'
import { ChatDotRound, FolderOpened, Loading, Promotion } from '@element-plus/icons-vue'
import { useChatStore } from '@/stores/chat'
import { useAuthStore } from '@/stores/auth'

const router = useRouter()
const chatStore = useChatStore()
const authStore = useAuthStore()
const inputMessage = ref('')
const messagesContainer = ref<HTMLElement | null>(null)

marked.setOptions({
  highlight: (code: string, lang: string) => {
    const language = hljs.getLanguage(lang) ? lang : 'plaintext'
    return hljs.highlight(code, { language }).value
  },
  breaks: true,
  gfm: true,
})

function parseMarkdown(text: string): string {
  return marked.parse(text) as string
}

function formatTime(timestamp: string): string {
  const date = new Date(timestamp)
  return `${date.getHours()}:${String(date.getMinutes()).padStart(2, '0')}`
}

async function handleSend() {
  const message = inputMessage.value.trim()
  if (!message || chatStore.isLoading) return

  inputMessage.value = ''
  await chatStore.sendMessage(message)
  scrollToBottom()
}

function scrollToBottom() {
  nextTick(() => {
    if (messagesContainer.value) {
      messagesContainer.value.scrollTop = messagesContainer.value.scrollHeight
    }
  })
}

watch(() => chatStore.messages.length, () => {
  scrollToBottom()
})
</script>

<style scoped>
.chat-container {
  display: flex;
  flex-direction: column;
  height: 100vh;
}

.chat-header {
  padding: 12px 24px;
  border-bottom: 1px solid #363637;
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: #0a0a0a;
  flex-shrink: 0;
}

.chat-header h3 {
  font-size: 16px;
  font-weight: 600;
}

.messages-area {
  flex: 1;
  overflow-y: auto;
  padding: 24px 10%;
}

.empty-state {
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: #a3a6ad;
}

.empty-icon {
  font-size: 72px;
  color: #409eff;
  margin-bottom: 16px;
  opacity: 0.5;
}

.empty-state h3 {
  font-size: 20px;
  margin-bottom: 8px;
  color: #e5eaf3;
}

.message-wrapper {
  display: flex;
  gap: 12px;
  margin-bottom: 24px;
  align-items: flex-start;
}

.message-wrapper.human {
  flex-direction: row-reverse;
}

.msg-avatar {
  flex-shrink: 0;
  font-weight: 600;
  font-size: 13px;
}

.msg-avatar.human {
  background: #409eff;
  color: #fff;
}

.msg-avatar.ai {
  background: #2d2d2d;
  color: #e5eaf3;
}

.msg-body {
  max-width: 72%;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.message-wrapper.human .msg-body {
  align-items: flex-end;
}

.msg-content {
  padding: 12px 16px;
  border-radius: 12px;
  background: #1d1d1d;
  line-height: 1.7;
  font-size: 14px;
  word-break: break-word;
}

.message-wrapper.human .msg-content {
  background: #409eff;
  color: #fff;
}

.message-wrapper.human .msg-content :deep(p) {
  color: #fff;
}

.loading-content {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #a3a6ad;
}

.loading-icon {
  animation: rotate 1s linear infinite;
}

@keyframes rotate {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

.msg-time {
  font-size: 11px;
  color: #555;
  padding: 0 4px;
}

.rag-trace {
  max-width: 480px;
}

.rag-trace :deep(.el-collapse) {
  border: none;
}

.rag-trace :deep(.el-collapse-item__header) {
  background: transparent;
  border: none;
  color: #409eff;
  font-size: 12px;
  height: 28px;
  line-height: 28px;
}

.rag-trace :deep(.el-collapse-item__wrap) {
  background: #0a0a0a;
  border: none;
}

.rag-trace pre {
  font-size: 11px;
  color: #a3a6ad;
  white-space: pre-wrap;
  word-break: break-all;
  max-height: 300px;
  overflow-y: auto;
}

.input-area {
  padding: 16px 10%;
  border-top: 1px solid #363637;
  display: flex;
  gap: 12px;
  align-items: flex-end;
  background: #0a0a0a;
  flex-shrink: 0;
}

.input-area :deep(.el-textarea__inner) {
  background: #1d1d1d;
  border-color: #363637;
  color: #e5eaf3;
  padding: 10px 14px;
  font-size: 14px;
}

.input-area :deep(.el-textarea__inner:focus) {
  border-color: #409eff;
}

.input-area .el-button {
  height: 40px;
  flex-shrink: 0;
}
</style>
