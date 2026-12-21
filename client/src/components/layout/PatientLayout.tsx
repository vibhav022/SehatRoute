import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { PatientHeader } from '../patient/PatientHeader';
import { PatientMobileNavigation } from '../patient/PatientMobileNavigation';
import { PatientSidebar } from '../patient/PatientSidebar';
import { EmergencyBanner } from '../shared/EmergencyBanner';

export function PatientLayout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="sr-portal-theme min-h-screen flex bg-portal-bg text-portal-textPrimary">
      <PatientSidebar />

      <div className="flex-1 flex flex-col min-w-0 bg-portal-content">
        <EmergencyBanner variant="dark" />
        <PatientHeader onOpenMobileMenu={() => setMobileMenuOpen(true)} />

        <main className="flex-1 p-4 sm:p-6 lg:p-7 pb-24 md:pb-10 max-w-[1320px] w-full mx-auto min-w-0">
          <Outlet />
        </main>
      </div>

      <PatientMobileNavigation
        drawerOpen={mobileMenuOpen}
        onOpenDrawer={() => setMobileMenuOpen(true)}
        onCloseDrawer={() => setMobileMenuOpen(false)}
      />
    </div>
  );
}
