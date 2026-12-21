import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { PatientHeader } from '../patient/PatientHeader';
import { PatientMobileNavigation } from '../patient/PatientMobileNavigation';
import { PatientSidebar } from '../patient/PatientSidebar';

export function PatientLayout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="sr-portal-theme min-h-screen flex bg-[#021917] text-[#e9fbf6]">
      <PatientSidebar />

      <div
        className="flex-1 flex flex-col min-w-0 bg-[#031d1b]"
        style={{
          backgroundImage:
            'radial-gradient(circle at 82% 8%, rgba(18, 140, 122, 0.22), transparent 48%)',
        }}
      >
        <PatientHeader onOpenMobileMenu={() => setMobileMenuOpen(true)} />

        <main className="flex-1 p-4 sm:p-6 lg:p-7 pb-24 md:pb-10 max-w-[1360px] w-full mx-auto min-w-0">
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
