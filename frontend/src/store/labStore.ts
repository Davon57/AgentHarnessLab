import { create } from 'zustand'

import type { DemoRole } from '../types/harness'

interface LabStore {
  role: DemoRole
  activeRunId: string | null
  setRole: (role: DemoRole) => void
  setActiveRunId: (runId: string | null) => void
}

export const useLabStore = create<LabStore>((set) => ({
  role: 'operator',
  activeRunId: null,
  setRole: (role) => set({ role }),
  setActiveRunId: (activeRunId) => set({ activeRunId }),
}))
