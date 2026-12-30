import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { AppProvider, useApp } from './context/AppContext';
import { BrandIntro } from './components/ui/BrandIntro';
import { HomePage } from './pages/HomePage';
import { CustomerAuthPage } from './pages/CustomerAuthPage';
import { FuelAssistPage, ProfilePage, RoadsidePage, TrackPage } from './pages/CustomerPages';
import {
  PublicSharePage,
  SafeContactsPage,
  SafeIncidentsPage,
  SafeLayout,
  SafeSharingPage,
  SafeSosPage,
} from './pages/SafePages';
import { PortalLoginPage } from './pages/PortalLoginPage';
import {
  SupplierHistoryPage,
  SupplierLayout,
  SupplierMetricsPage,
  SupplierProfilePage,
  SupplierQueuePage,
} from './pages/SupplierPages';
import {
  PartnerHistoryPage,
  PartnerJobsPage,
  PartnerLayout,
  PartnerMetricsPage,
  PartnerProfilePage,
} from './pages/PartnerPages';
import {
  AdminAuditPage,
  AdminComplaintsPage,
  AdminCustomersPage,
  AdminLayout,
  AdminOverviewPage,
  AdminPartnersPage,
  AdminRequestsPage,
  AdminSuppliersPage,
} from './pages/AdminPages';
import { NotFoundPage } from './pages/NotFoundPage';

export function AppRoutes() {
  const { showIntro, setShowIntro } = useApp();

  return (
    <>
      <BrandIntro visible={showIntro} onComplete={() => setShowIntro(false)} />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<CustomerAuthPage />} />
        <Route path="/fuel" element={<FuelAssistPage />} />
        <Route path="/roadside" element={<RoadsidePage />} />
        <Route path="/track" element={<TrackPage />} />
        <Route path="/profile" element={<ProfilePage />} />

        <Route path="/safe/share/:token" element={<PublicSharePage />} />
        <Route path="/safe" element={<SafeLayout />}>
          <Route index element={<SafeSosPage />} />
          <Route path="contacts" element={<SafeContactsPage />} />
          <Route path="sharing" element={<SafeSharingPage />} />
          <Route path="incidents" element={<SafeIncidentsPage />} />
        </Route>

        <Route path="/supplier/login" element={<PortalLoginPage role="supplier" />} />
        <Route path="/supplier" element={<SupplierLayout />}>
          <Route index element={<SupplierQueuePage />} />
          <Route path="profile" element={<SupplierProfilePage />} />
          <Route path="history" element={<SupplierHistoryPage />} />
          <Route path="metrics" element={<SupplierMetricsPage />} />
        </Route>

        <Route path="/partner/login" element={<PortalLoginPage role="partner" />} />
        <Route path="/partner" element={<PartnerLayout />}>
          <Route index element={<PartnerJobsPage />} />
          <Route path="profile" element={<PartnerProfilePage />} />
          <Route path="history" element={<PartnerHistoryPage />} />
          <Route path="metrics" element={<PartnerMetricsPage />} />
        </Route>

        <Route path="/admin/login" element={<PortalLoginPage role="admin" />} />
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<AdminOverviewPage />} />
          <Route path="customers" element={<AdminCustomersPage />} />
          <Route path="suppliers" element={<AdminSuppliersPage />} />
          <Route path="partners" element={<AdminPartnersPage />} />
          <Route path="requests" element={<AdminRequestsPage />} />
          <Route path="complaints" element={<AdminComplaintsPage />} />
          <Route path="audit" element={<AdminAuditPage />} />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AppProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AppProvider>
    </MotionConfig>
  );
}
