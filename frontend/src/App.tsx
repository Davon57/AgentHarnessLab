import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'

import { Layout } from './components/Layout'
import { ArchitecturePage } from './pages/ArchitecturePage'
import { EvaluationsPage } from './pages/EvaluationsPage'
import { LabPage } from './pages/LabPage'
import { LearnPage } from './pages/LearnPage'
import { MemoryPage } from './pages/MemoryPage'
import { RunsPage } from './pages/RunsPage'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
})

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Layout>
          <Routes>
            <Route path="/" element={<LabPage />} />
            <Route path="/runs" element={<RunsPage />} />
            <Route path="/memory" element={<MemoryPage />} />
            <Route path="/evaluations" element={<EvaluationsPage />} />
            <Route path="/architecture" element={<ArchitecturePage />} />
            <Route path="/learn" element={<LearnPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Layout>
      </BrowserRouter>
    </QueryClientProvider>
  )
}

export default App
