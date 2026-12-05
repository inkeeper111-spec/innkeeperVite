import React, { useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { AppFooter } from './AppFooter';

const SIDEBAR_LOCK_KEY = 'nestnn.sidebar.locked';

export const DashboardLayout = () => {
  const [isCollapsed, setIsCollapsed] = useState(true);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isSidebarLocked, setIsSidebarLocked] = useState(() => {
    try {
      return localStorage.getItem(SIDEBAR_LOCK_KEY) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (isSidebarLocked) setIsCollapsed(false);
  }, [isSidebarLocked]);

  return (
    <div className="min-h-[100dvh] bg-orvelle-ivory flex">
      {/* Sidebar */}
      <Sidebar
        isCollapsed={isCollapsed}
        setIsCollapsed={setIsCollapsed}
        isMobileOpen={isMobileOpen}
        setIsMobileOpen={setIsMobileOpen}
        isLocked={isSidebarLocked}
        setIsLocked={setIsSidebarLocked}
      />
      <button
        type="button"
        aria-label="Close navigation"
        aria-hidden={!isMobileOpen}
        tabIndex={isMobileOpen ? 0 : -1}
        onClick={() => setIsMobileOpen(false)}
        className={`fixed inset-0 z-30 bg-orvelle-dark/50 backdrop-blur-[2px] min-[1100px]:hidden ${isMobileOpen ? 'block' : 'hidden'}`}
      />

      {/* Main Container — widen left offset when sidebar is pinned open */}
      <div
        className={`flex min-w-0 flex-1 flex-col transition-[margin] duration-300 ${
          isSidebarLocked ? 'min-[1100px]:ml-[17.5rem]' : 'min-[1100px]:ml-[5.75rem]'
        }`}
      >
        <Header
          isCollapsed={isCollapsed}
          setIsCollapsed={setIsCollapsed}
          setIsMobileOpen={setIsMobileOpen}
        />

        <main className="app-shell-main rs-page mx-auto w-full max-w-[1600px] min-w-0 flex-1">
          <Outlet />
        </main>
        <AppFooter />
      </div>
    </div>
  );
};
