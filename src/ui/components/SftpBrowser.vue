<script setup lang="ts">
import { ref, onMounted, watch } from 'vue'
import { 
  Folder, 
  FileText, 
  ChevronRight, 
  ChevronLeft, 
  RotateCw,
  Home,
  HardDrive,
  Download,
  Upload,
  Edit,
  Clipboard,
  Trash2
} from 'lucide-vue-next'
import ContextMenu from './ContextMenu.vue'

const props = defineProps<{
  sessionId: string,
  appTheme: 'light' | 'dark'
}>()

const emit = defineEmits(['file-open'])

const currentPath = ref('')
const files = ref<any[]>([])
const loading = ref(false)
const transfering = ref(false)
const error = ref('')
const statusMessage = ref('')
const deleteConfirmFile = ref<any | null>(null)

// Context Menu State
const showMenu = ref(false)
const menuPos = ref({ x: 0, y: 0 })
const menuItems = ref<any[]>([])

const handleContextMenu = (e: MouseEvent, file?: any) => {
    e.preventDefault()
    menuPos.value = { x: e.clientX, y: e.clientY }

    if (file) {
        // File-specific menu
        menuItems.value = [
            { 
                label: file.isDirectory ? 'Open Folder' : 'Edit File', 
                icon: file.isDirectory ? Folder : Edit, 
                action: () => navigateTo(file) 
            },
            { 
                label: 'Download', 
                icon: Download, 
                action: () => downloadFile(file),
                disabled: file.isDirectory
            },
            { divider: true },
            { 
                label: 'Delete', 
                icon: Trash2, 
                action: () => deleteFile(file),
                danger: true
            },
            { divider: true },
            { 
                label: 'Copy Path', 
                icon: Clipboard, 
                action: () => {
                    const separator = currentPath.value.endsWith('/') ? '' : '/'
                    const fullPath = currentPath.value + separator + file.name
                    navigator.clipboard.writeText(fullPath)
                } 
            },
            { 
                label: 'Refresh', 
                icon: RotateCw, 
                action: () => loadFiles() 
            }
        ]
    } else {
        // General background menu
        menuItems.value = [
            { 
                label: 'Upload File', 
                icon: Upload, 
                action: () => uploadFile() 
            },
            { 
                label: 'Refresh', 
                icon: RotateCw, 
                action: () => loadFiles() 
            },
            { divider: true },
            { 
                label: 'Go Home', 
                icon: Home, 
                action: () => loadFiles('~') 
            }
        ]
    }

    showMenu.value = true
}

const loadFiles = async (path: string = currentPath.value || '~') => {
  loading.value = true
  error.value = ''
  try {
    const { electronAPI } = (window as any)
    if (!electronAPI) throw new Error('electronAPI not found')
    
    const result = await electronAPI.sftpList(props.sessionId, path)
    files.value = result.files.sort((a: any, b: any) => {
        if (a.isDirectory && !b.isDirectory) return -1
        if (!a.isDirectory && b.isDirectory) return 1
        return a.name.localeCompare(b.name)
    })
    currentPath.value = result.path
  } catch (err: any) {
    error.value = err.message || 'Failed to load files'
    console.error('SFTP Error:', err)
  } finally {
    loading.value = false
  }
}

const navigateTo = (file: any) => {
    if (file.isDirectory) {
        const separator = currentPath.value.endsWith('/') ? '' : '/'
        const newPath = currentPath.value + separator + file.name
        loadFiles(newPath)
    } else {
        const separator = currentPath.value.endsWith('/') ? '' : '/'
        const fullPath = currentPath.value + separator + file.name
        emit('file-open', fullPath)
    }
}

const goUp = () => {
    if (currentPath.value === '/' || currentPath.value === '') return
    const segments = currentPath.value.split('/').filter(Boolean)
    segments.pop()
    const newPath = '/' + segments.join('/')
    loadFiles(newPath === '/' ? '/' : newPath)
}

const downloadFile = async (file: any) => {
  if (transfering.value) return
  try {
    const { electronAPI } = (window as any)
    const localPath = await electronAPI.sftpDownloadDialog(file.name)
    if (!localPath) return

    transfering.value = true
    statusMessage.value = `Downloading ${file.name}...`
    const separator = currentPath.value.endsWith('/') ? '' : '/'
    const remotePath = currentPath.value + separator + file.name
    
    await electronAPI.sftpDownload(props.sessionId, remotePath, localPath)
    statusMessage.value = 'Download complete!'
    setTimeout(() => statusMessage.value = '', 3000)
  } catch (err: any) {
    error.value = `Download failed: ${err.message}`
  } finally {
    transfering.value = false
  }
}

const uploadFile = async () => {
  if (transfering.value) return
  try {
    const { electronAPI } = (window as any)
    const localPath = await electronAPI.sftpUploadDialog()
    if (!localPath) return

    transfering.value = true
    const fileName = localPath.split(/[\\/]/).pop()
    statusMessage.value = `Uploading ${fileName}...`
    
    const separator = currentPath.value.endsWith('/') ? '' : '/'
    const remotePath = currentPath.value + separator + fileName
    
    await electronAPI.sftpUpload(props.sessionId, localPath, remotePath)
    statusMessage.value = 'Upload complete!'
    loadFiles() // Refresh list
    setTimeout(() => statusMessage.value = '', 3000)
  } catch (err: any) {
    error.value = `Upload failed: ${err.message}`
  } finally {
    transfering.value = false
  }
}

const deleteFile = async (file: any) => {
    deleteConfirmFile.value = file
}

const confirmDelete = async () => {
    if (!deleteConfirmFile.value) return
    const file = deleteConfirmFile.value
    deleteConfirmFile.value = null

    loading.value = true
    try {
        const { electronAPI } = (window as any)
        const separator = currentPath.value.endsWith('/') ? '' : '/'
        const fullPath = currentPath.value + separator + file.name
        
        await electronAPI.sftpDelete(props.sessionId, fullPath, file.isDirectory)
        statusMessage.value = `${file.name} deleted successfully`
        loadFiles() // Refresh list
        setTimeout(() => statusMessage.value = '', 3000)
    } catch (err: any) {
        error.value = `Delete failed: ${err.message}`
    } finally {
        loading.value = false
    }
}

onMounted(() => {
  loadFiles()
})

watch(() => props.sessionId, () => {
  loadFiles('~')
})

const formatSize = (bytes: number) => {
  if (bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}
</script>

<template>
  <div class="h-full flex flex-col transition-colors duration-300" :class="appTheme === 'light' ? 'bg-[#ffffff] text-slate-800' : 'bg-[#0f172a] text-slate-300'">
    <!-- SFTP Toolbar -->
    <header class="p-4 border-b flex items-center space-x-3" :class="appTheme === 'light' ? 'bg-slate-50 border-slate-200' : 'bg-[#0b1222] border-slate-800'">
      <button 
        @click="goUp" 
        class="p-1.5 rounded transition-colors"
        :class="appTheme === 'light' ? 'hover:bg-slate-200 text-slate-500 hover:text-slate-800' : 'hover:bg-slate-800 text-slate-400 hover:text-slate-200'"
        title="Go Up"
      >
        <ChevronLeft class="w-5 h-5" />
      </button>
      
      <div class="flex-1 flex items-center border rounded-lg px-3 py-1.5 shadow-inner overflow-hidden" :class="appTheme === 'light' ? 'bg-white border-slate-200' : 'bg-[#1e293b] border-slate-700'">
        <Home class="w-4 h-4 text-slate-500 mr-2 flex-shrink-0" />
        <span class="text-sm font-mono text-blue-500 truncate">{{ currentPath }}</span>
      </div>

      <div class="flex items-center space-x-1">
        <button 
          @click="uploadFile" 
          :disabled="loading || transfering"
          class="p-1.5 rounded transition-colors disabled:opacity-50"
          :class="appTheme === 'light' ? 'hover:bg-slate-200 text-slate-500 hover:text-blue-600' : 'hover:bg-slate-800 text-slate-400 hover:text-blue-400'"
          title="Upload File"
        >
          <Upload class="w-4 h-4" />
        </button>
        <button 
          @click="loadFiles()" 
          :disabled="loading || transfering"
          class="p-1.5 rounded transition-colors disabled:opacity-50"
          :class="appTheme === 'light' ? 'hover:bg-slate-200 text-slate-500 hover:text-slate-800' : 'hover:bg-slate-800 text-slate-400 hover:text-slate-200'"
          title="Refresh"
        >
          <RotateCw :class="['w-4 h-4', loading ? 'animate-spin' : '']" />
        </button>
      </div>
    </header>

    <!-- Transer Status Overlay -->
    <div v-if="statusMessage" class="bg-blue-600 text-white text-[10px] px-4 py-1 flex items-center justify-between font-medium">
        <span>{{ statusMessage }}</span>
    </div>

    <!-- Content Area -->
    <div 
        class="flex-1 overflow-auto relative custom-scrollbar"
        @contextmenu="handleContextMenu($event)"
    >
       <!-- Loading Overlay -->
       <div v-if="loading" class="absolute inset-0 backdrop-blur-[1px] z-10 flex items-center justify-center pointer-events-none"
         :class="appTheme === 'light' ? 'bg-slate-50/40' : 'bg-slate-900/40'">
            <div class="flex flex-col items-center">
                <div class="w-8 h-8 border-4 border-blue-500/30 border-t-blue-500 rounded-full animate-spin mb-3"></div>
                <span class="text-xs font-medium" :class="appTheme === 'light' ? 'text-slate-600' : 'text-slate-400'">Loading files...</span>
            </div>
       </div>

       <!-- Error State -->
       <div v-if="error" class="p-8 flex flex-col items-center justify-center text-center space-y-4">
            <div class="bg-red-500/10 p-4 rounded-full">
                <HardDrive class="w-12 h-12 text-red-500/60" />
            </div>
            <div class="space-y-1">
                <h3 class="font-medium text-sm" :class="appTheme === 'light' ? 'text-slate-900' : 'text-slate-200'">Operation Failed</h3>
                <p class="text-xs text-slate-500 max-w-xs">{{ error }}</p>
            </div>
            <button 
                @click="error = ''; loadFiles('~')" 
                class="px-4 py-2 rounded-lg text-xs font-medium transition-colors"
                :class="appTheme === 'light' ? 'bg-slate-100 hover:bg-slate-200 text-slate-700' : 'bg-slate-800 hover:bg-slate-700 text-slate-300'"
            >
                Reset & Home
            </button>
       </div>

       <!-- File List -->
       <table v-else-if="files.length > 0" class="w-full text-left text-sm border-separate border-spacing-0">
          <thead class="sticky top-0 z-20 shadow-sm" :class="appTheme === 'light' ? 'bg-white' : 'bg-[#0f172a]'">
            <tr>
              <th class="px-4 py-3 font-medium text-[10px] uppercase tracking-wider border-b" :class="appTheme === 'light' ? 'text-slate-600 border-slate-200' : 'text-slate-500 border-slate-800'">Name</th>
              <th class="px-4 py-3 font-medium text-[10px] uppercase tracking-wider border-b w-24 text-right" :class="appTheme === 'light' ? 'text-slate-600 border-slate-200' : 'text-slate-500 border-slate-800'">Size</th>
              <th class="px-4 py-3 font-medium text-[10px] uppercase tracking-wider border-b w-40 text-right" :class="appTheme === 'light' ? 'text-slate-600 border-slate-200' : 'text-slate-500 border-slate-800'">Modified</th>
              <th class="px-4 py-3 border-b w-12" :class="appTheme === 'light' ? 'border-slate-200' : 'border-slate-800'"></th>
            </tr>
          </thead>
          <tbody>
            <tr 
              v-for="file in files" 
              :key="file.name"
              @dblclick="navigateTo(file)"
              @contextmenu.stop="handleContextMenu($event, file)"
              class="group cursor-pointer transition-colors"
              :class="appTheme === 'light' ? 'hover:bg-slate-100' : 'hover:bg-blue-500/5'"
            >
              <td class="px-4 py-2 border-b flex items-center" :class="appTheme === 'light' ? 'border-slate-100' : 'border-slate-800/50'">
                <Folder v-if="file.isDirectory" class="w-4 h-4 text-amber-500 mr-3 fill-amber-500/20" />
                <FileText v-else class="w-4 h-4 text-slate-400 mr-3" />
                <span :class="['truncate max-w-[200px]', file.isDirectory ? (appTheme === 'light' ? 'text-slate-900 font-bold' : 'text-slate-200 font-medium') : (appTheme === 'light' ? 'text-slate-600' : 'text-slate-400')]">{{ file.name }}</span>
              </td>
              <td class="px-4 py-2 border-b text-right text-xs" :class="[appTheme === 'light' ? 'border-slate-100 text-slate-600' : 'border-slate-800/50 text-slate-500']">
                {{ file.isDirectory ? '--' : formatSize(file.size) }}
              </td>
              <td class="px-4 py-2 border-b text-right text-[10px] font-mono" :class="[appTheme === 'light' ? 'border-slate-100 text-slate-500' : 'border-slate-800/50 text-slate-600']">
                {{ new Date(file.mtime * 1000).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' }) }}
              </td>
              <td class="px-4 py-2 border-b text-right" :class="appTheme === 'light' ? 'border-slate-100' : 'border-slate-800/50'">
                <button 
                  v-if="!file.isDirectory"
                  @click.stop="downloadFile(file)"
                  class="p-1 opacity-0 group-hover:opacity-100 rounded transition-all"
                  :class="appTheme === 'light' ? 'hover:bg-slate-200 text-slate-400 hover:text-blue-600' : 'hover:bg-slate-800 text-slate-500 hover:text-blue-400'"
                  title="Download"
                >
                  <Download class="w-3.5 h-3.5" />
                </button>
              </td>
            </tr>
          </tbody>
       </table>

       <div v-else class="flex flex-col items-center justify-center p-20 space-y-2 opacity-50" :class="appTheme === 'light' ? 'text-slate-400' : 'text-slate-600'">
            <Folder class="w-12 h-12 mb-2 stroke-[1]" />
            <p class="text-sm italic">This folder is empty</p>
       </div>
    </div>

    <!-- Context Menu Component -->
    <ContextMenu 
        v-if="showMenu"
        :x="menuPos.x"
        :y="menuPos.y"
        :items="menuItems"
        :theme="appTheme"
        @close="showMenu = false"
    />

    <!-- Custom Delete Confirmation Modal -->
    <div v-if="deleteConfirmFile" class="fixed inset-0 bg-black/60 backdrop-blur-sm z-[110] flex items-center justify-center p-4">
        <div 
            class="border rounded-2xl w-full max-w-[400px] shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200"
            :class="appTheme === 'light' ? 'bg-white border-slate-200' : 'bg-[#1e293b] border-slate-700'"
        >
            <div class="p-8 flex flex-col items-center text-center space-y-6">
                <!-- Warning Icon -->
                <div class="w-16 h-16 bg-red-500/20 rounded-2xl flex items-center justify-center text-red-500">
                    <Trash2 class="w-8 h-8" />
                </div>

                <!-- Content -->
                <div class="space-y-2">
                    <h2 class="text-xl font-bold" :class="appTheme === 'light' ? 'text-slate-900' : 'text-slate-100'">Delete {{ deleteConfirmFile.isDirectory ? 'Folder' : 'File' }}?</h2>
                    <p class="text-sm" :class="appTheme === 'light' ? 'text-slate-600' : 'text-slate-400'">
                        Are you sure you want to delete <span class="font-mono" :class="appTheme === 'light' ? 'text-blue-600' : 'text-slate-200'">"{{ deleteConfirmFile.name }}"</span>?
                        <br/>
                        <span class="text-red-400/80 text-[10px] uppercase tracking-widest font-bold">This action cannot be undone.</span>
                    </p>
                </div>

                <!-- Actions -->
                <div class="grid grid-cols-2 gap-3 w-full">
                    <button 
                        @click="deleteConfirmFile = null"
                        class="px-4 py-2.5 rounded-xl text-sm font-bold transition-all"
                        :class="appTheme === 'light' ? 'bg-slate-100 hover:bg-slate-200 text-slate-600' : 'bg-slate-800 hover:bg-slate-700 text-slate-300'"
                    >
                        Cancel
                    </button>
                    <button 
                        @click="confirmDelete"
                        class="px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-sm font-bold transition-all shadow-lg shadow-red-900/20"
                    >
                        Confirm Delete
                    </button>
                </div>
            </div>
        </div>
    </div>
  </div>
</template>

<style scoped>
.custom-scrollbar::-webkit-scrollbar {
  width: 6px;
}
.custom-scrollbar::-webkit-scrollbar-track {
  background: transparent;
}
.custom-scrollbar::-webkit-scrollbar-thumb {
  background: v-bind("appTheme === 'light' ? '#cbd5e1' : '#1e293b'");
  border-radius: 10px;
}
.custom-scrollbar::-webkit-scrollbar-thumb:hover {
  background: v-bind("appTheme === 'light' ? '#94a3b8' : '#334155'");
}
</style>
