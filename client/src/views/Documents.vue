<template>
  <el-container class="documents-page">
    <el-header class="page-header" height="60px">
      <div class="header-left">
        <el-button text @click="router.push('/')">
          <el-icon><ArrowLeft /></el-icon>
          返回对话
        </el-button>
        <el-divider direction="vertical" />
        <h3>文档管理</h3>
      </div>
    </el-header>

    <el-main>
      <el-card class="upload-card" shadow="never">
        <template #header>
          <div class="card-header">
            <span>上传文档</span>
            <el-tag type="info" size="small">支持 PDF、Word、Excel</el-tag>
          </div>
        </template>
        <el-upload
          ref="uploadRef"
          drag
          :auto-upload="false"
          :limit="1"
          :on-change="handleFileChange"
          :on-exceed="handleExceed"
          accept=".pdf,.docx,.doc,.xlsx,.xls"
          class="upload-area"
        >
          <el-icon class="upload-icon"><UploadFilled /></el-icon>
          <div class="el-upload__text">
            将文件拖到此处，或 <em>点击上传</em>
          </div>
          <template #tip>
            <div class="el-upload__tip">仅支持 PDF、Word、Excel 格式文件</div>
          </template>
        </el-upload>
        <div class="upload-actions">
          <el-button
            type="primary"
            :loading="uploading"
            :disabled="!selectedFile"
            @click="handleUpload"
          >
            <el-icon><Upload /></el-icon>
            开始上传
          </el-button>
        </div>
      </el-card>

      <el-card class="document-list-card" shadow="never">
        <template #header>
          <div class="card-header">
            <span>已上传文档</span>
            <el-tag size="small">{{ documents.length }} 个文档</el-tag>
          </div>
        </template>

        <el-skeleton v-if="loading" :rows="4" animated />

        <el-empty v-else-if="documents.length === 0" description="暂无文档，请上传文档以开始使用" />

        <div v-else class="document-grid">
          <el-card
            v-for="doc in documents"
            :key="doc.filename"
            shadow="hover"
            class="doc-card"
          >
            <div class="doc-icon">
              <el-icon :size="32" :color="getFileTypeColor(doc.fileType)">
                <Document />
              </el-icon>
            </div>
            <div class="doc-info">
              <div class="doc-name" :title="doc.filename">{{ doc.filename }}</div>
              <div class="doc-meta">
                <el-tag size="small" :type="getFileTypeTag(doc.fileType)" effect="plain">
                  {{ doc.fileType?.toUpperCase() || '未知' }}
                </el-tag>
                <span>{{ doc.chunkCount }} 个分块</span>
              </div>
            </div>
            <div class="doc-actions">
              <el-popconfirm
                title="确定要删除该文档及其所有向量数据吗？"
                confirm-button-text="确定"
                cancel-button-text="取消"
                @confirm="handleDelete(doc.filename)"
              >
                <template #reference>
                  <el-button type="danger" :icon="Delete" circle size="small" />
                </template>
              </el-popconfirm>
            </div>
          </el-card>
        </div>
      </el-card>
    </el-main>
  </el-container>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import type { UploadInstance, UploadFile, UploadFiles, UploadRawFile } from 'element-plus'
import { ArrowLeft, UploadFilled, Upload, Document, Delete } from '@element-plus/icons-vue'
import { documentApi } from '@/api'

const router = useRouter()
const documents = ref<any[]>([])
const selectedFile = ref<File | null>(null)
const uploading = ref(false)
const loading = ref(false)
const uploadRef = ref<UploadInstance>()

onMounted(() => {
  fetchDocuments()
})

async function fetchDocuments() {
  loading.value = true
  try {
    const { data } = await documentApi.list()
    documents.value = data.documents
  } catch (error) {
    ElMessage.error('获取文档列表失败')
  } finally {
    loading.value = false
  }
}

function handleFileChange(file: UploadFile) {
  selectedFile.value = file.raw || null
}

function handleExceed() {
  ElMessage.warning('只能上传一个文件，请先移除已选文件')
}

async function handleUpload() {
  if (!selectedFile.value) return

  uploading.value = true
  const formData = new FormData()
  formData.append('file', selectedFile.value)

  try {
    const { data } = await documentApi.upload(formData)
    ElMessage.success(data.message || '上传成功')
    selectedFile.value = null
    uploadRef.value?.clearFiles()
    await fetchDocuments()
  } catch (error: any) {
    const msg = error.response?.data?.message || '上传失败'
    ElMessage.error(msg)
  } finally {
    uploading.value = false
  }
}

async function handleDelete(filename: string) {
  try {
    await documentApi.delete(filename)
    ElMessage.success('删除成功')
    await fetchDocuments()
  } catch (error) {
    ElMessage.error('删除失败')
  }
}

function getFileTypeColor(type: string): string {
  const map: Record<string, string> = {
    pdf: '#f56c6c',
    docx: '#409eff',
    doc: '#409eff',
    xlsx: '#67c23a',
    xls: '#67c23a',
  }
  return map[type?.toLowerCase()] || '#909399'
}

function getFileTypeTag(type: string): '' | 'success' | 'warning' | 'info' | 'danger' {
  const map: Record<string, '' | 'success' | 'warning' | 'info' | 'danger'> = {
    pdf: 'danger',
    docx: '',
    doc: '',
    xlsx: 'success',
    xls: 'success',
  }
  return map[type?.toLowerCase()] || 'info'
}
</script>

<style scoped>
.documents-page {
  height: 100vh;
  overflow: hidden;
}

.page-header {
  display: flex;
  align-items: center;
  border-bottom: 1px solid #363637;
  background: #0a0a0a;
  padding: 0 24px;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.header-left h3 {
  font-size: 16px;
  font-weight: 600;
}

.page-header :deep(.el-button) {
  color: #a3a6ad;
}

.page-header :deep(.el-button:hover) {
  color: #409eff;
}

.el-main {
  padding: 24px;
  overflow-y: auto;
  background: #141414;
}

.upload-card {
  margin-bottom: 24px;
}

.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.upload-area {
  width: 100%;
}

.upload-area :deep(.el-upload-dragger) {
  background: #0a0a0a;
  border-color: #363637;
  padding: 40px;
}

.upload-area :deep(.el-upload-dragger:hover) {
  border-color: #409eff;
}

.upload-icon {
  font-size: 48px;
  color: #409eff;
  margin-bottom: 12px;
}

.upload-actions {
  margin-top: 16px;
  display: flex;
  justify-content: flex-end;
}

.document-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 16px;
}

.doc-card {
  cursor: default;
}

.doc-card :deep(.el-card__body) {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 16px;
}

.doc-icon {
  flex-shrink: 0;
  width: 48px;
  height: 48px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #1a1a2e;
  border-radius: 8px;
}

.doc-info {
  flex: 1;
  min-width: 0;
}

.doc-name {
  font-size: 14px;
  font-weight: 500;
  color: #e5eaf3;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  margin-bottom: 6px;
}

.doc-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: #a3a6ad;
}

.doc-actions {
  flex-shrink: 0;
}
</style>
