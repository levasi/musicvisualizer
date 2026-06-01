<script setup lang="ts">
import type { StoredProjectMeta } from '~/utils/projectStore'

const props = defineProps<{
  open: boolean
  projects: StoredProjectMeta[]
  projectsLoading: boolean
  busy: boolean
  currentProjectId: string | null
  projectName: string
  isDirty: boolean
  saveAsMode: boolean
  currentLabel: string
  isLoggedIn: boolean
  authLoaded: boolean
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
  toggle: []
  save: []
  'save-as': []
  new: []
  open: [id: string]
  'rename-project': [payload: { id: string; name: string }]
  'set-draft-name': [name: string]
  delete: [payload: { id: string; name: string }]
  login: []
}>()

const menuRef = ref<HTMLElement | null>(null)
const editInputRef = ref<HTMLInputElement | null>(null)

/** Project id being renamed, or "draft" for unsaved current work */
const editingKey = ref<string | null>(null)
const draftName = ref('')

const isEditingDraft = computed(() => editingKey.value === 'draft')

function formatWhen(iso: string) {
  const d = new Date(iso)
  const now = new Date()
  const sameDay = d.toDateString() === now.toDateString()
  if (sameDay) {
    return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
  }
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

function startRename(key: string, name: string, e: Event) {
  e.stopPropagation()
  editingKey.value = key
  draftName.value = name
  nextTick(() => editInputRef.value?.focus())
}

function cancelRename() {
  editingKey.value = null
  draftName.value = ''
}

function commitRename() {
  const key = editingKey.value
  if (!key) return
  const name = draftName.value.trim() || 'Untitled project'
  if (key === 'draft') {
    emit('set-draft-name', name)
    cancelRename()
    return
  }
  emit('rename-project', { id: key, name })
  cancelRename()
}

function onEditKeydown(e: KeyboardEvent) {
  if (e.key === 'Enter') {
    e.preventDefault()
    commitRename()
  } else if (e.key === 'Escape') {
    e.preventDefault()
    cancelRename()
  }
}

onMounted(() => {
  const onDocClick = (e: MouseEvent) => {
    const el = menuRef.value
    if (!el || el.contains(e.target as Node)) return
    emit('update:open', false)
    cancelRename()
  }
  document.addEventListener('click', onDocClick)
  onUnmounted(() => document.removeEventListener('click', onDocClick))
})

watch(() => props.open, (isOpen) => {
  if (!isOpen) cancelRename()
})
</script>

<template>
  <div ref="menuRef" class="relative flex items-center gap-2 flex-wrap">
    <span
      class="hidden sm:inline text-xs text-gray-400 truncate max-w-[160px]"
      :title="currentLabel"
    >
      <span
        v-if="isDirty"
        class="inline-block w-1.5 h-1.5 rounded-full bg-amber-400 mr-1.5 align-middle"
        aria-hidden="true"
      />
      {{ currentLabel }}
    </span>

    <template v-if="authLoaded && !isLoggedIn">
      <button type="button" class="btn-ghost text-sm" @click="emit('login')">
        Sign in to save
      </button>
    </template>

    <template v-else-if="authLoaded && isLoggedIn">
      <button
        type="button"
        class="btn-primary text-sm px-3"
        :disabled="busy"
        :title="currentProjectId && !saveAsMode ? 'Save changes' : 'Save project'"
        @click="emit('save')"
      >
        {{ busy ? 'Saving…' : (currentProjectId && !saveAsMode ? 'Save' : 'Save project') }}
      </button>

      <button
        type="button"
        class="btn-ghost text-sm"
        :disabled="busy"
        aria-haspopup="true"
        :aria-expanded="open"
        @click.stop="emit('toggle')"
      >
        Projects
        <span class="text-gray-500 ml-0.5">{{ projects.length ? `(${projects.length})` : '' }}</span>
      </button>

      <div
        v-if="open"
        class="absolute right-0 top-full mt-2 z-50 w-[min(100vw-2rem,22rem)] rounded-xl border border-white/10 bg-[#0c0c10] shadow-xl overflow-hidden"
        @click.stop
      >
        <div class="px-3 py-2.5 border-b border-white/5">
          <p class="text-[10px] uppercase tracking-wider text-gray-500 mb-2">Current</p>
          <div v-if="isEditingDraft" class="flex items-center gap-1.5">
            <input
              ref="editInputRef"
              v-model="draftName"
              type="text"
              class="input-field text-sm flex-1 min-w-0"
              placeholder="Project name"
              :disabled="busy"
              @keydown="onEditKeydown"
            >
            <button
              type="button"
              class="shrink-0 p-1.5 rounded-lg text-emerald-400 hover:bg-white/5"
              title="Apply name"
              :disabled="busy"
              @click="commitRename"
            >
              <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            </button>
            <button
              type="button"
              class="shrink-0 p-1.5 rounded-lg text-gray-400 hover:bg-white/5"
              title="Cancel"
              :disabled="busy"
              @click="cancelRename"
            >
              <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
          <div v-else class="flex items-center gap-1 min-w-0">
            <p class="flex-1 min-w-0 text-sm text-gray-200 truncate font-medium" :title="projectName">
              {{ projectName }}
            </p>
            <button
              type="button"
              class="shrink-0 p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/5"
              title="Rename"
              :disabled="busy"
              @click="startRename(currentProjectId ?? 'draft', projectName, $event)"
            >
              <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10" />
              </svg>
            </button>
          </div>
          <p v-if="saveAsMode" class="text-[10px] text-amber-400/90 mt-1.5">
            Save as new — the next save creates a separate project.
          </p>
          <p v-else-if="isDirty" class="text-[10px] text-gray-500 mt-1.5">
            Unsaved changes
          </p>
        </div>

        <div class="px-2 py-2 flex flex-wrap gap-1.5 border-b border-white/5">
          <button type="button" class="btn-ghost text-xs py-1.5" :disabled="busy" @click="emit('save')">
            {{ currentProjectId && !saveAsMode ? 'Save' : 'Save now' }}
          </button>
          <button type="button" class="btn-ghost text-xs py-1.5" :disabled="busy" @click="emit('save-as')">
            Save as…
          </button>
          <button type="button" class="btn-ghost text-xs py-1.5" :disabled="busy" @click="emit('new')">
            New
          </button>
        </div>

        <div class="px-3 py-2">
          <p class="text-[10px] uppercase tracking-wider text-gray-500 mb-2">Your projects</p>
          <p v-if="projectsLoading" class="text-xs text-gray-500 py-3 text-center">Loading…</p>
          <p v-else-if="projects.length === 0" class="text-xs text-gray-500 py-3">
            No saved projects yet. Use Save project to store your work.
          </p>
          <ul v-else class="max-h-52 overflow-y-auto studio-sidebar-scroll divide-y divide-white/5">
            <li
              v-for="item in projects"
              :key="item.id"
              class="flex items-center gap-0.5 py-1"
            >
              <template v-if="editingKey === item.id">
                <input
                  ref="editInputRef"
                  v-model="draftName"
                  type="text"
                  class="input-field text-sm flex-1 min-w-0 mx-1"
                  :disabled="busy"
                  @keydown="onEditKeydown"
                >
                <button
                  type="button"
                  class="shrink-0 p-1.5 rounded-lg text-emerald-400 hover:bg-white/5"
                  title="Apply"
                  :disabled="busy"
                  @click="commitRename"
                >
                  <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                </button>
                <button
                  type="button"
                  class="shrink-0 p-1.5 rounded-lg text-gray-400 hover:bg-white/5"
                  title="Cancel"
                  :disabled="busy"
                  @click="cancelRename"
                >
                  <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </template>
              <template v-else>
                <button
                  type="button"
                  class="flex-1 min-w-0 text-left px-2 py-1.5 rounded-lg text-sm transition-colors"
                  :class="item.id === currentProjectId
                    ? 'bg-white/10 text-white'
                    : 'text-gray-300 hover:bg-white/5 hover:text-white'"
                  :disabled="busy"
                  @click="emit('open', item.id)"
                >
                  <span class="block truncate font-medium">{{ item.name }}</span>
                  <span class="text-[10px] text-gray-500">{{ formatWhen(item.savedAt) }}</span>
                </button>
                <button
                  type="button"
                  class="shrink-0 p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/5"
                  :disabled="busy"
                  title="Rename"
                  @click="startRename(item.id, item.name, $event)"
                >
                  <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10" />
                  </svg>
                </button>
                <button
                  type="button"
                  class="shrink-0 p-1.5 rounded-lg text-red-300/80 hover:text-red-200 hover:bg-white/5"
                  :disabled="busy"
                  title="Delete"
                  @click="emit('delete', { id: item.id, name: item.name })"
                >
                  <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                </button>
              </template>
            </li>
          </ul>
        </div>
      </div>
    </template>
  </div>
</template>
