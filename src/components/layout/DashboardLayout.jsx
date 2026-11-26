import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { AppFooter } from './AppFooter';

export const DashboardLayout = () => {
  const [isCollapsed, setIsCollapsed] = useState(true);
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  return (
    <div className="min-h-[100dvh] bg-orvelle-ivory flex">
      {/* Sidebar */}
      <Sidebar
        isCollapsed={isCollapsed}
        setIsCollapsed={setIsCollapsed}
        isMobileOpen={isMobileOpen}
        setIsMobileOpen={setIsMobileOpen}
      />
      <button
        type="button"
        aria-label="Close navigation"
        aria-hidden={!isMobileOpen}
        tabIndex={isMobileOpen ? 0 : -1}
        onClick={() => setIsMobileOpen(false)}
        className={`fixed inset-0 z-30 bg-orvelle-dark/50 backdrop-blur-[2px] min-[1100px]:hidden ${isMobileOpen ? 'block' : 'hidden'}`}
      />

      {/* Main Container */}
      <div className="flex min-w-0 flex-1 flex-col min-[1100px]:ml-[5.75rem]">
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
