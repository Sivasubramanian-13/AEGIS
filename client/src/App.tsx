
import { useEffect, useState } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'

import SplashScreen from './components/SplashScreen'
import AppLayout from './layouts/AppLayout'

import Home from './pages/Home'
import SignIn from './pages/SignIn'
import Scan from './pages/Scan'
import Activity from './pages/Activity'
import Review from './pages/Review'
import Settings from './pages/Settings'
import UploadSession from './pages/UploadSession'
import ScanSession from './pages/ScanSession'
import { apiFetch } from './lib/api'

type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated'

export default function App() {
  const [authStatus, setAuthStatus] = useState<AuthStatus>('loading')

  useEffect(() => {
    let active = true

    const checkAuth = async () => {
      try {
        const response = await apiFetch('/api/auth/me')

        if (!active) return

        setAuthStatus(response.ok ? 'authenticated' : 'unauthenticated')
      } catch {
        if (active) setAuthStatus('unauthenticated')
      }
    }

    const handleUnauthorized = () => {
      if (active) setAuthStatus('unauthenticated')
    }

    window.addEventListener('aegis:unauthorized', handleUnauthorized)
    checkAuth()

    return () => {
      active = false
      window.removeEventListener('aegis:unauthorized', handleUnauthorized)
    }
  }, [])

  if (authStatus === 'loading') {
    return <SplashScreen />
  }

  return (
    <Routes>
      {/* Public homepage */}
      <Route path="/" element={<Home />} />

      {/* Sign in */}
      <Route
        path="/signin"
        element={
          authStatus === 'authenticated'
            ? <Navigate to="/app" replace />
            : <SignIn />
        }
      />

      {/* Protected application */}
      <Route
        path="/app"
        element={
          authStatus === 'authenticated'
            ? <AppLayout />
            : <Navigate to="/signin" replace />
        }
      >
        <Route index element={<Scan />} />
        <Route path="activity" element={<Activity />} />
        <Route path="review" element={<Review />} />
        <Route path="settings" element={<Settings />} />
        <Route path="scan-session" element={<ScanSession />} />
        <Route path="upload-session" element={<UploadSession />} />
        <Route path="*" element={<Navigate to="/app" replace />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
