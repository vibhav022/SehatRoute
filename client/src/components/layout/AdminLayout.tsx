import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { AdminHeader } from '../admin/AdminHeader';
import { AdminMobileNavigation } from '../admin/AdminMobileNavigation';
import { AdminSidebar } from '../admin/AdminSidebar';
import { EmergencyBanner } from '../shared/EmergencyBanner';

export function AdminLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="sr-admin-theme min-h-screen flex bg-admin-bg text-admin-textPrimary">
      <AdminSidebar />

      <div className="flex-1 flex flex-col min-w-0">
        <EmergencyBanner variant="dark" />
        <AdminHeader onOpenMobileMenu={() => setMobileOpen(true)} />

        <main className="flex-1 p-4 sm:p-6 lg:p-7 max-w-[1320px] w-full mx-auto min-w-0">
          <Outlet />
        </main>
      </div>

      <AdminMobileNavigation open={mobileOpen} onClose={() => setMobileOpen(false)} />
    </div>
  );
}
