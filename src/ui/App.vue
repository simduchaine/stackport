<script setup lang="ts">
import { onMounted, ref, computed, watch } from 'vue'
import { 
    Terminal as TerminalIcon, 
    Settings, 
    Layers, 
    ShieldCheck, 
    Activity, 
    Command, 
    Plus, 
    X, 
    Save, 
    Lock,
    Star,
    ExternalLink,
    Edit2,
    Trash2,
    Library,
    ChevronRight,
    Search,
    Monitor,
    Minus,
    Square,
    Folder
} from 'lucide-vue-next'
import TerminalContainer from './components/TerminalContainer.vue'
import SftpBrowser from './components/SftpBrowser.vue'
import FileEditor from './components/FileEditor.vue'
import VncViewer from './components/VncViewer.vue'
import UnlockVault from './components/UnlockVault.vue'

const activeTab = ref('terminal')
const sessions = ref<any[]>([])
const showNewConnectionModal = ref(false)
const connectionForm = ref({
    name: '',
    host: '',
    port: 22,
    username: '',
    password: ''
})

const minimizeWindow = () => (window as any).electronAPI?.windowMinimize()
const maximizeWindow = () => (window as any).electronAPI?.windowToggleMaximize()
const closeWindow = () => (window as any).electronAPI?.windowClose()
const isValidating = ref(false)
const validationError = ref('')
const vaultLocked = ref(true)
const showUnlockModal = ref(false)
const savedConnections = ref<any[]>([])
const saveToVault = ref(false)
const editingFile = ref<{ path: string, sessionId: string } | null>(null)
const editingVaultConnection = ref<any>(null)
const pendingConnection = ref<any>(null) // Store connection to auto-connect after vault unlock

const THEMES: Record<string, any> = {
  midnight: {
    name: 'Midnight Slate',
    background: '#0f172a',
    foreground: '#cbd5e1',
    cursor: '#60a5fa',
    selectionBackground: '#334155',
    black: '#000000', red: '#ef4444', green: '#22c55e', yellow: '#eab308',
    blue: '#3b82f6', magenta: '#a855f7', cyan: '#06b6d4', white: '#f8fafc',
  },
  dracula: {
    name: 'Dracula',
    background: '#282a36',
    foreground: '#f8f8f2',
    cursor: '#f8f8f2',
    selectionBackground: '#44475a',
    black: '#000000', red: '#ff5555', green: '#50fa7b', yellow: '#f1fa8c',
    blue: '#bd93f9', magenta: '#ff79c6', cyan: '#8be9fd', white: '#ffffff',
  },
  tokyo: {
    name: 'Tokyo Night',
    background: '#1a1b26',
    foreground: '#a9b1d6',
    cursor: '#c0caf5',
    selectionBackground: '#33467C',
    black: '#15161e', red: '#f7768e', green: '#9ece6a', yellow: '#e0af68',
    blue: '#7aa2f7', magenta: '#bb9af7', cyan: '#7dcfff', white: '#a9b1d6',
  },
  nord: {
    name: 'Nordic Blue',
    background: '#2e3440',
    foreground: '#d8dee9',
    cursor: '#d8dee9',
    selectionBackground: '#434c5e',
    black: '#3b4252', red: '#bf616a', green: '#a3be8c', yellow: '#ebcb8b',
    blue: '#81a1c1', magenta: '#b48ead', cyan: '#88c0d0', white: '#e5e9f0',
  },
  catppuccin: {
    name: 'Mocha (Dark)',
    background: '#1e1e2e',
    foreground: '#cdd6f4',
    cursor: '#f5e0dc',
    selectionBackground: '#45475a',
    black: '#45475a', red: '#f38ba8', green: '#a6e3a1', yellow: '#f9e2af',
    blue: '#89b4fa', magenta: '#cba6f7', cyan: '#94e2d5', white: '#bac2de',
  },
  github_light: {
    name: 'GitHub Light',
    background: '#ffffff',
    foreground: '#24292f',
    cursor: '#24292f',
    selectionBackground: '#babbbd',
    black: '#24292f', red: '#cf222e', green: '#1a7f37', yellow: '#9a6700',
    blue: '#0969da', magenta: '#8250df', cyan: '#1b7c83', white: '#ffffff',
  },
  solarized_light: {
    name: 'Solarized Light',
    background: '#fdf6e3',
    foreground: '#657b83',
    cursor: '#657b83',
    selectionBackground: '#eee8d5',
    black: '#073642', red: '#dc322f', green: '#859900', yellow: '#b58900',
    blue: '#268bd2', magenta: '#d33682', cyan: '#2aa198', white: '#eee8d5',
  },
  one_light: {
    name: 'One Light',
    background: '#fafafa',
    foreground: '#383a42',
    cursor: '#526fff',
    selectionBackground: '#e5e5e6',
    black: '#383a42', red: '#e45649', green: '#50a14f', yellow: '#c18401',
    blue: '#4078f2', magenta: '#a626a4', cyan: '#0184bc', white: '#a0a1a7',
  },
  night_city: {
    name: 'Night City',
    background: '#1a1b26',
    foreground: '#c0caf5',
    cursor: '#f7768e',
    selectionBackground: '#33467c',
    black: '#15161e', red: '#f7768e', green: '#9ece6a', yellow: '#e0af68',
    blue: '#7aa2f7', magenta: '#bb9af7', cyan: '#7dcfff', white: '#a9b1d6',
  },
  fun_forest: {
    name: 'FunForest',
    background: '#132a13',
    foreground: '#90a955',
    cursor: '#ecf39e',
    selectionBackground: '#31572c',
    black: '#061106', red: '#bc4749', green: '#4f772d', yellow: '#ecf39e',
    blue: '#90a955', magenta: '#31572c', cyan: '#4f772d', white: '#fefee3',
  },
  deep_sea: {
    name: 'DeepSea',
    background: '#001219',
    foreground: '#94d2bd',
    cursor: '#ee9b00',
    selectionBackground: '#005f73',
    black: '#001219', red: '#ae2012', green: '#00fb9c', yellow: '#e9d8a6',
    blue: '#0a9396', magenta: '#ca6702', cyan: '#94d2bd', white: '#e9d8a6',
  },
  volcano: {
    name: 'Volcano',
    background: '#1a0f0f',
    foreground: '#ff4d00',
    cursor: '#ffba08',
    selectionBackground: '#6a040f',
    black: '#000000', red: '#900c3f', green: '#ff5733', yellow: '#ffba08',
    blue: '#581845', magenta: '#c70039', cyan: '#ffc300', white: '#ffffff',
  },
  retro_amber: {
    name: 'Retro Amber',
    background: '#000000',
    foreground: '#ffb000',
    cursor: '#ffb000',
    selectionBackground: '#2d1d00',
    black: '#000000', red: '#cc0000', green: '#00cc00', yellow: '#cccc00',
    blue: '#0000cc', magenta: '#cc00cc', cyan: '#00cccc', white: '#aaaaaa',
  },
  synthwave: {
    name: 'Synthwave',
    background: '#241b2f',
    foreground: '#f92aad',
    cursor: '#2de2e6',
    selectionBackground: '#3d2b56',
    black: '#241b2f', red: '#f92aad', green: '#2de2e6', yellow: '#fbee21',
    blue: '#2de2e6', magenta: '#f92aad', cyan: '#2de2e6', white: '#ffffff',
  }
}

const FONT_FAMILIES = [
  { name: 'JetBrains Mono', value: '"JetBrains Mono", monospace' },
  { name: 'Fira Code', value: '"Fira Code", monospace' },
  { name: 'Source Code Pro', value: '"Source Code Pro", monospace' },
  { name: 'Roboto Mono', value: '"Roboto Mono", monospace' },
  { name: 'System Mono', value: 'monospace' }
]

const terminalSettings = ref({
  fontSize: 14,
  fontFamily: '"JetBrains Mono", monospace',
  theme: 'midnight'
})

const appTheme = ref<'light' | 'dark' | 'system'>('dark')
const resolvedTheme = ref<'light' | 'dark'>('dark')

const resolveSystemTheme = async () => {
    const { electronAPI } = (window as any)
    if (electronAPI) {
        resolvedTheme.value = await electronAPI.themeGetSystem()
    }
}

const updateAppTheme = async (theme: 'light' | 'dark' | 'system') => {
    appTheme.value = theme
    if (theme === 'system') {
        await resolveSystemTheme()
    } else {
        resolvedTheme.value = theme
    }
    
    const { electronAPI } = (window as any)
    if (electronAPI) {
        await electronAPI.settingsSet('appTheme', theme)
    }
}

const loadSettings = async () => {
    const { electronAPI } = (window as any)
    if (electronAPI) {
        const saved = await electronAPI.settingsGet('terminalSettings')
        if (saved) {
            const isValidFont = FONT_FAMILIES.some(f => f.value === saved.fontFamily)
            if (!isValidFont) {
                saved.fontFamily = FONT_FAMILIES[0].value
            }
            terminalSettings.value = { ...terminalSettings.value, ...saved }
        }

        const savedAppTheme = await electronAPI.settingsGet('appTheme')
        if (savedAppTheme) {
            await updateAppTheme(savedAppTheme)
        } else {
            await updateAppTheme('system')
        }
    }
}

const updateSettings = async (updates: any) => {
    terminalSettings.value = { ...terminalSettings.value, ...updates }
    const { electronAPI } = (window as any)
    if (electronAPI) {
        await electronAPI.settingsSet('terminalSettings', { ...terminalSettings.value })
    }
}

// Helper to check if a connection is currently active
const isConnectionActive = (conn: any) => {
    const activeSession = sessions.value.find(s => s.active)
    if (!activeSession) return false
    
    // Check for local console
    if (conn.host === 'local' && activeSession.details?.host === 'local') {
        return true
    }
    
    // Check for saved connections by host and username
    const sHost = (activeSession.details?.host || '').toLowerCase()
    const sUser = (activeSession.details?.username || '').toLowerCase()
    const cHost = (conn.host || '').toLowerCase()
    const cUser = (conn.username || '').toLowerCase()
    
    return sHost === cHost && sUser === cUser
}

const loadVault = async () => {
    const { electronAPI } = (window as any)
    if (electronAPI) {
        vaultLocked.value = await electronAPI.vaultIsLocked()
        // Always load the connection list for quick access, even if vault is locked
        // (credentials won't be decrypted until vault is unlocked)
        savedConnections.value = await electronAPI.vaultList()
    }
}

const deleteSavedConnection = async (id: string) => {
    const { electronAPI } = (window as any)
    if (electronAPI) {
        await electronAPI.vaultDelete(id)
        savedConnections.value = await electronAPI.vaultList()
    }
}

const onVaultUnlocked = () => {
    vaultLocked.value = false
    showUnlockModal.value = false
    loadVault()
    
    // Auto-connect to pending connection if one was clicked while vault was locked
    if (pendingConnection.value) {
        const conn = pendingConnection.value
        pendingConnection.value = null
        connectFromVault(conn)
    }
}

const lockVault = async () => {
    const { electronAPI } = (window as any)
    if (electronAPI) {
        await electronAPI.vaultLock()
        vaultLocked.value = true
        savedConnections.value = []
        if (activeTab.value === 'vault') activeTab.value = 'terminal'
    }
}

const editVaultConnection = (conn: any) => {
    editingVaultConnection.value = JSON.parse(JSON.stringify(conn))
}

const saveVaultEdit = async () => {
    const { electronAPI } = (window as any)
    if (electronAPI && editingVaultConnection.value) {
        await electronAPI.vaultUpdate(editingVaultConnection.value)
        editingVaultConnection.value = null
        savedConnections.value = await electronAPI.vaultList()
    }
}

const createConnection = async () => {
    validationError.value = ''
    if (!connectionForm.value.host) {
        validationError.value = 'Host is required'
        return
    }

    isValidating.value = true
    const { electronAPI } = (window as any)
    
    try {
        const result = await electronAPI.ptyCreate({
            host: connectionForm.value.host,
            port: connectionForm.value.port,
            username: connectionForm.value.username,
            password: connectionForm.value.password,
            type: connectionForm.value.host === 'local' ? 'local' : 'ssh'
        })

        if (result.success) {
            if (saveToVault.value) {
                await electronAPI.vaultAdd({
                    ...connectionForm.value,
                    type: connectionForm.value.host === 'local' ? 'local' : 'ssh'
                })
                loadVault()
            }

            sessions.value.forEach(s => s.active = false)
            sessions.value.push({
                id: result.id,
                name: connectionForm.value.name || connectionForm.value.host,
                active: true,
                type: connectionForm.value.host === 'local' ? 'local' : 'ssh',
                details: { ...connectionForm.value }
            })
            activeTab.value = 'terminal'
            showNewConnectionModal.value = false
            resetForm()
        } else {
            validationError.value = result.error || 'Connection failed'
        }
    } catch (e: any) {
        validationError.value = e.message
    } finally {
        isValidating.value = false
    }
}

const connectFromVault = async (conn: any) => {
    const { electronAPI } = (window as any)
    
    // Prevent duplicate sessions: Check if we already have an active session for this host
    const existingSession = sessions.value.find(s => {
        const sHost = (s.details?.host || '').toLowerCase()
        const sUser = (s.details?.username || '').toLowerCase()
        const cHost = (conn.host || '').toLowerCase()
        const cUser = (conn.username || '').toLowerCase()
        
        return (sHost === cHost && sUser === cUser && cHost !== '') || 
               (cHost === 'local' && sHost === 'local') ||
               (conn.id && s.details?.id === conn.id)
    })

    if (existingSession) {
        sessions.value.forEach(s => s.active = s.id === existingSession.id)
        activeTab.value = 'terminal'
        return
    }

    let connectionData = { ...conn }
    
    // If we have an ID and it's not a local connection, we need to fetch decrypted credentials
    if (conn.id && conn.host !== 'local') {
        // Check if vault is locked
        if (vaultLocked.value) {
            // Store the connection to connect after unlock
            pendingConnection.value = conn
            showUnlockModal.value = true
            return
        }
        
        try {
            const decrypted = await electronAPI.vaultGetDecrypted(conn.id)
            if (decrypted) {
                connectionData = { ...decrypted }
            }
        } catch (e: any) {
            console.error('Failed to decrypt connection from vault:', e)
            alert(`Failed to load credentials: ${e.message || 'Vault may be locked'}`)
            return
        }
    }

    const type = (connectionData.host === 'local' || connectionData.type === 'local') ? 'local' : (connectionData.type || 'ssh')

    // Estimate terminal size to prevent initial "wrapped" output
    const sidebarWidth = 256
    const availableWidth = window.innerWidth - sidebarWidth - 48
    const availableHeight = window.innerHeight - 128
    const fontSize = terminalSettings.value.fontSize || 14
    const cols = Math.floor(availableWidth / (fontSize * 0.6))
    const rows = Math.floor(availableHeight / (fontSize * 1.2))

    const result = await electronAPI.ptyCreate({
        ...connectionData,
        type,
        cols: cols > 10 ? cols : 80,
        rows: rows > 5 ? rows : 24
    })

    if (result.success) {
        sessions.value.forEach(s => s.active = false)
        sessions.value.push({
            id: result.id,
            name: connectionData.name || connectionData.host,
            active: true,
            type,
            details: { ...connectionData }
        })
        activeTab.value = 'terminal'
    } else {
        alert(`Connection failed: ${result.error || 'Unknown error'}`)
    }
}

const resetForm = () => {
    connectionForm.value = {
        name: '',
        host: '',
        port: 22,
        username: '',
        password: ''
    }
    saveToVault.value = false
}

const closeSession = (id: string) => {
    const { electronAPI } = (window as any)
    electronAPI?.ptyKill(id)
    
    const index = sessions.value.findIndex(s => s.id === id)
    if (index !== -1) {
        const closedWasActive = sessions.value[index].active
        sessions.value.splice(index, 1)
        if (closedWasActive && sessions.value.length > 0) {
            sessions.value[sessions.value.length - 1].active = true
        }
    }
}

const selectSession = (id: string) => {
    sessions.value.forEach(s => s.active = s.id === id)
    activeTab.value = 'terminal'
}

onMounted(async () => {
    loadVault()
    loadSettings()
    
    // Auto-launch local console if no sessions
    setTimeout(async () => {
        if (sessions.value.length === 0) {
            await connectFromVault({ host: 'local', name: 'Local Console', type: 'local' })
        }
    }, 500)
})
</script>

<template>
  <div :class="['flex flex-col h-screen select-none overflow-hidden font-sans transition-colors duration-300', resolvedTheme === 'light' ? 'app-theme-light text-slate-800 bg-[#f8fafc]' : 'app-theme-dark text-slate-200 bg-[#0f172a]']">
    <!-- Window Title Bar (Draggable) -->
    <header class="h-8 flex items-center justify-between px-4 app-region-drag border-b transition-colors" :class="resolvedTheme === 'light' ? 'bg-slate-100 border-slate-200' : 'bg-[#0d1526] border-slate-800'">
      <div class="flex items-center space-x-2">
        <div class="w-3 h-3 bg-blue-600 rounded-full"></div>
        <span class="text-[10px] uppercase tracking-widest font-bold opacity-60">StackPort</span>
      </div>
      
      <div class="flex items-center app-region-no-drag">
        <button @click="minimizeWindow" class="p-2 hover:bg-slate-500/10 text-slate-500 transition-colors">
          <Minus class="w-3.5 h-3.5" />
        </button>
        <button @click="maximizeWindow" class="p-2 hover:bg-slate-500/10 text-slate-500 transition-colors">
          <Square class="w-2.5 h-2.5" />
        </button>
        <button @click="closeWindow" class="p-2 hover:bg-red-500/80 hover:text-white text-slate-500 transition-colors">
          <X class="w-3.5 h-3.5" />
        </button>
      </div>
    </header>

    <div class="flex-1 flex overflow-hidden">
      <!-- Sidebar -->
      <aside class="w-16 flex flex-col items-center py-6 border-r border-slate-800 space-y-8" :style="{ backgroundColor: resolvedTheme === 'light' ? '#f1f5f9' : '#0b1222' }">
      <div class="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center shadow-lg shadow-blue-900/40 mb-4 transition-transform hover:scale-105 active:scale-95 cursor-pointer">
        <Layers class="w-6 h-6 text-white" />
      </div>

      <nav class="flex flex-col space-y-4">
        <button 
          @click="activeTab = 'terminal'"
          :class="['p-3 rounded-xl transition-all group relative', 
            activeTab === 'terminal' 
              ? (resolvedTheme === 'light' ? 'bg-blue-100 text-blue-700 shadow-sm' : 'bg-blue-600/20 text-blue-500 shadow-lg shadow-blue-500/10') 
              : (resolvedTheme === 'light' ? 'text-slate-600 hover:text-slate-900 hover:bg-slate-200' : 'text-slate-500 hover:text-slate-300 hover:bg-slate-800')]"
          title="Terminal Sessions"
        >
          <TerminalIcon class="w-6 h-6" />
          <div v-if="activeTab === 'terminal'" class="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-blue-500 rounded-r-full"></div>
        </button>
        <button 
          @click="activeTab = 'vault'"
          :class="['p-3 rounded-xl transition-all group relative', 
            activeTab === 'vault' 
              ? (resolvedTheme === 'light' ? 'bg-blue-100 text-blue-700 shadow-sm' : 'bg-blue-600/20 text-blue-500 shadow-lg shadow-blue-500/10') 
              : (resolvedTheme === 'light' ? 'text-slate-600 hover:text-slate-900 hover:bg-slate-200' : 'text-slate-500 hover:text-slate-300 hover:bg-slate-800')]"
          title="Credential Vault"
        >
          <ShieldCheck class="w-6 h-6" />
          <div v-if="activeTab === 'vault'" class="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-blue-500 rounded-r-full"></div>
        </button>
        <button 
          @click="activeTab = 'files'"
          :class="['p-3 rounded-xl transition-all group relative', 
            activeTab === 'files' 
              ? (resolvedTheme === 'light' ? 'bg-blue-100 text-blue-700 shadow-sm' : 'bg-blue-600/20 text-blue-500 shadow-lg shadow-blue-500/10') 
              : (resolvedTheme === 'light' ? 'text-slate-600 hover:text-slate-900 hover:bg-slate-200' : 'text-slate-500 hover:text-slate-300 hover:bg-slate-800')]"
          title="Secure File Browser"
        >
          <Folder class="w-6 h-6" />
          <div v-if="activeTab === 'files'" class="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-blue-500 rounded-r-full"></div>
        </button>
        <button 
          @click="activeTab = 'vnc'"
          :class="['p-3 rounded-xl transition-all group relative', 
            activeTab === 'vnc' 
              ? (resolvedTheme === 'light' ? 'bg-blue-100 text-blue-700 shadow-sm' : 'bg-blue-600/20 text-blue-500 shadow-lg shadow-blue-500/10') 
              : (resolvedTheme === 'light' ? 'text-slate-600 hover:text-slate-900 hover:bg-slate-200' : 'text-slate-500 hover:text-slate-300 hover:bg-slate-800')]"
          title="Remote Desktop (VNC)"
        >
          <Monitor class="w-6 h-6" />
          <div v-if="activeTab === 'vnc'" class="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-blue-500 rounded-r-full"></div>
        </button>
        <button 
          @click="activeTab = 'snippets'"
          :class="['p-3 rounded-xl transition-all group relative', 
            activeTab === 'snippets' 
              ? (resolvedTheme === 'light' ? 'bg-blue-100 text-blue-700 shadow-sm' : 'bg-blue-600/20 text-blue-500 shadow-lg shadow-blue-500/10') 
              : (resolvedTheme === 'light' ? 'text-slate-600 hover:text-slate-900 hover:bg-slate-200' : 'text-slate-500 hover:text-slate-300 hover:bg-slate-800')]"
          title="Command Library"
        >
          <Command class="w-6 h-6" />
          <div v-if="activeTab === 'snippets'" class="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-blue-500 rounded-r-full"></div>
        </button>
      </nav>

      <div class="mt-auto flex flex-col space-y-4">
        <button 
          @click="activeTab = 'settings'"
          :class="['p-3 rounded-xl transition-all group relative', 
            activeTab === 'settings' 
              ? (resolvedTheme === 'light' ? 'bg-blue-100 border border-blue-200 text-blue-700 shadow-sm' : 'bg-slate-800 text-slate-100') 
              : (resolvedTheme === 'light' ? 'text-slate-600 hover:text-slate-900 hover:bg-slate-200' : 'text-slate-500 hover:text-slate-300 hover:bg-slate-800')]"
          title="Settings"
        >
          <Settings class="w-6 h-6" />
        </button>
      </div>
    </aside>

    <!-- Main Content Area -->
    <main class="flex-1 flex flex-col overflow-hidden">
      <!-- Tabs Bar -->
      <header class="h-12 border-b border-slate-800 flex items-center px-4 space-x-2 overflow-x-auto no-scrollbar" :style="{ backgroundColor: resolvedTheme === 'light' ? '#f1f5f9' : '#0d1526' }">
        <div 
          v-for="session in sessions" 
          :key="session.id"
          @click="selectSession(session.id)"
          :class="['px-4 h-8 rounded-lg flex items-center space-x-2 cursor-pointer transition-all border whitespace-nowrap group', 
            session.active 
              ? (resolvedTheme === 'light' ? 'bg-white border-slate-300 text-slate-900 shadow-sm' : 'bg-[#1e293b] border-slate-700 text-slate-100 shadow-md') 
              : (resolvedTheme === 'light' 
                  ? 'border-transparent text-slate-500 hover:bg-slate-200/50 hover:text-slate-800' 
                  : 'border-transparent text-slate-500 hover:bg-slate-800/50 hover:text-slate-300')]"
        >
          <TerminalIcon class="w-3.5 h-3.5" :class="session.active ? 'text-blue-500' : 'text-slate-600'" />
          <span class="text-xs font-medium">{{ session.name }}</span>
          <button @click.stop="closeSession(session.id)" class="ml-1 opacity-0 group-hover:opacity-100 hover:text-red-400 transition-all">
            <X class="w-3 h-3" />
          </button>
        </div>
        
        <button 
          @click="showNewConnectionModal = true"
          class="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 transition-all ml-1"
          :class="resolvedTheme === 'light' ? 'hover:bg-slate-200 hover:text-blue-600' : 'hover:bg-slate-800 hover:text-blue-400'"
        >
          <Plus class="w-4 h-4" />
        </button>
      </header>

      <!-- Connection Explorer / Main View -->
      <div class="flex-1 flex overflow-hidden">
        <!-- Sidebar Explorer (Optional, e.g. list of saved hosts) -->
        <div class="w-64 border-r transition-colors duration-300" :style="{ backgroundColor: resolvedTheme === 'light' ? '#e2e8f0' : '#0d1526', borderColor: resolvedTheme === 'light' ? '#cbd5e1' : '#1e293b' }">
          <div class="p-4 space-y-4">
            <div class="flex items-center justify-between">
              <h3 class="text-[10px] uppercase tracking-widest font-bold" :class="resolvedTheme === 'light' ? 'text-slate-600' : 'text-slate-500'">Connections</h3>
              <button @click="showNewConnectionModal = true" class="text-blue-500 hover:text-blue-400 transition-colors">
                <Plus class="w-4 h-4" />
              </button>
            </div>
            
            <nav class="space-y-1">
              <button 
                @click="connectFromVault({ host: 'local', name: 'Local Console' })"
                class="w-full text-left px-3 py-2 rounded-lg text-xs flex items-center space-x-3 transition-colors group"
                :class="resolvedTheme === 'light' ? 'text-slate-600 hover:text-slate-900 hover:bg-slate-300/50' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'"
              >
                <div 
                  class="w-1.5 h-1.5 rounded-full transition-colors"
                  :class="isConnectionActive({ host: 'local', name: 'Local Console' }) ? 'bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)]' : 'bg-slate-600 group-hover:bg-blue-500'"
                ></div>
                <span>Local Console</span>
              </button>
              
              <button 
                v-for="conn in savedConnections" 
                :key="conn.id"
                @click="connectFromVault(conn)"
                class="w-full text-left px-3 py-2 rounded-lg text-xs flex items-center space-x-3 transition-colors group"
                :class="resolvedTheme === 'light' ? 'text-slate-600 hover:text-slate-900 hover:bg-slate-300/50' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'"
              >
                <div 
                  class="w-1.5 h-1.5 rounded-full transition-colors"
                  :class="isConnectionActive(conn) ? 'bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)]' : 'bg-slate-600 group-hover:bg-blue-500'"
                ></div>
                <span class="truncate">{{ conn.name || conn.host }}</span>
              </button>
            </nav>

            <div class="pt-4 border-t transition-colors" :class="resolvedTheme === 'light' ? 'border-slate-300' : 'border-slate-800/50'">
                <div class="flex items-center justify-between mb-2">
                    <h3 class="text-[10px] uppercase tracking-widest font-bold" :class="resolvedTheme === 'light' ? 'text-slate-600' : 'text-slate-500'">Saved Hosts</h3>
                    <Lock 
                      v-if="!vaultLocked" 
                      class="w-3 h-3 text-slate-600 cursor-pointer hover:text-slate-400" 
                      @click="lockVault" 
                      title="Lock Vault"
                    />
                    <ShieldCheck 
                      v-else 
                      class="w-3 h-3 text-slate-500 cursor-pointer hover:text-blue-400" 
                      @click="showUnlockModal = true" 
                      title="Unlock Vault to Edit"
                    />
                </div>
                <nav class="space-y-1">
                    <button 
                        v-for="conn in savedConnections" 
                        :key="conn.id"
                        @click="vaultLocked ? showUnlockModal = true : editVaultConnection(conn)"
                        class="w-full text-left px-3 py-2 rounded-lg text-xs flex items-center space-x-3 transition-colors group"
                        :class="resolvedTheme === 'light' ? 'text-slate-600 hover:text-slate-900 hover:bg-slate-300/50' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'"
                        :title="vaultLocked ? 'Unlock vault to edit' : 'Edit connection'"
                    >
                        <Star class="w-3.5 h-3.5 text-amber-500/30 group-hover:text-amber-500 transition-colors" />
                        <span class="truncate">{{ conn.name || conn.host }}</span>
                    </button>
                </nav>
            </div>
          </div>
        </div>

        <!-- Dynamic View Container -->
        <div class="flex-1 relative flex flex-col overflow-hidden" :style="{ backgroundColor: resolvedTheme === 'light' ? '#f8fafc' : '#000000' }">
          <!-- Terminal / SFTP Component -->
          <div v-show="activeTab === 'terminal'" class="flex-1 flex flex-col relative overflow-hidden">
            <TerminalContainer 
              v-for="session in sessions"
              :key="session.id"
              v-show="session.active"
              :session="session"
              :active="activeTab === 'terminal' && session.active"
              :settings="terminalSettings"
              :theme="THEMES[terminalSettings.theme]"
              :appTheme="resolvedTheme"
              class="flex-1" 
            />
            <div v-if="sessions.length === 0" class="absolute inset-0 flex items-center justify-center text-slate-600 italic text-sm">
              No active sessions.
            </div>
          </div>

          <SftpBrowser
            v-if="activeTab === 'files' && sessions.find(s => s.active)?.type === 'ssh'"
            :sessionId="sessions.find(s => s.active)?.id!"
            :appTheme="resolvedTheme"
            @file-open="(path) => editingFile = { path, sessionId: sessions.find(s => s.active)?.id! }"
            class="flex-1"
          />
          
          <div v-if="activeTab === 'files' && (!sessions.find(s => s.active) || sessions.find(s => s.active)?.type !== 'ssh')" class="flex-1 flex items-center justify-center text-slate-600 italic text-sm">
            Active SSH session required for SFTP.
          </div>

          <!-- VNC Remote Desktop View -->
          <VncViewer
            v-if="activeTab === 'vnc' && sessions.find(s => s.active)?.type === 'ssh'"
            :sessionId="sessions.find(s => s.active)?.id!"
            :appTheme="resolvedTheme"
            class="flex-1"
          />
          
          <div v-if="activeTab === 'vnc' && (!sessions.find(s => s.active) || sessions.find(s => s.active)?.type !== 'ssh')" class="flex-1 flex items-center justify-center text-slate-600 italic text-sm">
            Active SSH session required for VNC Remote Desktop.
          </div>

          <!-- Vault View -->
          <div v-else-if="activeTab === 'vault'" class="flex-1 flex flex-col overflow-hidden transition-colors duration-300" :style="{ backgroundColor: resolvedTheme === 'light' ? '#ffffff' : '#0b1222' }">
            <div class="flex-1 overflow-y-auto p-8 space-y-8">
              <div class="max-w-4xl mx-auto">
                <header class="flex justify-between items-center mb-8">
                  <div>
                    <h1 class="text-2xl font-bold flex items-center" :class="resolvedTheme === 'light' ? 'text-slate-900' : 'text-slate-100'">
                      <ShieldCheck class="w-6 h-6 mr-3 text-blue-500" />
                      Credential Vault
                    </h1>
                    <p class="text-slate-500 text-sm mt-1">Manage your secure connections and keys.</p>
                  </div>
                  <div class="flex items-center space-x-3">
                    <button @click="showNewConnectionModal = true" class="bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-lg text-sm font-bold flex items-center transition-all">
                      <Plus class="w-4 h-4 mr-2" />
                      New Connection
                    </button>
                  </div>
                </header>

                <div v-if="vaultLocked" class="flex flex-col items-center justify-center py-20 space-y-4">
                  <div class="w-20 h-20 bg-slate-800/50 rounded-full flex items-center justify-center">
                    <Lock class="w-8 h-8 text-slate-600" />
                  </div>
                  <p class="text-slate-400">Vault is locked.</p>
                  <button @click="showUnlockModal = true" class="text-blue-500 hover:text-blue-400 font-medium">Unlock to view connections</button>
                </div>

                <div v-else-if="savedConnections.length === 0" class="flex flex-col items-center justify-center py-20 space-y-4">
                  <p class="text-slate-500 italic">No saved connections yet.</p>
                </div>

                <div v-else class="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div v-for="conn in savedConnections" :key="conn.id" class="border rounded-xl p-5 transition-all group relative" :class="resolvedTheme === 'light' ? 'bg-slate-50 border-slate-200 hover:bg-white hover:shadow-md' : 'bg-[#1e293b]/50 border-slate-800 hover:bg-[#1e293b] hover:border-slate-700'">
                    <div class="flex justify-between items-start mb-4">
                      <div class="flex items-center space-x-3">
                        <div class="w-10 h-10 bg-slate-800 rounded-lg flex items-center justify-center">
                          <Star class="w-5 h-5 text-amber-500/50 group-hover:text-amber-500 transition-colors" />
                        </div>
                        <div>
                          <h3 class="font-bold leading-tight" :class="resolvedTheme === 'light' ? 'text-slate-800' : 'text-slate-200'">{{ conn.name || conn.host }}</h3>
                          <p class="text-[10px] text-slate-500 font-mono">{{ conn.username }}@{{ conn.host }}:{{ conn.port }}</p>
                        </div>
                      </div>
                    </div>
                    <div class="flex items-center space-x-2 pt-4 border-t border-slate-800/50">
                      <button @click="connectFromVault(conn)" class="flex-1 bg-blue-600/10 hover:bg-blue-600 text-blue-400 hover:text-white py-1.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center">
                        <ExternalLink class="w-3 h-3 mr-2" />
                        Connect
                      </button>
                      <button @click="editVaultConnection(conn)" class="p-1.5 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-400 hover:text-slate-200 transition-all">
                        <Edit2 class="w-3 h-3" />
                      </button>
                      <button @click="deleteSavedConnection(conn.id)" class="p-1.5 bg-slate-800 hover:bg-red-500/10 rounded-lg text-slate-400 hover:text-red-500 transition-all">
                        <Trash2 class="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Snippets View -->
          <div v-else-if="activeTab === 'snippets'" class="flex-1 overflow-y-auto p-8 transition-colors duration-300" :style="{ backgroundColor: resolvedTheme === 'light' ? '#ffffff' : '#0b1222' }">
            <div class="max-w-4xl mx-auto">
              <header class="mb-8">
                <h1 class="text-2xl font-bold flex items-center" :class="resolvedTheme === 'light' ? 'text-slate-900' : 'text-slate-100'">
                  <Command class="w-6 h-6 mr-3 text-purple-500" />
                  Command Library
                </h1>
                <p class="text-slate-500 text-sm mt-1">Quick-access scripts and reusable command snippets.</p>
              </header>
              <div class="rounded-2xl p-20 flex flex-col items-center justify-center text-center space-y-4 border transition-all duration-300 shadow-sm"
                :class="resolvedTheme === 'light' ? 'bg-white border-slate-200' : 'bg-[#1e293b]/30 border-slate-800/50'">
                <div class="w-16 h-16 bg-purple-500/10 rounded-2xl flex items-center justify-center text-purple-500 mb-2">
                  <Library class="w-8 h-8" />
                </div>
                <h3 class="font-bold text-lg" :class="resolvedTheme === 'light' ? 'text-slate-900' : 'text-slate-200'">Coming Soon</h3>
                <p class="text-sm max-w-xs" :class="resolvedTheme === 'light' ? 'text-slate-600' : 'text-slate-400'">Organize your most used terminal commands and sync them across all your connections.</p>
              </div>
            </div>
          </div>

          <!-- Settings View -->
          <div v-else-if="activeTab === 'settings'" class="flex-1 overflow-y-auto p-8 transition-colors duration-300" :style="{ backgroundColor: resolvedTheme === 'light' ? '#ffffff' : '#0b1222' }">
            <div class="max-w-4xl mx-auto">
              <header class="mb-8">
                <h1 class="text-2xl font-bold flex items-center" :class="resolvedTheme === 'light' ? 'text-slate-900' : 'text-slate-100'">
                  <Settings class="w-6 h-6 mr-3 text-slate-400" />
                  Application Settings
                </h1>
                <p class="text-slate-500 text-sm mt-1">Customize your StackPort experience.</p>
              </header>

              <div class="grid grid-cols-1 gap-6">
                <!-- Global App Theme -->
                <section class="border rounded-2xl overflow-hidden transition-colors" :class="resolvedTheme === 'light' ? 'bg-white border-slate-200 shadow-sm' : 'bg-[#1e293b]/50 border-slate-800'">
                  <div class="px-6 py-4 border-b flex items-center space-x-3" :class="resolvedTheme === 'light' ? 'bg-slate-50 border-slate-200' : 'bg-[#1e293b] border-slate-800'">
                    <Layers class="w-4 h-4 text-blue-500" />
                    <h2 class="text-sm font-bold" :class="resolvedTheme === 'light' ? 'text-slate-800' : 'text-slate-200'">Application Theme (Global)</h2>
                  </div>
                  <div class="p-6">
                    <div class="grid grid-cols-3 gap-4">
                      <button 
                        @click="updateAppTheme('light')"
                        :class="['px-4 py-4 rounded-2xl border-2 transition-all font-bold text-sm flex flex-col items-center justify-center space-y-3 group', 
                          appTheme === 'light' 
                            ? 'border-blue-500 bg-blue-500/5 text-blue-500 shadow-lg shadow-blue-500/10' 
                            : (resolvedTheme === 'light' ? 'border-slate-200 bg-slate-50 text-slate-500 hover:border-slate-300' : 'border-slate-800 bg-slate-900/50 text-slate-400 hover:border-slate-600')]"
                      >
                        <div class="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-400 group-hover:text-blue-500 transition-colors shadow-sm">
                            <Monitor class="w-5 h-5" />
                        </div>
                        <span>Light Mode</span>
                      </button>

                      <button 
                        @click="updateAppTheme('dark')"
                        :class="['px-4 py-4 rounded-2xl border-2 transition-all font-bold text-sm flex flex-col items-center justify-center space-y-3 group', 
                          appTheme === 'dark' 
                            ? 'border-blue-500 bg-blue-500/5 text-blue-500 shadow-lg shadow-blue-500/10' 
                            : (resolvedTheme === 'light' ? 'border-slate-200 bg-slate-50 text-slate-500 hover:border-slate-300' : 'border-slate-800 bg-slate-900/50 text-slate-400 hover:border-slate-600')]"
                      >
                        <div class="w-10 h-10 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-500 group-hover:text-blue-500 transition-colors shadow-inner">
                            <Monitor class="w-5 h-5" />
                        </div>
                        <span>Dark Mode</span>
                      </button>

                      <button 
                        @click="updateAppTheme('system')"
                        :class="['px-4 py-4 rounded-2xl border-2 transition-all font-bold text-sm flex flex-col items-center justify-center space-y-3 group', 
                          appTheme === 'system' 
                            ? 'border-blue-500 bg-blue-500/5 text-blue-500 shadow-lg shadow-blue-500/10' 
                            : (resolvedTheme === 'light' ? 'border-slate-200 bg-slate-50 text-slate-500 hover:border-slate-300' : 'border-slate-800 bg-slate-900/50 text-slate-400 hover:border-slate-600')]"
                      >
                        <div class="w-10 h-10 rounded-xl bg-gradient-to-br from-slate-200 to-slate-900 border border-slate-700 flex items-center justify-center text-white group-hover:text-blue-500 transition-colors shadow-lg">
                            <Monitor class="w-5 h-5" />
                        </div>
                        <span>System Sync</span>
                      </button>
                    </div>
                    <p class="mt-6 text-[10px] text-slate-500 uppercase tracking-widest font-bold italic text-center">
                      Controls the overall window appearance, sidebar, and menus.
                    </p>
                  </div>
                </section>

                <section class="border rounded-2xl overflow-hidden transition-colors" :class="resolvedTheme === 'light' ? 'bg-white border-slate-200 shadow-sm' : 'bg-[#1e293b]/50 border-slate-800'">
                  <div class="px-6 py-4 border-b flex items-center space-x-3" :class="resolvedTheme === 'light' ? 'bg-slate-50 border-slate-200' : 'bg-[#1e293b] border-slate-800'">
                    <Activity class="w-4 h-4 text-slate-400" />
                    <h2 class="text-sm font-bold" :class="resolvedTheme === 'light' ? 'text-slate-800' : 'text-slate-200'">Terminal Appearance</h2>
                  </div>
                  <div class="p-6 space-y-8">
                    <!-- Font Settings -->
                    <div class="grid grid-cols-2 gap-8">
                      <div class="space-y-3">
                        <label class="text-xs text-slate-500 font-bold uppercase tracking-wider">Font Family</label>
                        <div class="relative group">
                          <select 
                            :value="terminalSettings.fontFamily"
                            @change="(e) => updateSettings({ fontFamily: (e.target as HTMLSelectElement).value })"
                            class="w-full border rounded-xl p-3.5 text-sm focus:border-blue-500 outline-none transition-all appearance-none cursor-pointer shadow-inner"
                            :class="resolvedTheme === 'light' ? 'bg-white border-slate-300 text-slate-900 hover:border-slate-400 focus:ring-4 focus:ring-blue-500/10' : 'bg-[#0f172a] border-slate-700 text-slate-300 hover:border-slate-600 focus:ring-4 focus:ring-blue-500/10'"
                          >
                            <option v-for="font in FONT_FAMILIES" :key="font.value" :value="font.value">{{ font.name }}</option>
                          </select>
                          <div class="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-500 group-hover:text-slate-300 transition-colors">
                            <ChevronRight class="w-4 h-4 rotate-90" />
                          </div>
                        </div>
                      </div>
                      <div class="space-y-3">
                        <label class="text-xs text-slate-500 font-bold uppercase tracking-wider">Font Size</label>
                        <div class="flex items-center space-x-4">
                          <div class="relative flex-1 max-w-[120px]">
                            <input 
                              :value="terminalSettings.fontSize"
                              @input="(e) => updateSettings({ fontSize: parseInt((e.target as HTMLInputElement).value) })"
                              type="number" 
                              min="6"
                              max="48"
                              class="w-full border rounded-xl p-3.5 text-sm focus:border-blue-500 outline-none transition-all font-bold shadow-inner"
                              :class="resolvedTheme === 'light' ? 'bg-white border-slate-300 text-slate-900 hover:border-slate-400 focus:ring-4 focus:ring-blue-500/10' : 'bg-[#0f172a] border-slate-700 text-slate-300 hover:border-slate-600 focus:ring-4 focus:ring-blue-500/10'"
                            >
                          </div>
                          <span class="text-sm text-slate-600 font-medium">Pixels (6-48)</span>
                        </div>
                      </div>
                    </div>

                    <!-- Theme Selection -->
                    <div class="space-y-4">
                      <label class="text-xs text-slate-500 font-bold uppercase tracking-wider">Terminal Color Preset</label>
                      <div class="grid grid-cols-3 gap-4">
                            <div v-for="(theme, key) in THEMES" :key="key" @click="updateSettings({ theme: key })" 
                              class="group cursor-pointer rounded-2xl border-2 p-4 transition-all duration-300 relative overflow-hidden"
                              :class="[
                                terminalSettings.theme === key 
                                  ? (resolvedTheme === 'light' ? 'border-blue-600 bg-blue-50 shadow-md' : 'border-blue-500 bg-blue-500/5 shadow-lg shadow-blue-500/10') 
                                  : (resolvedTheme === 'light' 
                                      ? 'border-transparent hover:border-slate-300 bg-slate-50' 
                                      : 'border-slate-800 hover:border-slate-600 bg-slate-900/50')
                              ]"
                            >
                          <div class="aspect-video rounded-lg mb-3 flex flex-col p-2 space-y-1 shadow-inner border border-white/5" :style="{ backgroundColor: theme.background }">
                            <div class="h-1 w-2/3 rounded-full opacity-60" :style="{ backgroundColor: theme.blue }"></div>
                            <div class="h-1 w-1/3 rounded-full opacity-40" :style="{ backgroundColor: theme.green }"></div>
                            <div class="h-1 w-1/2 rounded-full opacity-50" :style="{ backgroundColor: theme.magenta }"></div>
                          </div>
                          <div class="flex items-center justify-between">
                            <span class="text-sm font-bold transition-colors"
                              :class="[
                                terminalSettings.theme === key 
                                  ? (resolvedTheme === 'light' ? 'text-blue-700' : 'text-blue-500') 
                                  : (resolvedTheme === 'light' 
                                      ? 'text-slate-700 group-hover:text-slate-900' 
                                      : 'text-slate-400 group-hover:text-slate-200')
                              ]"
                            >{{ theme.name }}</span>
                            <div v-if="terminalSettings.theme === key" class="w-2 h-2 rounded-full animate-pulse" :class="resolvedTheme === 'light' ? 'bg-blue-600' : 'bg-blue-500'"></div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </section>

                <section class="border rounded-2xl overflow-hidden transition-colors" :class="resolvedTheme === 'light' ? 'bg-white border-slate-200 shadow-sm' : 'bg-[#1e293b]/50 border-slate-800'">
                  <div class="px-6 py-4 border-b flex items-center space-x-3" :class="resolvedTheme === 'light' ? 'bg-slate-50 border-slate-200' : 'bg-[#1e293b] border-slate-800'">
                    <ShieldCheck class="w-4 h-4 text-blue-500" />
                    <h2 class="text-sm font-bold" :class="resolvedTheme === 'light' ? 'text-slate-800' : 'text-slate-200'">Security</h2>
                  </div>
                  <div class="p-6 space-y-6">
                    <div class="flex items-center justify-between">
                      <div>
                        <h3 class="text-sm font-bold" :class="resolvedTheme === 'light' ? 'text-slate-800' : 'text-slate-200'">Master Password</h3>
                        <p class="text-xs text-slate-500">Protect access to your vault.</p>
                      </div>
                      <button v-if="vaultLocked" @click="showUnlockModal = true" class="text-xs text-blue-500 hover:underline">Setup / Change</button>
                      <button v-else @click="lockVault" class="text-xs p-1.5 bg-amber-500/10 text-amber-500 rounded hover:bg-amber-500 hover:text-white transition-all flex items-center">
                        <Lock class="w-3 h-3 mr-1" /> Lock Vault
                      </button>
                    </div>
                  </div>
                </section>
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  </div>

    <!-- New Connection Modal -->
    <div v-if="showNewConnectionModal" class="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center">
        <div class="border rounded-xl w-[480px] shadow-2xl overflow-hidden transition-colors duration-300"
          :class="resolvedTheme === 'light' ? 'bg-white border-slate-200' : 'bg-[#1e293b] border-slate-700'">
            <header class="px-4 py-3 border-b flex justify-between items-center transition-colors duration-300"
              :class="resolvedTheme === 'light' ? 'bg-slate-100 border-slate-300 text-slate-900' : 'bg-[#0f172a] border-slate-700 text-slate-200'">
                <span class="font-medium">New Connection</span>
                <button @click="showNewConnectionModal = false" class="hover:text-red-500 transition-colors">
                  <X class="w-4 h-4 text-slate-500 hover:text-slate-300" />
                </button>
            </header>
            
            <div class="p-6 space-y-4">
                <div class="space-y-1">
                    <label class="text-xs text-slate-400 font-medium">Name (Optional)</label>
                    <input v-model="connectionForm.name" type="text" 
                      class="w-full border rounded p-2 text-sm focus:border-blue-500 outline-none transition-all shadow-inner"
                      :style="{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-main)', color: 'var(--text-primary)' }"
                      placeholder="My Server">
                </div>
                
                <div class="grid grid-cols-4 gap-4">
                    <div class="col-span-3 space-y-1">
                        <label class="text-xs text-slate-400 font-medium">Host</label>
                        <input v-model="connectionForm.host" type="text" 
                          class="w-full border rounded p-2 text-sm focus:border-blue-500 outline-none transition-all shadow-inner"
                          :style="{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-main)', color: 'var(--text-primary)' }"
                          placeholder="192.168.1.1">
                    </div>
                    <div class="space-y-1">
                        <label class="text-xs text-slate-400 font-medium">Port</label>
                        <input v-model.number="connectionForm.port" type="number" 
                          class="w-full border rounded p-2 text-sm focus:border-blue-500 outline-none transition-all shadow-inner"
                          :style="{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-main)', color: 'var(--text-primary)' }"
                          placeholder="22">
                    </div>
                </div>
                
                <div class="space-y-1">
                    <label class="text-xs text-slate-400 font-medium">Username</label>
                    <input v-model="connectionForm.username" type="text" 
                      class="w-full border rounded p-2 text-sm focus:border-blue-500 outline-none transition-all shadow-inner"
                      :style="{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-main)', color: 'var(--text-primary)' }"
                      placeholder="root">
                </div>
                
                <div class="space-y-1">
                    <label class="text-xs text-slate-400 font-medium">Password</label>
                    <input v-model="connectionForm.password" type="password" 
                      class="w-full border rounded p-2 text-sm focus:border-blue-500 outline-none transition-all shadow-inner"
                      :style="{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-main)', color: 'var(--text-primary)' }"
                      placeholder="•••••">
                </div>
                
                <div class="flex items-center space-x-3 pt-2">
                    <input v-model="saveToVault" type="checkbox" id="saveVault" class="w-4 h-4 rounded border-slate-700 text-blue-600 focus:ring-blue-500"
                      :class="resolvedTheme === 'light' ? 'bg-white border-slate-300' : 'bg-[#0f172a] border-slate-700'">
                    <label for="saveVault" class="text-xs text-slate-400 cursor-pointer select-none">Save to Credential Vault</label>
                </div>

                <div v-if="validationError" class="p-2 bg-red-500/10 border border-red-500/20 rounded text-xs text-red-400">
                    {{ validationError }}
                </div>
            </div>

            <footer class="px-4 py-3 border-t flex justify-end space-x-2 transition-colors duration-300"
              :class="resolvedTheme === 'light' ? 'bg-slate-100 border-slate-300' : 'bg-[#0f172a] border-slate-700'">
                <button @click="showNewConnectionModal = false" :disabled="isValidating" 
                  class="px-3 py-1.5 rounded text-sm transition-colors disabled:opacity-50"
                  :class="resolvedTheme === 'light' ? 'hover:bg-slate-200 text-slate-600' : 'hover:bg-slate-800 text-slate-400'">
                  Cancel
                </button>
                <button @click="createConnection" :disabled="isValidating" 
                  class="px-3 py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium transition-colors disabled:opacity-50 flex items-center shadow-lg shadow-blue-500/20">
                    <span v-if="isValidating" class="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin mr-2"></span>
                    {{ isValidating ? 'Testing...' : 'Connect' }}
                </button>
            </footer>
        </div>
    </div>

    <!-- File Editor Modal -->
    <FileEditor 
      v-if="editingFile"
      :sessionId="editingFile.sessionId"
      :path="editingFile.path"
      :appTheme="resolvedTheme"
      @close="editingFile = null"
    />

    <!-- Unlock Vault Modal -->
    <UnlockVault 
        v-if="showUnlockModal"
        :appTheme="resolvedTheme"
        @unlocked="onVaultUnlocked"
        @close="showUnlockModal = false"
    />

    <!-- Edit Vault Connection Modal -->
    <div v-if="editingVaultConnection" class="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center">
        <div class="border rounded-xl w-[480px] shadow-2xl overflow-hidden transition-colors duration-300"
          :class="resolvedTheme === 'light' ? 'bg-white border-slate-200' : 'bg-[#1e293b] border-slate-700'">
            <header class="px-4 py-3 border-b flex justify-between items-center transition-colors duration-300"
              :class="resolvedTheme === 'light' ? 'bg-slate-100 border-slate-300 text-slate-900' : 'bg-[#0f172a] border-slate-700 text-slate-200'">
                <span class="font-medium">Edit Vault Connection</span>
                <button @click="editingVaultConnection = null" class="hover:text-red-500 transition-colors">
                  <X class="w-4 h-4 text-slate-500 hover:text-slate-300" />
                </button>
            </header>
            
            <div class="p-6 space-y-4">
                <div class="space-y-1">
                    <label class="text-xs text-slate-400 font-medium">Name</label>
                    <input v-model="editingVaultConnection.name" type="text" 
                      class="w-full border rounded p-2 text-sm focus:border-blue-500 outline-none transition-all shadow-inner"
                      :style="{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-main)', color: 'var(--text-primary)' }"
                      placeholder="My Server">
                </div>
                
                <div class="grid grid-cols-4 gap-4">
                    <div class="col-span-3 space-y-1">
                        <label class="text-xs text-slate-400 font-medium">Host</label>
                        <input v-model="editingVaultConnection.host" type="text" 
                          class="w-full border rounded p-2 text-sm focus:border-blue-500 outline-none transition-all shadow-inner"
                          :style="{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-main)', color: 'var(--text-primary)' }"
                          placeholder="192.168.1.1">
                    </div>
                    <div class="space-y-1">
                        <label class="text-xs text-slate-400 font-medium">Port</label>
                        <input v-model.number="editingVaultConnection.port" type="number" 
                          class="w-full border rounded p-2 text-sm focus:border-blue-500 outline-none transition-all shadow-inner"
                          :style="{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-main)', color: 'var(--text-primary)' }"
                          placeholder="22">
                    </div>
                </div>
                
                <div class="space-y-1">
                    <label class="text-xs text-slate-400 font-medium">Username</label>
                    <input v-model="editingVaultConnection.username" type="text" 
                      class="w-full border rounded p-2 text-sm focus:border-blue-500 outline-none transition-all shadow-inner"
                      :style="{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-main)', color: 'var(--text-primary)' }"
                      placeholder="root">
                </div>
                
                <div class="space-y-1">
                    <label class="text-xs text-slate-400 font-medium">Password</label>
                    <input v-model="editingVaultConnection.password" type="password" 
                      class="w-full border rounded p-2 text-sm focus:border-blue-500 outline-none transition-all shadow-inner"
                      :style="{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-main)', color: 'var(--text-primary)' }"
                      placeholder="•••••">
                </div>
            </div>

            <footer class="px-4 py-3 border-t flex justify-end space-x-2 transition-colors duration-300"
              :class="resolvedTheme === 'light' ? 'bg-slate-100 border-slate-300' : 'bg-[#0f172a] border-slate-700'">
                <button @click="editingVaultConnection = null" 
                  class="px-3 py-1.5 rounded text-sm transition-colors"
                  :class="resolvedTheme === 'light' ? 'hover:bg-slate-200 text-slate-600' : 'hover:bg-slate-800 text-slate-400'">
                  Cancel
                </button>
                <button @click="saveVaultEdit" 
                  class="px-3 py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium transition-colors flex items-center shadow-lg shadow-blue-500/20">
                    <Save class="w-3 h-3 mr-2" />
                    Save Changes
                </button>
            </footer>
        </div>
    </div>
  </div>
</template>

<style>
.app-region-drag {
  -webkit-app-region: drag;
}
.app-region-no-drag {
  -webkit-app-region: no-drag;
}

/* Custom Scrollbar */
::-webkit-scrollbar {
  width: 8px;
  height: 8px;
}
::-webkit-scrollbar-track {
  background: transparent;
}
::-webkit-scrollbar-thumb {
  background: #1e293b;
  border-radius: 4px;
}
::-webkit-scrollbar-thumb:hover {
  background: #334155;
}
</style>
