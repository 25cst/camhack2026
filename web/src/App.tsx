import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom'
import { ConfirmDialog } from './components/ConfirmDialog'
import { ProblemListPage } from './pages/ProblemListPage'
import { SettingsPage } from './pages/SettingsPage'

// The workspaces (problem and playground) pull in CodeMirror and Learn pulls in
// the markdown renderer; keep them out of the problem list's bundle.
const ProblemPage = lazy(() => import('./pages/ProblemPage').then((m) => ({ default: m.ProblemPage })))
const LearnPage = lazy(() => import('./pages/LearnPage').then((m) => ({ default: m.LearnPage })))
const PlaygroundPage = lazy(() => import('./pages/PlaygroundPage').then((m) => ({ default: m.PlaygroundPage })))

function ProblemRedirect() {
  const { slug } = useParams()
  // Keep the query string, e.g. ?engine=mock.
  const { search } = useLocation()
  return <Navigate to={{ pathname: `/problems/${slug}/description`, search }} replace />
}

export default function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <Suspense fallback={<div className="h-full bg-layer-0" />}>
        <Routes>
          <Route path="/" element={<LearnPage />} />
          <Route path="/problems" element={<ProblemListPage />} />
          <Route path="/playground" element={<PlaygroundPage />} />
          <Route path="/playground/:project" element={<PlaygroundPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/problems/:slug" element={<ProblemRedirect />} />
          <Route path="/problems/:slug/:tab" element={<ProblemPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      <ConfirmDialog />
    </BrowserRouter>
  )
}
