import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './contexts/ThemeContext';
import { AuthProvider } from './contexts/AuthContext';
import { AppShell } from './components/layout/AppShell';
import { OverviewPage } from './pages/OverviewPage';
import { PreCheckPage } from './pages/PreCheckPage';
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
import { AuthFlowStepPage, LoginPage, RegisterPage } from './pages/auth/AuthPages';
import { AegisExperiencePage } from './pages/experience/AegisExperiencePage';

function ShellRoute({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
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

            {/* Main Intelligence Workspace */}
            <Route path="/" element={<ShellRoute><OverviewPage /></ShellRoute>} />
            <Route path="/intelligence" element={<ShellRoute><IntelligenceCenterPage /></ShellRoute>} />
            <Route path="/precheck" element={<ShellRoute><PreCheckPage /></ShellRoute>} />
            <Route path="/investigations" element={<ShellRoute><InvestigationsPage /></ShellRoute>} />
            <Route path="/entities" element={<ShellRoute><EntityIntelligencePage /></ShellRoute>} />
            <Route path="/clusters" element={<ShellRoute><RiskClustersPage /></ShellRoute>} />
            <Route path="/accommodation" element={<ShellRoute><AccommodationIntelPage /></ShellRoute>} />

            {/* Analytics */}
            <Route path="/analytics" element={<ShellRoute><ThreatAnalyticsPage /></ShellRoute>} />
            <Route path="/patterns" element={<ShellRoute><RiskClustersPage /></ShellRoute>} />
            <Route path="/geography" element={<ShellRoute><GeographyIntelPage /></ShellRoute>} />
            <Route path="/network" element={<ShellRoute><EntityIntelligencePage /></ShellRoute>} />

            {/* Workspace */}
            <Route path="/saved" element={<ShellRoute><SavedRecordsPage title="Saved Records" /></ShellRoute>} />
            <Route path="/my-investigations" element={<ShellRoute><InvestigationsPage mineOnly /></ShellRoute>} />
            <Route path="/collections" element={<ShellRoute><SavedRecordsPage title="Case Collections" /></ShellRoute>} />
            <Route path="/reports" element={<ShellRoute><ReportsPage /></ShellRoute>} />

            {/* System */}
            <Route path="/notifications" element={<ShellRoute><NotificationsPage /></ShellRoute>} />
            <Route path="/history" element={<ShellRoute><ActivityHistoryPage /></ShellRoute>} />
            <Route path="/settings" element={<ShellRoute><SettingsSecurityPage section="settings" /></ShellRoute>} />
            <Route path="/security" element={<ShellRoute><SettingsSecurityPage section="security" /></ShellRoute>} />
            <Route path="/help" element={<ShellRoute><HelpDocsPage /></ShellRoute>} />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
