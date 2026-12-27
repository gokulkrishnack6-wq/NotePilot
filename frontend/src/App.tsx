import './App.css';

import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { Toaster } from 'react-hot-toast';

import ProtectedRoute from './components/common/ProtectedRoute';
import Navbar from './components/common/Navbar';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/Auth/LoginPage';
import RegisterPage from './pages/Auth/RegisterPage';
import DashboardPage from './pages/Auth/Dashboard/DashboardPage';
import FeatureWorkspace from './pages/Auth/Dashboard/FeatureWorkspace';

function ConditionalNavbar() {
  const location = useLocation();
  const hideNavbarRoutes = ['/', '/login', '/register'];
  if (hideNavbarRoutes.includes(location.pathname)) {
    return null;
  }
  return <Navbar />;
}

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <Toaster
          position="top-right"
          toastOptions={{
            className:
              '!bg-white !text-[#0F172A] dark:!bg-[#161822] dark:!text-[#F1F5F9] !border !border-[#E5E7EB] dark:!border-[#2E3347] !shadow-lg !rounded-xl !text-sm !font-medium',
          }}
        />
        <Router>
          <ConditionalNavbar />
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            {/* Protected Routes */}
            <Route element={<ProtectedRoute />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/feature/:featureId" element={<FeatureWorkspace />} />
              <Route path="/workspace" element={<FeatureWorkspace />} />
              <Route path="/workspace/:docId" element={<FeatureWorkspace />} />
              <Route path="*" element={<Navigate to="/dashboard" />} />
            </Route>
          </Routes>
        </Router>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
