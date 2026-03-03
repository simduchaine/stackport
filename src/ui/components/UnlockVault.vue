<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { 
  ShieldCheck, 
  Lock, 
  KeyRound,
  AlertCircle,
  ArrowRight,
  X
} from 'lucide-vue-next'

const props = defineProps<{
  appTheme: 'light' | 'dark'
}>()

const emit = defineEmits(['unlocked', 'close'])

const isSetup = ref(false)
const password = ref('')
const confirmPassword = ref('')
const loading = ref(false)
const error = ref('')

const checkSetup = async () => {
    const { electronAPI } = (window as any)
    if (electronAPI) {
        isSetup.value = await electronAPI.vaultIsSetup()
    }
}

const handleAction = async () => {
    error.value = ''
    if (!password.value) {
        error.value = 'Password is required'
        return
    }

    const { electronAPI } = (window as any)
    loading.value = true

    try {
        if (!isSetup.value) {
            // Setup flow
            if (password.value !== confirmPassword.value) {
                error.value = 'Passwords do not match'
                loading.value = false
                return
            }
            if (password.value.length < 6) {
                error.value = 'Password must be at least 6 characters'
                loading.value = false
                return
            }
            await electronAPI.vaultSetup(password.value)
        } else {
            // Unlock flow
            await electronAPI.vaultUnlock(password.value)
        }
        emit('unlocked')
    } catch (err: any) {
        error.value = err.message || 'Authentication failed'
    } finally {
        loading.value = false
    }
}

onMounted(() => {
    checkSetup()
})
</script>

<template>
  <div class="fixed inset-0 backdrop-blur-sm z-[100] flex items-center justify-center p-4" :class="appTheme === 'light' ? 'bg-slate-900/20' : 'bg-[#0f172a]/40'" @click.self="emit('close')">
    <div class="border rounded-2xl w-full max-w-[400px] shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-300 relative" :class="appTheme === 'light' ? 'bg-white border-slate-200' : 'bg-[#1e293b] border-slate-700'">
        <!-- Close button if not setup (allow skipping auth) -->
        <button 
            @click="emit('close')"
            class="absolute top-4 right-4 p-1.5 rounded-lg text-slate-500 hover:text-slate-300 hover:bg-slate-800 transition-colors"
        >
            <X class="w-4 h-4" />
        </button>

        <div class="p-8 flex flex-col items-center text-center space-y-6">
            <!-- Icon -->
            <div class="w-16 h-16 bg-blue-600/20 rounded-2xl flex items-center justify-center text-blue-500 shadow-inner">
                <ShieldCheck class="w-8 h-8" />
            </div>

            <!-- Title & Desc -->
            <div class="space-y-2">
                <h2 class="text-xl font-bold" :class="appTheme === 'light' ? 'text-slate-900' : 'text-slate-100'">
                    {{ isSetup ? 'Unlock your Vault' : 'Setup Master Password' }}
                </h2>
                <p class="text-sm text-slate-400">
                    {{ isSetup 
                        ? 'Enter your master password to access your secure connections.' 
                        : 'Create a master password to encrypt your sensitive data and sessions.' 
                    }}
                </p>
            </div>

            <!-- Form -->
            <div class="w-full space-y-4 pt-2">
                <div class="space-y-1 text-left relative">
                    <label class="text-[10px] uppercase tracking-widest font-bold text-slate-500 pl-1">Master Password</label>
                    <div class="relative">
                        <Lock class="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                        <input 
                            v-model="password"
                            @keyup.enter="handleAction"
                            type="password" 
                            class="w-full border rounded-xl py-2.5 pl-10 pr-4 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all"
                            :class="appTheme === 'light' ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-[#0f172a] border-slate-700 text-slate-200'"
                            placeholder="••••••••••••"
                        />
                    </div>
                </div>

                <div v-if="!isSetup" class="space-y-1 text-left relative animate-in slide-in-from-top-2 duration-300">
                    <label class="text-[10px] uppercase tracking-widest font-bold text-slate-500 pl-1">Confirm Password</label>
                    <div class="relative">
                        <KeyRound class="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                        <input 
                            v-model="confirmPassword"
                            @keyup.enter="handleAction"
                            type="password" 
                            class="w-full border rounded-xl py-2.5 pl-10 pr-4 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all"
                            :class="appTheme === 'light' ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-[#0f172a] border-slate-700 text-slate-200'"
                            placeholder="••••••••••••"
                        />
                    </div>
                </div>

                <!-- Error -->
                <div v-if="error" class="flex items-start space-x-2 text-red-400 text-xs bg-red-400/10 p-3 rounded-lg border border-red-400/20 animate-in shake duration-300">
                    <AlertCircle class="w-4 h-4 flex-shrink-0" />
                    <span>{{ error }}</span>
                </div>

                <!-- Action Button -->
                <button 
                    @click="handleAction"
                    :disabled="loading"
                    class="group w-full bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white py-3 rounded-xl font-bold text-sm shadow-lg shadow-blue-900/40 transition-all flex items-center justify-center space-x-2"
                >
                    <span v-if="loading" class="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin"></span>
                    <span v-else>{{ isSetup ? 'Unlock Vault' : 'Create Vault' }}</span>
                    <ArrowRight v-if="!loading" class="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </button>
            </div>

            <!-- Disclaimer -->
            <p v-if="!isSetup" class="text-[10px] text-slate-500 leading-relaxed italic">
                Note: This password cannot be recovered. If lost, your saved credentials will remain encrypted and inaccessible.
            </p>
        </div>
    </div>
  </div>
</template>

<style scoped>
.animate-in {
  animation: animate-in 0.3s ease-out;
}
@keyframes animate-in {
  from { opacity: 0; transform: scale(0.95); }
  to { opacity: 1; transform: scale(1); }
}
.shake {
    animation: shake 0.3s cubic-bezier(.36,.07,.19,.97) both;
}
@keyframes shake {
  10%, 90% { transform: translate3d(-1px, 0, 0); }
  20%, 80% { transform: translate3d(2px, 0, 0); }
  30%, 50%, 70% { transform: translate3d(-4px, 0, 0); }
  40%, 60% { transform: translate3d(4px, 0, 0); }
}
</style>
