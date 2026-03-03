<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'

interface MenuItem {
  label: string
  icon?: any
  action: () => void
  danger?: boolean
  divider?: boolean
}

const props = defineProps<{
  items: MenuItem[]
  x: number
  y: number
  theme?: 'light' | 'dark'
}>()

const emit = defineEmits(['close'])

const menuRef = ref<HTMLElement | null>(null)
const adjustedX = ref(props.x)
const adjustedY = ref(props.y)

const handleClickOutside = (e: MouseEvent) => {
  if (menuRef.value && !menuRef.value.contains(e.target as Node)) {
    emit('close')
  }
}

onMounted(() => {
  document.addEventListener('mousedown', handleClickOutside)
  
  // Adjust position to keep menu within viewport
  if (menuRef.value) {
    const menuRect = menuRef.value.getBoundingClientRect()
    const padding = 10
    
    if (props.x + menuRect.width > window.innerWidth - padding) {
      adjustedX.value = props.x - menuRect.width
    }
    
    if (props.y + menuRect.height > window.innerHeight - padding) {
      adjustedY.value = props.y - menuRect.height
    }
  }
})

onUnmounted(() => {
  document.removeEventListener('mousedown', handleClickOutside)
})

const handleAction = (action: () => void) => {
  action()
  emit('close')
}
</script>

<template>
  <div 
    ref="menuRef"
    class="fixed z-[100] min-w-[180px] backdrop-blur-md border rounded-lg shadow-2xl py-1 overflow-hidden animate-in fade-in zoom-in duration-100 transition-colors"
    :class="theme === 'light' ? 'bg-white/95 border-slate-300' : 'bg-[#1e293b]/90 border-slate-700'"
    :style="{ left: adjustedX + 'px', top: adjustedY + 'px' }"
  >
    <div v-for="(item, index) in items" :key="index">
      <div v-if="item.divider" class="h-px my-1 mx-2" :class="theme === 'light' ? 'bg-slate-200' : 'bg-slate-700'"></div>
      <button
        v-else
        @click="handleAction(item.action)"
        class="w-full text-left px-3 py-1.5 flex items-center space-x-3 transition-colors group"
        :class="theme === 'light' ? 'hover:bg-blue-50' : 'hover:bg-blue-600/20'"
      >
        <component 
          v-if="item.icon" 
          :is="item.icon" 
          :class="['w-3.5 h-3.5', item.danger ? 'text-red-500' : (theme === 'light' ? 'text-slate-500 group-hover:text-blue-600' : 'text-slate-400 group-hover:text-blue-400')]" 
        />
        <span :class="['text-xs font-medium', item.danger ? 'text-red-500' : (theme === 'light' ? 'text-slate-900 font-semibold' : 'text-slate-200')]">
          {{ item.label }}
        </span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.animate-in {
  animation: animate-in 0.1s ease-out;
}
@keyframes animate-in {
  from {
    opacity: 0;
    transform: scale(0.95);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}
</style>
