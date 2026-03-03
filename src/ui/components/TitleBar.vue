<script setup lang="ts">
import { Minus, Square, X } from 'lucide-vue-next'

const minimize = () => {
  (window as any).electronAPI?.windowMinimize()
}

const toggleMaximize = () => {
  (window as any).electronAPI?.windowToggleMaximize()
}

const close = () => {
  (window as any).electronAPI?.windowClose()
}
</script>

<template>
  <header class="h-10 flex items-center justify-between px-3 bg-[#0b1222] border-b border-slate-800 select-none app-region-drag">
    
    <!-- Left: App Title / Icon -->
    <div class="flex items-center space-x-3 app-region-no-drag">
       <div class="w-3 h-3 rounded-full bg-blue-500"></div>
       <span class="text-xs font-medium text-slate-400 tracking-wider">STACKPORT</span>
    </div>

    <!-- Center: Search or other tools can go here (optional, handled by parent if needed, but keeping it simple for now) -->
    
    <!-- Right: Window Controls -->
    <div class="flex items-center space-x-1 app-region-no-drag">
      <button @click="minimize" class="p-1.5 hover:bg-slate-800 rounded-md text-slate-500 hover:text-white transition-colors">
        <Minus class="w-4 h-4" />
      </button>
      <button @click="toggleMaximize" class="p-1.5 hover:bg-slate-800 rounded-md text-slate-500 hover:text-white transition-colors">
        <Square class="w-3.5 h-3.5" />
      </button>
      <button @click="close" class="p-1.5 hover:bg-red-500/20 hover:text-red-400 rounded-md text-slate-500 transition-colors">
        <X class="w-4 h-4" />
      </button>
    </div>
  </header>
</template>

<style scoped>
.app-region-drag {
  -webkit-app-region: drag;
}
.app-region-no-drag {
  -webkit-app-region: no-drag;
}
</style>
