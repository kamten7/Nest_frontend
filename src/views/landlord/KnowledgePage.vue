<template>
  <div class="knowledge-page">
    <section class="page-head">
      <div>
        <h2>📚 租房知识库</h2>
        <p class="hint">
          上传 Markdown / TXT 后自动切分、本地嵌入并写入 pgvector；AI 找房助手会在知识类问题上按需检索并引用来源。
        </p>
      </div>
      <el-button :loading="loading" @click="loadDocs">刷新</el-button>
    </section>

    <section class="panel">
      <h3>上传文档</h3>
      <div class="upload-row">
        <input type="file" accept=".md,.markdown,.txt" @change="onFileChange" />
        <el-input v-model="form.title" placeholder="标题（可留空，自动取一级标题）" class="w220" />
        <el-input v-model="form.city" placeholder="城市（可空）" class="w140" />
        <el-input v-model="form.district" placeholder="区域（可空）" class="w140" />
        <el-select v-model="form.category" class="w160">
          <el-option label="平台规则 policy" value="policy" />
          <el-option label="FAQ" value="faq" />
          <el-option label="城市介绍 city" value="city" />
          <el-option label="合同 contract" value="contract" />
          <el-option label="防诈骗 safety" value="safety" />
          <el-option label="流程 process" value="process" />
          <el-option label="费用 fees" value="fees" />
        </el-select>
        <el-button type="primary" :loading="uploading" :disabled="!file" @click="handleUpload">
          上传并索引
        </el-button>
      </div>
      <p v-if="file" class="hint">已选择：{{ file.name }}</p>
    </section>

    <section class="panel">
      <div class="table-head">
        <h3>文档列表</h3>
        <span class="hint">共 {{ docs.length }} 篇（当前页）</span>
      </div>
      <el-table :data="docs" v-loading="loading" stripe style="width: 100%">
        <el-table-column prop="id" label="ID" width="70" />
        <el-table-column prop="title" label="标题" min-width="180" />
        <el-table-column prop="category" label="分类" width="100" />
        <el-table-column prop="city" label="城市" width="100" />
        <el-table-column prop="chunkCount" label="分块" width="80" />
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="statusType(row.status)" size="small">{{ statusText(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="errorMsg" label="失败原因" min-width="160" show-overflow-tooltip />
        <el-table-column label="操作" width="180" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" :loading="busyId === row.id" @click="handleReindex(row)">
              重建索引
            </el-button>
            <el-button link type="danger" :loading="busyId === row.id" @click="handleDelete(row)">
              删除
            </el-button>
          </template>
        </el-table-column>
      </el-table>
    </section>

    <section class="panel">
      <h3>检索测试</h3>
      <div class="search-row">
        <el-input
          v-model="searchQuery"
          placeholder="例如：押金什么时候能退？"
          clearable
          @keyup.enter="handleSearch"
        />
        <el-button type="primary" :loading="searching" @click="handleSearch">检索</el-button>
      </div>
      <el-table v-if="hits.length" :data="hits" stripe style="width: 100%; margin-top: 12px">
        <el-table-column prop="title" label="来源" width="200" />
        <el-table-column label="分数" width="80">
          <template #default="{ row }">{{ row.score == null ? '-' : row.score.toFixed(3) }}</template>
        </el-table-column>
        <el-table-column prop="content" label="片段" min-width="320" show-overflow-tooltip />
      </el-table>
      <el-empty v-else-if="searched" description="没有命中，试试换个问法" />
    </section>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  deleteKnowledgeDoc,
  listKnowledgeDocs,
  reindexKnowledgeDoc,
  searchKnowledge,
  uploadKnowledgeDoc,
  type KnowledgeDoc,
  type KnowledgeHit,
} from '@/api/knowledge'

const loading = ref(false)
const uploading = ref(false)
const searching = ref(false)
const searched = ref(false)
const busyId = ref<number | null>(null)
const docs = ref<KnowledgeDoc[]>([])
const hits = ref<KnowledgeHit[]>([])
const file = ref<File | null>(null)
const searchQuery = ref('')

const form = reactive({
  title: '',
  category: 'policy',
  city: '',
  district: '',
})

function onFileChange(event: Event) {
  const input = event.target as HTMLInputElement
  file.value = input.files?.[0] || null
}

async function loadDocs() {
  loading.value = true
  try {
    const res: any = await listKnowledgeDocs()
    docs.value = res.data || []
  } finally {
    loading.value = false
  }
}

async function handleUpload() {
  if (!file.value) return
  uploading.value = true
  try {
    const res: any = await uploadKnowledgeDoc(file.value, { ...form })
    ElMessage.success(res.msg || '上传成功')
    file.value = null
    form.title = ''
    await loadDocs()
  } finally {
    uploading.value = false
  }
}

async function handleReindex(row: KnowledgeDoc) {
  busyId.value = row.id
  try {
    const res: any = await reindexKnowledgeDoc(row.id)
    ElMessage.success(res.msg || '已重建索引')
    await loadDocs()
  } finally {
    busyId.value = null
  }
}

async function handleDelete(row: KnowledgeDoc) {
  await ElMessageBox.confirm(`确定删除《${row.title}》？对应向量也会删除。`, '删除确认', {
    type: 'warning',
  })
  busyId.value = row.id
  try {
    const res: any = await deleteKnowledgeDoc(row.id)
    ElMessage.success(res.msg || '已删除')
    await loadDocs()
  } finally {
    busyId.value = null
  }
}

async function handleSearch() {
  if (!searchQuery.value.trim()) return
  searching.value = true
  searched.value = true
  try {
    const res: any = await searchKnowledge(searchQuery.value.trim(), form.city || undefined)
    hits.value = res.data || []
  } finally {
    searching.value = false
  }
}

function statusText(status: number) {
  return { 0: '待处理', 1: '索引中', 2: '已索引', 3: '失败' }[status] || '未知'
}

function statusType(status: number): 'success' | 'danger' | 'warning' | 'info' {
  if (status === 2) return 'success'
  if (status === 3) return 'danger'
  if (status === 1) return 'warning'
  return 'info'
}

onMounted(loadDocs)
</script>

<style scoped>
.knowledge-page {
  max-width: 1200px;
  margin: 0 auto;
  padding: 24px 16px 60px;
}
.page-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 18px;
}
.page-head h2 {
  margin: 0 0 6px;
}
.hint {
  margin: 0;
  color: #909399;
  font-size: 13px;
  line-height: 1.6;
}
.panel {
  background: #fff;
  border: 1px solid #ebeef5;
  border-radius: 10px;
  padding: 18px;
  margin-bottom: 18px;
}
.panel h3 {
  margin: 0 0 12px;
  font-size: 15px;
}
.upload-row,
.search-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}
.search-row {
  flex-wrap: nowrap;
}
.w220 { width: 220px; }
.w160 { width: 160px; }
.w140 { width: 140px; }
.table-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 10px;
}
</style>
