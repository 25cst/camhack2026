import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useParams } from 'react-router-dom'
import { ProblemListPage } from './pages/ProblemListPage'
import { SettingsPage } from './pages/SettingsPage'

// The workspace pulls in CodeMirror; keep it out of the problem list's bundle.
const ProblemPage = lazy(() => import('./pages/ProblemPage').then((m) => ({ default: m.ProblemPage })))

function ProblemRedirect() {
  const { slug } = useParams()
  return <Navigate to={`/problems/${slug}/description`} replace />
}

export default function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <Suspense fallback={<div className="h-full bg-layer-0" />}>
        <Routes>
          <Route path="/" element={<ProblemListPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/problems/:slug" element={<ProblemRedirect />} />
          <Route path="/problems/:slug/:tab" element={<ProblemPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}
