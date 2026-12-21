import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { ProviderHeader } from '../provider/ProviderHeader';
import { ProviderMobileNavigation } from '../provider/ProviderMobileNavigation';
import { ProviderSidebar } from '../provider/ProviderSidebar';
import { EmergencyBanner } from '../shared/EmergencyBanner';

export function ProviderLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="sr-provider-theme min-h-screen flex bg-portal-bg text-portal-textPrimary">
      <ProviderSidebar />

      <div className="flex-1 flex flex-col min-w-0 bg-portal-content">
        <EmergencyBanner variant="dark" />
        <ProviderHeader onOpenMobileMenu={() => setMobileOpen(true)} />

        <main className="flex-1 p-4 sm:p-6 lg:p-7 max-w-[1320px] w-full mx-auto min-w-0">
          <Outlet />
        </main>
      </div>

      <ProviderMobileNavigation open={mobileOpen} onClose={() => setMobileOpen(false)} />
    </div>
  );
}
