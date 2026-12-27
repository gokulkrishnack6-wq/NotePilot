import './App.css';

import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { useAuth } from './hooks/useAuth';
import { Toaster } from 'react-hot-toast';

import ProtectedRoute from './components/common/ProtectedRoute';
import AppLayout from './components/layout/AppLayout';
import LoginPage from './pages/Auth/LoginPage';
import RegisterPage from './pages/Auth/RegisterPage';
import DashboardPage from './pages/Auth/Dashboard/DashboardPage';
import FeatureWorkspace from './pages/Auth/Dashboard/FeatureWorkspace';

function RootRedirect() {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#FAF8F3] dark:bg-[#0F1714] flex items-center justify-center">
        <span className="w-7 h-7 border-[2.5px] border-[#1B4D3E]/25 border-t-[#1B4D3E] rounded-full animate-spin" />
      </div>
    );
  }

  return <Navigate to={isAuthenticated ? '/dashboard' : '/login'} replace />;
}

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <Toaster
          position="top-right"
          toastOptions={{
            className:
              '!bg-white !text-[#14261E] dark:!bg-[#14201B] dark:!text-[#EDF2EE] !border !border-[#E6E1D6] dark:!border-[#243830] !shadow-lg !rounded-xl !text-sm !font-medium',
          }}
        />
        <Router>
          <Routes>
            <Route path="/" element={<RootRedirect />} />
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
