<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount, watch, nextTick } from 'vue'
import { Monitor, Wifi, WifiOff, Maximize, Minimize2, Clipboard, Power, Keyboard, RefreshCw } from 'lucide-vue-next'

const props = defineProps<{
    sessionId: string
    appTheme: 'light' | 'dark'
}>()

const emit = defineEmits(['connected', 'disconnected'])

// Connection form
const vncHost = ref('localhost')
const vncPort = ref(5900)
const vncPassword = ref('')

// State
const isConnecting = ref(false)
const isConnected = ref(false)
const connectionError = ref('')
const statusMessage = ref('')
const isScaling = ref(true)
const isFullscreen = ref(false)

// noVNC
let rfb: any = null
const vncContainer = ref<HTMLDivElement | null>(null)

const connect = async () => {
    connectionError.value = ''
    isConnecting.value = true
    statusMessage.value = 'Starting VNC proxy...'

    try {
        const { electronAPI } = window as any

        // Start the WebSocket proxy in the main process
        const proxyResult = await electronAPI.vncConnect(
            props.sessionId,
            vncHost.value,
            vncPort.value
        )

        if (!proxyResult.success) {
            throw new Error(proxyResult.error || 'Failed to start VNC proxy')
        }

        statusMessage.value = 'Connecting to VNC server...'

        // Wait for the container to be ready
        await nextTick()

        // Dynamically import noVNC's RFB module
        const { default: RFB } = await import('@novnc/novnc')

        // Create the noVNC connection
        rfb = new RFB(vncContainer.value!, proxyResult.wsUrl, {
            credentials: vncPassword.value ? { password: vncPassword.value } : undefined,
            wsProtocols: ['binary'],
        })

        // Configure display
        rfb.scaleViewport = isScaling.value
        rfb.resizeSession = false
        rfb.clipViewport = false
        rfb.showDotCursor = true
        rfb.qualityLevel = 6
        rfb.compressionLevel = 2

        // Event listeners
        rfb.addEventListener('connect', () => {
            console.log('[VNC] Connected successfully')
            isConnected.value = true
            isConnecting.value = false
            statusMessage.value = ''
            emit('connected')
        })

        rfb.addEventListener('disconnect', (e: any) => {
            console.log('[VNC] Disconnected', e.detail)
            const wasConnected = isConnected.value
            isConnected.value = false
            isConnecting.value = false

            if (e.detail?.clean) {
                statusMessage.value = 'Disconnected'
            } else {
                connectionError.value = 'Connection lost unexpectedly'
            }

            rfb = null
            emit('disconnected')

            // Cleanup the proxy
            const { electronAPI } = window as any
            electronAPI.vncDisconnect(props.sessionId)
        })

        rfb.addEventListener('securityfailure', (e: any) => {
            console.error('[VNC] Security failure:', e.detail)
            connectionError.value = `Authentication failed: ${e.detail?.reason || 'Invalid credentials'}`
            isConnecting.value = false
        })

        rfb.addEventListener('credentialsrequired', () => {
            if (vncPassword.value) {
                rfb.sendCredentials({ password: vncPassword.value })
            } else {
                connectionError.value = 'VNC server requires a password'
                isConnecting.value = false
            }
        })

        rfb.addEventListener('desktopname', (e: any) => {
            statusMessage.value = `Connected: ${e.detail?.name || 'Remote Desktop'}`
        })

    } catch (err: any) {
        console.error('[VNC] Connection error:', err)
        connectionError.value = err.message || 'Failed to connect'
        isConnecting.value = false
        rfb = null

        // Cleanup the proxy
        const { electronAPI } = window as any
        electronAPI.vncDisconnect(props.sessionId)
    }
}

const disconnect = async () => {
    if (rfb) {
        rfb.disconnect()
        rfb = null
    }

    isConnected.value = false
    isConnecting.value = false

    const { electronAPI } = window as any
    await electronAPI.vncDisconnect(props.sessionId)
}

const toggleScaling = () => {
    isScaling.value = !isScaling.value
    if (rfb) {
        rfb.scaleViewport = isScaling.value
    }
}

const toggleFullscreen = () => {
    const el = vncContainer.value?.parentElement
    if (!el) return

    if (!document.fullscreenElement) {
        el.requestFullscreen()
        isFullscreen.value = true
    } else {
        document.exitFullscreen()
        isFullscreen.value = false
    }
}

const sendCtrlAltDel = () => {
    if (rfb) {
        rfb.sendCtrlAltDel()
    }
}

const syncClipboard = async () => {
    if (!rfb) return
    try {
        const text = await navigator.clipboard.readText()
        rfb.clipboardPasteFrom(text)
        statusMessage.value = 'Clipboard synced'
        setTimeout(() => {
            if (isConnected.value) statusMessage.value = ''
        }, 2000)
    } catch {
        statusMessage.value = 'Clipboard access denied'
        setTimeout(() => {
            if (isConnected.value) statusMessage.value = ''
        }, 2000)
    }
}

const refreshConnection = () => {
    disconnect().then(() => {
        setTimeout(() => connect(), 300)
    })
}

// Handle fullscreen changes
const onFullscreenChange = () => {
    isFullscreen.value = !!document.fullscreenElement
}

onMounted(() => {
    document.addEventListener('fullscreenchange', onFullscreenChange)
})

onBeforeUnmount(() => {
    document.removeEventListener('fullscreenchange', onFullscreenChange)
    if (rfb) {
        rfb.disconnect()
        rfb = null
    }
    const { electronAPI } = window as any
    electronAPI?.vncDisconnect(props.sessionId)
})
</script>

<template>
    <div class="flex flex-col h-full overflow-hidden">
        <!-- Not connected: Show connection form -->
        <div v-if="!isConnected && !isConnecting" class="flex-1 flex items-center justify-center p-8">
            <div class="w-full max-w-md space-y-6">
                <!-- Header -->
                <div class="text-center space-y-3">
                    <div class="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto shadow-lg"
                        :class="appTheme === 'light' ? 'bg-indigo-100 text-indigo-600' : 'bg-indigo-500/10 text-indigo-400'"
                    >
                        <Monitor class="w-8 h-8" />
                    </div>
                    <h2 class="text-xl font-bold" :class="appTheme === 'light' ? 'text-slate-900' : 'text-slate-100'">
                        Remote Desktop
                    </h2>
                    <p class="text-sm" :class="appTheme === 'light' ? 'text-slate-500' : 'text-slate-400'">
                        Connect to a VNC server through your active SSH session.
                    </p>
                </div>

                <!-- Form -->
                <div class="space-y-4 rounded-2xl border p-6 transition-colors"
                    :class="appTheme === 'light' ? 'bg-white border-slate-200 shadow-sm' : 'bg-[#1e293b]/50 border-slate-800'"
                >
                    <div class="grid grid-cols-3 gap-4">
                        <div class="col-span-2 space-y-1">
                            <label class="text-xs font-bold uppercase tracking-wider"
                                :class="appTheme === 'light' ? 'text-slate-500' : 'text-slate-500'"
                            >VNC Host</label>
                            <input v-model="vncHost" type="text"
                                class="w-full border rounded-xl p-3 text-sm focus:border-blue-500 outline-none transition-all shadow-inner"
                                :class="appTheme === 'light' ? 'bg-white border-slate-300 text-slate-900' : 'bg-[#0f172a] border-slate-700 text-slate-300'"
                                placeholder="localhost"
                            >
                        </div>
                        <div class="space-y-1">
                            <label class="text-xs font-bold uppercase tracking-wider"
                                :class="appTheme === 'light' ? 'text-slate-500' : 'text-slate-500'"
                            >Port</label>
                            <input v-model.number="vncPort" type="number"
                                class="w-full border rounded-xl p-3 text-sm focus:border-blue-500 outline-none transition-all shadow-inner"
                                :class="appTheme === 'light' ? 'bg-white border-slate-300 text-slate-900' : 'bg-[#0f172a] border-slate-700 text-slate-300'"
                                placeholder="5900"
                            >
                        </div>
                    </div>

                    <div class="space-y-1">
                        <label class="text-xs font-bold uppercase tracking-wider"
                            :class="appTheme === 'light' ? 'text-slate-500' : 'text-slate-500'"
                        >VNC Password <span class="opacity-50">(optional)</span></label>
                        <input v-model="vncPassword" type="password"
                            class="w-full border rounded-xl p-3 text-sm focus:border-blue-500 outline-none transition-all shadow-inner"
                            :class="appTheme === 'light' ? 'bg-white border-slate-300 text-slate-900' : 'bg-[#0f172a] border-slate-700 text-slate-300'"
                            placeholder="•••••"
                        >
                    </div>

                    <!-- Error message -->
                    <div v-if="connectionError"
                        class="p-3 rounded-lg border text-xs font-medium"
                        :class="appTheme === 'light' ? 'bg-red-50 border-red-200 text-red-700' : 'bg-red-500/10 border-red-500/20 text-red-400'"
                    >
                        {{ connectionError }}
                    </div>

                    <!-- Connect button -->
                    <button @click="connect"
                        class="w-full py-3 rounded-xl text-sm font-bold transition-all flex items-center justify-center space-x-2 shadow-lg"
                        :class="appTheme === 'light'
                            ? 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-indigo-500/20'
                            : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-indigo-500/20'"
                    >
                        <Wifi class="w-4 h-4" />
                        <span>Connect</span>
                    </button>
                </div>

                <p class="text-[10px] text-center uppercase tracking-widest font-bold italic"
                    :class="appTheme === 'light' ? 'text-slate-400' : 'text-slate-600'"
                >
                    Traffic is encrypted through your SSH tunnel.
                </p>
            </div>
        </div>

        <!-- Connecting spinner -->
        <div v-if="isConnecting && !isConnected" class="flex-1 flex items-center justify-center">
            <div class="text-center space-y-4">
                <div class="w-12 h-12 border-4 rounded-full animate-spin mx-auto"
                    :class="appTheme === 'light' ? 'border-slate-200 border-t-indigo-600' : 'border-slate-700 border-t-indigo-500'"
                ></div>
                <p class="text-sm font-medium" :class="appTheme === 'light' ? 'text-slate-600' : 'text-slate-400'">
                    {{ statusMessage || 'Connecting...' }}
                </p>
                <button @click="disconnect"
                    class="text-xs text-red-400 hover:text-red-300 transition-colors"
                >Cancel</button>
            </div>
        </div>

        <!-- Connected: Toolbar + VNC Canvas -->
        <div v-show="isConnected" class="flex-1 flex flex-col overflow-hidden">
            <!-- Toolbar -->
            <div class="h-10 flex items-center justify-between px-3 border-b shrink-0 transition-colors"
                :class="appTheme === 'light' ? 'bg-slate-100 border-slate-200' : 'bg-[#0d1526] border-slate-800'"
            >
                <div class="flex items-center space-x-3">
                    <!-- Status indicator -->
                    <div class="flex items-center space-x-2">
                        <div class="w-2 h-2 rounded-full bg-green-500 animate-pulse shadow-[0_0_8px_rgba(34,197,94,0.6)]"></div>
                        <span class="text-[10px] uppercase tracking-widest font-bold"
                            :class="appTheme === 'light' ? 'text-slate-600' : 'text-slate-500'"
                        >VNC Connected</span>
                    </div>

                    <span v-if="statusMessage" class="text-[10px] italic"
                        :class="appTheme === 'light' ? 'text-slate-500' : 'text-slate-600'"
                    >{{ statusMessage }}</span>
                </div>

                <div class="flex items-center space-x-1">
                    <!-- Scale toggle -->
                    <button @click="toggleScaling" :title="isScaling ? 'Disable scaling' : 'Enable scaling'"
                        class="p-1.5 rounded-lg transition-all"
                        :class="[
                            isScaling 
                                ? (appTheme === 'light' ? 'bg-indigo-100 text-indigo-600' : 'bg-indigo-500/20 text-indigo-400')
                                : (appTheme === 'light' ? 'text-slate-500 hover:bg-slate-200' : 'text-slate-500 hover:bg-slate-800')
                        ]"
                    >
                        <Maximize class="w-3.5 h-3.5" />
                    </button>

                    <!-- Fullscreen -->
                    <button @click="toggleFullscreen" title="Toggle fullscreen"
                        class="p-1.5 rounded-lg transition-all"
                        :class="appTheme === 'light' ? 'text-slate-500 hover:bg-slate-200' : 'text-slate-500 hover:bg-slate-800'"
                    >
                        <Minimize2 v-if="isFullscreen" class="w-3.5 h-3.5" />
                        <Maximize v-else class="w-3.5 h-3.5" />
                    </button>

                    <!-- Clipboard sync -->
                    <button @click="syncClipboard" title="Paste clipboard to remote"
                        class="p-1.5 rounded-lg transition-all"
                        :class="appTheme === 'light' ? 'text-slate-500 hover:bg-slate-200' : 'text-slate-500 hover:bg-slate-800'"
                    >
                        <Clipboard class="w-3.5 h-3.5" />
                    </button>

                    <!-- Ctrl+Alt+Del -->
                    <button @click="sendCtrlAltDel" title="Send Ctrl+Alt+Del"
                        class="p-1.5 rounded-lg transition-all"
                        :class="appTheme === 'light' ? 'text-slate-500 hover:bg-slate-200' : 'text-slate-500 hover:bg-slate-800'"
                    >
                        <Keyboard class="w-3.5 h-3.5" />
                    </button>

                    <!-- Refresh -->
                    <button @click="refreshConnection" title="Reconnect"
                        class="p-1.5 rounded-lg transition-all"
                        :class="appTheme === 'light' ? 'text-slate-500 hover:bg-slate-200' : 'text-slate-500 hover:bg-slate-800'"
                    >
                        <RefreshCw class="w-3.5 h-3.5" />
                    </button>

                    <!-- Divider -->
                    <div class="w-px h-5 mx-1" :class="appTheme === 'light' ? 'bg-slate-300' : 'bg-slate-700'"></div>

                    <!-- Disconnect -->
                    <button @click="disconnect" title="Disconnect"
                        class="p-1.5 rounded-lg text-red-400 hover:bg-red-500/10 transition-all"
                    >
                        <Power class="w-3.5 h-3.5" />
                    </button>
                </div>
            </div>

            <!-- VNC Canvas Container -->
            <div ref="vncContainer" class="flex-1 overflow-hidden bg-black"></div>
        </div>
    </div>
</template>
