<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { Terminal } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import '@xterm/xterm/css/xterm.css'
import ContextMenu from './ContextMenu.vue'
import { 
    Copy, 
    Clipboard, 
    Trash2, 
    MousePointer2 
} from 'lucide-vue-next'

const props = defineProps<{
  session: {
    id: string
    type: 'local' | 'ssh'
    details?: any
  },
  settings?: {
    fontSize: number
    fontFamily: string
    theme: string
  },
  theme?: any,
  appTheme: 'light' | 'dark',
  active: boolean
}>()

import { watch } from 'vue'

const terminalElement = ref<HTMLElement | null>(null)
let term: Terminal | null = null
let fitAddon: FitAddon | null = null
const sessionId = props.session.id // Use prop ID

// Context Menu State
const showMenu = ref(false)
const menuPos = ref({ x: 0, y: 0 })
const menuItems = ref<any[]>([])

const handleContextMenu = (e: MouseEvent) => {
    e.preventDefault()
    if (!term) return

    menuPos.value = { x: e.clientX, y: e.clientY }
    
    const selectedText = term.getSelection()
    
    menuItems.value = [
        { 
            label: 'Copy', 
            icon: Copy, 
            action: async () => {
                await navigator.clipboard.writeText(selectedText)
            },
            disabled: !selectedText
        },
        { 
            label: 'Paste', 
            icon: Clipboard, 
            action: async () => {
                const text = await navigator.clipboard.readText()
                if (term) term.paste(text)
            }
        },
        { divider: true },
        { 
            label: 'Select All', 
            icon: MousePointer2, 
            action: () => term?.selectAll() 
        },
        { 
            label: 'Clear Terminal', 
            icon: Trash2, 
            action: () => term?.clear(),
            danger: true
        }
    ]
    
    showMenu.value = true
}

onMounted(async () => {
  if (!terminalElement.value) return

  // Initialize Terminal
  term = new Terminal({
    cursorBlink: true,
    fontSize: props.settings?.fontSize || 14,
    fontFamily: props.settings?.fontFamily || '"JetBrains Mono", "Fira Code", monospace',
    theme: props.theme || {
      background: '#0f172a', // Slate 900
      foreground: '#cbd5e1', // Slate 300
      cursor: '#60a5fa',     // Blue 400
      selectionBackground: '#334155',
      black: '#000000', red: '#ef4444', green: '#22c55e', yellow: '#eab308',
      blue: '#3b82f6', magenta: '#a855f7', cyan: '#06b6d4', white: '#f8fafc',
    },
    allowProposedApi: true
  })

  fitAddon = new FitAddon()
  term.loadAddon(fitAddon)
  term.open(terminalElement.value)
  fitAddon.fit()

  // Terminal logic
  const { electronAPI } = (window as any)
  
  if (electronAPI) {
    term.onData(data => {
      electronAPI.ptyWrite(sessionId, data)
    })

    const removeListener = electronAPI.onPtyData(sessionId, (data: string) => {
      term?.write(data)
    })

    const handleResize = () => {
      if (!fitAddon || !term) return
      
      try {
        fitAddon.fit()
        // Guard against invalid/too small dims that cause terminal corruption
        if (term.cols > 2 && term.rows > 2) {
            electronAPI.ptyResize(sessionId, term.cols, term.rows)
        }
      } catch (e) {
        console.warn('Terminal fit failed:', e)
      }
    }

    // Initial fit with almost no delay to sync ASAP
    setTimeout(() => {
        handleResize()
    }, 10)

    window.addEventListener('resize', handleResize)

    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey) {
        e.preventDefault()
        if (!term) return

        const delta = e.deltaY > 0 ? -1 : 1
        const newSize = Math.max(6, Math.min(48, term.options.fontSize! + delta))
        
        if (newSize !== term.options.fontSize) {
          term.options.fontSize = newSize
          // Use nextTick equivalent or small timeout to ensure xterm has updated its internal dims
          setTimeout(() => {
            handleResize()
          }, 0)
        }
      }
    }

    terminalElement.value?.addEventListener('wheel', handleWheel, { passive: false })

    // Watch for settings changes
    watch(() => props.settings, (newSettings) => {
        if (!term || !newSettings) return
        if (newSettings.fontSize !== term.options.fontSize) {
            term.options.fontSize = newSettings.fontSize
            setTimeout(handleResize, 0)
        }
        if (newSettings.fontFamily !== term.options.fontFamily) {
            term.options.fontFamily = newSettings.fontFamily
            setTimeout(handleResize, 0)
        }
    }, { deep: true })

    watch(() => props.theme, (newTheme) => {
        if (!term || !newTheme) return
        term.options.theme = newTheme
    }, { deep: true })

    watch(() => props.active, (isActive) => {
        if (isActive && term) {
            setTimeout(() => {
                handleResize()
                term?.focus()
            }, 50)
        }
    })

    onUnmounted(() => {
      window.removeEventListener('resize', handleResize)
      terminalElement.value?.removeEventListener('wheel', handleWheel)
      removeListener()
      term?.dispose()
    })
  } else {
    term.write('\r\n\x1b[31mError: electronAPI not found. Make sure you are running in Electron.\x1b[0m\r\n')
  }
})
</script>

<template>
  <div 
    class="w-full h-full p-2 relative"
    :style="{ backgroundColor: props.theme?.background || '#0f172a' }"
    @contextmenu="handleContextMenu"
  >
    <div ref="terminalElement" class="w-full h-full"></div>
    
    <ContextMenu 
        v-if="showMenu"
        :x="menuPos.x"
        :y="menuPos.y"
        :items="menuItems"
        :theme="appTheme"
        @close="showMenu = false"
    />
  </div>
</template>

<style>
.xterm .xterm-viewport {
  background-color: transparent !important;
}
.xterm-screen {
  padding: 4px;
}
</style>
