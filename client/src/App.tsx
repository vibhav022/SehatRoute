import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AdminLayout } from './components/layout/AdminLayout';
import { PatientLayout } from './components/layout/PatientLayout';
import { ProviderLayout } from './components/layout/ProviderLayout';
import { PublicLayout } from './components/layout/PublicLayout';
import { ProtectedRoute } from './components/shared/ProtectedRoute';
import { AuthProvider } from './contexts/AuthContext';
import { LocationProvider } from './contexts/LocationContext';
import { NotificationProvider } from './contexts/NotificationContext';
import { I18nProvider } from './i18n/I18nContext';
import { AdminAssistancePage } from './modules/admin/AdminAssistancePage';
import { AdminAuditPage } from './modules/admin/AdminAuditPage';
import { AdminBloodReviewsPage } from './modules/admin/AdminBloodReviewsPage';
import { AdminFacilitiesPage } from './modules/admin/AdminFacilitiesPage';
import { AdminOverviewPage } from './modules/admin/AdminOverviewPage';
import { AdminPricesPage } from './modules/admin/AdminPricesPage';
import { AdminSettingsPage } from './modules/admin/AdminSettingsPage';
import { AssistancePage } from './modules/assistance/AssistancePage';
import { ReportAnalyzerPage } from './modules/analyzer/ReportAnalyzerPage';
import { BloodConnectPage } from './modules/blood/BloodConnectPage';
import { DoctorConnectPage } from './modules/consults/DoctorConnectPage';
import { CopilotPage } from './modules/copilot/CopilotPage';
import { CostsPage } from './modules/costs/CostsPage';
import { DiscoverPage } from './modules/discovery/DiscoverPage';
import { ProviderProfilePage as PatientProviderDetailPage } from './modules/discovery/ProviderProfilePage';
import { DocumentsPage } from './modules/documents/DocumentsPage';
import { FamilyCarePage } from './modules/family/FamilyCarePage';
import { GlobalAdminPage } from './modules/global/GlobalAdminPage';
import { GlobalPatientPage } from './modules/global/GlobalPatientPage';
import { GlobalProviderPage } from './modules/global/GlobalProviderPage';
import { GlobalPublicPage } from './modules/global/GlobalPublicPage';
import { PrivacyConsentPage } from './modules/privacy/PrivacyConsentPage';
import { ProviderCatalogPage } from './modules/provider/ProviderCatalogPage';
import { ProviderConsultsPage } from './modules/provider/ProviderConsultsPage';
import { ProviderOverviewPage } from './modules/provider/ProviderOverviewPage';
import { ProviderProfilePage } from './modules/provider/ProviderProfilePage';
import { ProviderQuotesPage } from './modules/provider/ProviderQuotesPage';
import { ProviderSettingsPage } from './modules/provider/ProviderSettingsPage';
import { MedicalVaultPage } from './modules/vault/MedicalVaultPage';
import { AuthLayout } from './layouts/AuthLayout';
import { DashboardPage } from './pages/app/DashboardPage';
import { SettingsPage } from './pages/app/SettingsPage';
import { LoginPage } from './pages/public/LoginPage';
import { RegisterPage } from './pages/public/RegisterPage';
import { LandingPage } from './pages/public/LandingPage';

export function App() {
  return (
    <I18nProvider>
      <AuthProvider>
        <LocationProvider>
          <NotificationProvider>
            <BrowserRouter>
              <Routes>
                {/* Public Routes */}
                <Route element={<PublicLayout />}>
                  <Route path="/" element={<LandingPage />} />
                  <Route path="/global" element={<GlobalPublicPage />} />
                  <Route path="/privacy-consent" element={<PrivacyConsentPage />} />
                </Route>

                {/* Isolated Cinematic Authentication Routes */}
                <Route element={<AuthLayout />}>
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/register" element={<RegisterPage />} />
                </Route>

                {/* Patient Portal Routes (Protected: requires sign in) */}
                <Route
                  path="/app"
                  element={
                    <ProtectedRoute allowedRoles={['patient', 'provider', 'admin']}>
                      <PatientLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<DashboardPage />} />
                  <Route path="copilot" element={<CopilotPage />} />
                  <Route path="discover" element={<DiscoverPage />} />
                  <Route path="providers/:id" element={<PatientProviderDetailPage />} />
                  <Route path="costs" element={<CostsPage />} />
                  <Route path="documents" element={<DocumentsPage />} />
                  <Route path="assistance" element={<AssistancePage />} />
                  <Route path="report-analyzer" element={<ReportAnalyzerPage />} />
                  <Route path="global" element={<GlobalPatientPage />} />
                  <Route path="consults" element={<DoctorConnectPage />} />
                  <Route path="vault" element={<MedicalVaultPage />} />
                  <Route path="family" element={<FamilyCarePage />} />
                  <Route path="blood" element={<BloodConnectPage />} />
                  <Route path="settings" element={<SettingsPage />} />
                </Route>

                {/* Provider Portal Routes (Protected: provider role) */}
                <Route
                  path="/provider"
                  element={
                    <ProtectedRoute allowedRoles={['provider']}>
                      <ProviderLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<ProviderOverviewPage />} />
                  <Route path="profile" element={<ProviderProfilePage />} />
                  <Route path="catalog" element={<ProviderCatalogPage />} />
                  <Route path="consults" element={<ProviderConsultsPage />} />
                  <Route path="quotes" element={<ProviderQuotesPage />} />
                  <Route path="global" element={<GlobalProviderPage />} />
                  <Route path="settings" element={<ProviderSettingsPage />} />
                </Route>

                {/* Admin Portal Routes (Protected: admin role) */}
                <Route
                  path="/admin"
                  element={
                    <ProtectedRoute allowedRoles={['admin']}>
                      <AdminLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<AdminOverviewPage />} />
                  <Route path="facilities" element={<AdminFacilitiesPage />} />
                  <Route path="prices" element={<AdminPricesPage />} />
                  <Route path="assistance" element={<AdminAssistancePage />} />
                  <Route path="blood-reviews" element={<AdminBloodReviewsPage />} />
                  <Route path="global" element={<GlobalAdminPage />} />
                  <Route path="audit" element={<AdminAuditPage />} />
                  <Route path="settings" element={<AdminSettingsPage />} />
                </Route>

                {/* Fallback */}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </BrowserRouter>
          </NotificationProvider>
        </LocationProvider>
      </AuthProvider>
    </I18nProvider>
  );
}

export default App;
