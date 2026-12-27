import './App.css';

import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { Toaster } from 'react-hot-toast';

import ProtectedRoute from './components/common/ProtectedRoute';
import AppLayout from './components/layout/AppLayout';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/Auth/LoginPage';
import RegisterPage from './pages/Auth/RegisterPage';
import DashboardPage from './pages/Auth/Dashboard/DashboardPage';
import FeatureWorkspace from './pages/Auth/Dashboard/FeatureWorkspace';

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <Toaster
          position="top-right"
          toastOptions={{
            className:
              '!bg-white !text-[#111827] dark:!bg-[#111827] dark:!text-[#F3F4F6] !border !border-[#E5E7EB] dark:!border-[#1F2937] !shadow-lg !rounded-xl !text-sm !font-medium',
          }}
        />
        <Router>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />

            {/* Protected Routes inside Persistent AppLayout */}
            <Route element={<ProtectedRoute />}>
              <Route element={<AppLayout />}>
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/chat" element={<Navigate to="/feature/ask" replace />} />
                <Route path="/feature/:featureId" element={<FeatureWorkspace />} />
                <Route path="/workspace" element={<FeatureWorkspace />} />
                <Route path="/workspace/:docId" element={<FeatureWorkspace />} />
                <Route path="/tools/notebook" element={<Navigate to="/dashboard" replace />} />
                <Route path="/tools/schedule" element={<Navigate to="/dashboard" replace />} />
                <Route path="/tools/analytics" element={<Navigate to="/dashboard" replace />} />
                <Route path="/tools/*" element={<Navigate to="/dashboard" replace />} />
                <Route path="*" element={<Navigate to="/dashboard" />} />
              </Route>
            </Route>
          </Routes>
        </Router>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
