import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './contexts/ThemeContext';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { JobStoreProvider } from './contexts/JobStoreContext';
import { PointerTrail } from './components/shared/PointerTrail';
import { AppShell } from './components/layout/AppShell';
import { OverviewPage } from './pages/OverviewPage';
import { PreCheckPage } from './pages/PreCheckPage';
import { ForgeryPage } from './pages/modules/ForgeryPage';
import { PrivacyBlurPage } from './pages/modules/PrivacyBlurPage';
import { NlpCoercionPage } from './pages/modules/NlpCoercionPage';
import { RoomsMatcherPage } from './pages/modules/RoomsMatcherPage';
import { OcrTriagePage } from './pages/modules/OcrTriagePage';
import { FusionPage } from './pages/modules/FusionPage';
import {
  AccommodationIntelPage,
  EntityIntelligencePage,
  IntelligenceCenterPage,
  InvestigationsPage,
  RiskClustersPage,
} from './pages/intelligence/IntelligencePages';
import { GeographyIntelPage, ThreatAnalyticsPage } from './pages/intelligence/AnalyticsPages';
import {
  ActivityHistoryPage,
  HelpDocsPage,
  NotificationsPage,
  ReportsPage,
  SavedRecordsPage,
  SettingsSecurityPage,
} from './pages/workspace/WorkspacePages';
import { AuthEntryPage, AuthFlowStepPage, LoginPage, RegisterPage } from './pages/auth/AuthPages';
import { AegisExperiencePage } from './pages/experience/AegisExperiencePage';

function RootEntry() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen aegis-atmosphere flex items-center justify-center text-xs font-mono" style={{ color: 'var(--text-secondary)' }}>
        INITIALIZING AEGISROUTE...
      </div>
    );
  }
  if (!user) return <AuthEntryPage defaultTab="login" />;
  return <Navigate to="/overview" replace />;
}

function ProtectedShellRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen aegis-atmosphere flex items-center justify-center text-xs font-mono" style={{ color: 'var(--text-secondary)' }}>
        VERIFYING SESSION...
      </div>
    );
  }
  if (!user) return <Navigate to="/" replace />;
  return <AppShell>{children}</AppShell>;
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <JobStoreProvider>
          <PointerTrail />
          <BrowserRouter>
            <Routes>
            {/* Root Landing = Auth Entry when unauthenticated, Overview Workspace when authenticated */}
            <Route path="/" element={<RootEntry />} />

            {/* Full-screen Cinematic 3D Experience */}
            <Route path="/experience" element={<AegisExperiencePage />} />

            {/* Authentication Suite */}
            <Route path="/auth/login" element={<LoginPage />} />
            <Route path="/auth/register" element={<RegisterPage />} />
            <Route path="/auth/forgot-password" element={<AuthFlowStepPage mode="forgot" />} />
            <Route path="/auth/reset-password" element={<AuthFlowStepPage mode="reset" />} />
            <Route path="/auth/verify-email" element={<AuthFlowStepPage mode="verify-email" />} />
            <Route path="/auth/otp" element={<AuthFlowStepPage mode="otp" />} />
            <Route path="/auth/mfa-enroll" element={<AuthFlowStepPage mode="mfa-enroll" />} />
            <Route path="/auth/mfa-challenge" element={<AuthFlowStepPage mode="mfa-challenge" />} />
            <Route path="/auth/new-device" element={<AuthFlowStepPage mode="new-device" />} />
            <Route path="/auth/sessions" element={<AuthFlowStepPage mode="sessions" />} />
            <Route path="/auth/callback" element={<Navigate to="/" replace />} />

            {/* Dedicated Modular ML Pipelines */}
            <Route path="/forgery" element={<ProtectedShellRoute><ForgeryPage /></ProtectedShellRoute>} />
            <Route path="/privacy-blur" element={<ProtectedShellRoute><PrivacyBlurPage /></ProtectedShellRoute>} />
            <Route path="/nlp-coercion" element={<ProtectedShellRoute><NlpCoercionPage /></ProtectedShellRoute>} />
            <Route path="/rooms" element={<ProtectedShellRoute><RoomsMatcherPage /></ProtectedShellRoute>} />
            <Route path="/ocr-triage" element={<ProtectedShellRoute><OcrTriagePage /></ProtectedShellRoute>} />
            <Route path="/fusion" element={<ProtectedShellRoute><FusionPage /></ProtectedShellRoute>} />
            <Route path="/graph" element={<ProtectedShellRoute><EntityIntelligencePage /></ProtectedShellRoute>} />

            {/* Main Intelligence Workspace */}
            <Route path="/overview" element={<ProtectedShellRoute><OverviewPage /></ProtectedShellRoute>} />
            <Route path="/intelligence" element={<ProtectedShellRoute><IntelligenceCenterPage /></ProtectedShellRoute>} />
            <Route path="/precheck" element={<ProtectedShellRoute><PreCheckPage /></ProtectedShellRoute>} />
            <Route path="/investigations" element={<ProtectedShellRoute><InvestigationsPage /></ProtectedShellRoute>} />
            <Route path="/entities" element={<ProtectedShellRoute><EntityIntelligencePage /></ProtectedShellRoute>} />
            <Route path="/clusters" element={<ProtectedShellRoute><RiskClustersPage /></ProtectedShellRoute>} />
            <Route path="/accommodation" element={<ProtectedShellRoute><AccommodationIntelPage /></ProtectedShellRoute>} />

            {/* Analytics */}
            <Route path="/analytics" element={<ProtectedShellRoute><ThreatAnalyticsPage /></ProtectedShellRoute>} />
            <Route path="/patterns" element={<ProtectedShellRoute><RiskClustersPage /></ProtectedShellRoute>} />
            <Route path="/geography" element={<ProtectedShellRoute><GeographyIntelPage /></ProtectedShellRoute>} />
            <Route path="/network" element={<ProtectedShellRoute><EntityIntelligencePage /></ProtectedShellRoute>} />

            {/* Workspace */}
            <Route path="/saved" element={<ProtectedShellRoute><SavedRecordsPage title="Saved Records" /></ProtectedShellRoute>} />
            <Route path="/my-investigations" element={<ProtectedShellRoute><InvestigationsPage mineOnly /></ProtectedShellRoute>} />
            <Route path="/collections" element={<ProtectedShellRoute><SavedRecordsPage title="Case Collections" /></ProtectedShellRoute>} />
            <Route path="/reports" element={<ProtectedShellRoute><ReportsPage /></ProtectedShellRoute>} />

            {/* System */}
            <Route path="/notifications" element={<ProtectedShellRoute><NotificationsPage /></ProtectedShellRoute>} />
            <Route path="/history" element={<ProtectedShellRoute><ActivityHistoryPage /></ProtectedShellRoute>} />
            <Route path="/settings" element={<ProtectedShellRoute><SettingsSecurityPage section="settings" /></ProtectedShellRoute>} />
            <Route path="/security" element={<ProtectedShellRoute><SettingsSecurityPage section="security" /></ProtectedShellRoute>} />
            <Route path="/help" element={<ProtectedShellRoute><HelpDocsPage /></ProtectedShellRoute>} />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
        </JobStoreProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
