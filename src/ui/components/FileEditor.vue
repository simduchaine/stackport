<script setup lang="ts">
import { ref, onMounted, computed, watch, nextTick } from 'vue'
import { 
  X, 
  Save, 
  FileCode,
  AlertCircle,
  Loader2
} from 'lucide-vue-next'
import Prism from 'prismjs'

// Import Prism languages
import 'prismjs/components/prism-yaml'
import 'prismjs/components/prism-json'
import 'prismjs/components/prism-bash'
import 'prismjs/components/prism-javascript'
import 'prismjs/components/prism-typescript'
import 'prismjs/components/prism-css'
import 'prismjs/components/prism-markdown'
import 'prismjs/components/prism-python'
import 'prismjs/themes/prism-tomorrow.css'

const props = defineProps<{
  sessionId: string
  path: string
  appTheme: 'light' | 'dark'
}>()

const emit = defineEmits(['close', 'saved'])

const content = ref('')
const loading = ref(true)
const saving = ref(false)
const error = ref('')
const editorRef = ref<HTMLTextAreaElement | null>(null)
const preRef = ref<HTMLPreElement | null>(null)

const languageMap: Record<string, string> = {
  'js': 'javascript',
  'ts': 'typescript',
  'json': 'json',
  'yaml': 'yaml',
  'yml': 'yaml',
  'sh': 'bash',
  'bash': 'bash',
  'py': 'python',
  'md': 'markdown',
  'css': 'css',
  'html': 'html',
  'vue': 'html',
  'env': 'bash'
}

const language = computed(() => {
  const ext = props.path.split('.').pop()?.toLowerCase() || ''
  return languageMap[ext] || 'plain'
})

const highlightedCode = computed(() => {
  if (language.value === 'plain') return content.value
  return Prism.highlight(content.value, Prism.languages[language.value], language.value)
})

const loadFile = async () => {
  loading.value = true
  error.value = ''
  try {
    const { electronAPI } = (window as any)
    const result = await electronAPI.sftpRead(props.sessionId, props.path)
    content.value = result
    
    // Trigger highlight after load
    nextTick(() => {
       Prism.highlightAll()
    })
  } catch (err: any) {
    error.value = err.message || 'Failed to read file'
  } finally {
    loading.value = false
  }
}

const saveFile = async () => {
  if (saving.value) return
  saving.value = true
  error.value = ''
  try {
    const { electronAPI } = (window as any)
    await electronAPI.sftpWrite(props.sessionId, props.path, content.value)
    emit('saved')
    emit('close')
  } catch (err: any) {
    error.value = err.message || 'Failed to save file'
  } finally {
    saving.value = false
  }
}

// Sync scroll between textarea and pre
const handleScroll = (e: Event) => {
    const target = e.target as HTMLTextAreaElement
    if (preRef.value) {
        preRef.value.scrollTop = target.scrollTop
        preRef.value.scrollLeft = target.scrollLeft
    }
}

onMounted(() => {
  loadFile()
})

watch(content, () => {
    // Prism highlight is handled by the computed highlightedCode
})
</script>

<template>
  <div class="fixed inset-0 bg-black/60 backdrop-blur-sm z-[60] flex items-center justify-center p-8 transition-colors duration-300">
    <div class="border rounded-xl w-full max-w-5xl h-full flex flex-col shadow-2xl overflow-hidden"
      :class="appTheme === 'light' ? 'bg-white border-slate-300' : 'bg-[#1e293b] border-slate-700'">
      <!-- Header -->
      <header class="px-4 py-3 border-b flex justify-between items-center transition-colors duration-300"
        :class="appTheme === 'light' ? 'bg-slate-100 border-slate-300 text-slate-900' : 'bg-[#0f172a] border-slate-700 text-slate-200'">
        <div class="flex items-center space-x-3">
          <FileCode class="w-4 h-4 text-blue-500" />
          <div class="flex flex-col">
            <span class="font-bold text-sm truncate max-w-md">{{ path }}</span>
            <span class="text-[10px] text-slate-500 uppercase tracking-wider">{{ language }} mode</span>
          </div>
        </div>
        <div class="flex items-center space-x-2">
          <button 
            @click="saveFile" 
            :disabled="loading || saving"
            class="px-3 py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium transition-colors disabled:opacity-50 flex items-center"
          >
            <Loader2 v-if="saving" class="w-3 h-3 animate-spin mr-2" />
            <Save v-else class="w-3 h-3 mr-2" />
            Save
          </button>
          <button @click="$emit('close')" class="p-1.5 rounded transition-colors"
            :class="appTheme === 'light' ? 'hover:bg-slate-200 text-slate-500 hover:text-red-500' : 'hover:bg-slate-800 text-slate-500 hover:text-slate-300'">
            <X class="w-4 h-4" />
          </button>
        </div>
      </header>

      <!-- Editor Area -->
      <div class="flex-1 relative bg-[#0b1222] overflow-hidden">
        <div v-if="loading" class="absolute inset-0 flex flex-col items-center justify-center space-y-3 z-30 bg-[#0b1222]">
            <Loader2 class="w-8 h-8 text-blue-500 animate-spin" />
            <span class="text-xs text-slate-500">Reading remote file...</span>
        </div>
        
        <div v-else-if="error" class="absolute inset-0 flex flex-col items-center justify-center p-8 text-center space-y-4 z-30 bg-[#0b1222]">
            <div class="bg-red-500/10 p-4 rounded-full">
                <AlertCircle class="w-12 h-12 text-red-500/60" />
            </div>
            <div class="space-y-1">
                <h3 class="font-medium text-slate-200 text-sm">Error opening file</h3>
                <p class="text-xs text-slate-500 max-w-md">{{ error }}</p>
            </div>
            <button @click="$emit('close')" class="px-4 py-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-xs font-medium transition-colors">
                Back to Browser
            </button>
        </div>

        <!-- Editor Container -->
        <div v-else class="w-full h-full relative font-mono text-sm leading-6">
            <!-- Highlighter Layer -->
            <pre 
              ref="preRef"
              aria-hidden="true"
              class="absolute inset-0 p-6 pointer-events-none margin-0 overflow-auto whitespace-pre custom-scrollbar"
              :class="`language-${language}`"
            ><code v-html="highlightedCode + '\n'"></code></pre>
            
            <!-- Input Layer -->
            <textarea 
              ref="editorRef"
              v-model="content"
              @scroll="handleScroll"
              class="absolute inset-0 w-full h-full bg-transparent text-transparent caret-blue-400 p-6 outline-none resize-none custom-scrollbar whitespace-pre placeholder-white/5"
              spellcheck="false"
              placeholder="Start typing..."
            ></textarea>
        </div>
      </div>

      <!-- Footer Info -->
      <footer class="px-4 py-2 border-t flex justify-between items-center text-[10px] transition-colors duration-300"
        :class="appTheme === 'light' ? 'bg-slate-100 border-slate-300 text-slate-600' : 'bg-[#0f172a] border-slate-700 text-slate-500'">
        <div class="flex items-center space-x-4">
            <span>UTF-8</span>
            <span>{{ language.toUpperCase() }}</span>
            <span>Lines: {{ content.split('\n').length }}</span>
        </div>
        <div v-if="saving" class="text-blue-500 font-bold">Saving changes...</div>
        <div v-else :class="appTheme === 'light' ? 'text-slate-500' : 'text-slate-600'">SFTP Remote Editor</div>
      </footer>
    </div>
  </div>
</template>

<style scoped>
/* Reset Prism tomorrow theme for our custom layering */
:deep(pre[class*="language-"]) {
    background: transparent !important;
    margin: 0 !important;
    padding: 1.5rem !important; /* matches p-6 */
    font-size: inherit !important;
    line-height: inherit !important;
    font-family: inherit !important;
    text-shadow: none !important;
}

:deep(code[class*="language-"]) {
    font-family: inherit !important;
    text-shadow: none !important;
}

/* Ensure textarea and pre align perfectly */
textarea, pre {
    border: none;
    box-sizing: border-box;
}

.custom-scrollbar::-webkit-scrollbar {
  width: 8px;
  height: 8px;
}
.custom-scrollbar::-webkit-scrollbar-track {
  background: transparent;
}
.custom-scrollbar::-webkit-scrollbar-thumb {
  background: v-bind("appTheme === 'light' ? '#cbd5e1' : '#1e293b'");
  border-radius: 4px;
}
.custom-scrollbar::-webkit-scrollbar-thumb:hover {
  background: v-bind("appTheme === 'light' ? '#94a3b8' : '#334155'");
}

/* Caret visibility */
textarea {
    caret-color: #60a5fa;
}
</style>
