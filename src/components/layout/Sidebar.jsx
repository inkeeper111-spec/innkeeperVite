import React, { useState, useEffect, useCallback } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  CalendarDays,
  DoorClosed,
  Users,
  Receipt,
  Sparkles,
  UtensilsCrossed,
  Tag,
  Boxes,
  PackageCheck,
  ArrowLeftRight,
  Wrench,
  DollarSign,
  UserCheck,
  Clock,
  BarChart3,
  Bot,
  Settings,
  ShieldCheck,
  ChevronLeft,
  ChevronDown,
  Building2,
  Bell,
  KeyRound,
  ConciergeBell,
  CookingPot,
  HardHat,
  UsersRound,
  SlidersHorizontal,
  MapPin,
  BedDouble,
  Laptop,
  Lock,
  Unlock
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { NestnnLogo } from '../ui/NestnnLogo';
import { useNotifications } from '../../contexts/NotificationContext';

/* ───────────────────── nav structure ───────────────────── */

const navGroups = [
  {
    key: 'overview',
    label: 'Overview',
    icon: LayoutDashboard,
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['hotel_admin', 'super_admin'] },
      { to: '/reports', label: 'Reports & Analytics', icon: BarChart3, roles: ['hotel_admin', 'super_admin'] },
      { to: '/ai-assistant', label: 'AI Revenue Intel', icon: Bot, roles: ['hotel_admin', 'super_admin'] },
    ],
  },
  {
    key: 'front-office',
    label: 'Front Office',
    icon: ConciergeBell,
    items: [
      { to: '/frontdesk', label: 'Front Desk', icon: Building2, roles: ['hotel_admin', 'receptionist', 'super_admin'] },
      { to: '/reservations', label: 'Reservations', icon: CalendarDays, roles: ['hotel_admin', 'receptionist', 'super_admin'] },
      { to: '/rooms', label: 'Rooms & Rates', icon: DoorClosed, roles: ['hotel_admin', 'receptionist', 'housekeeping_staff', 'super_admin'] },
      { to: '/guests', label: 'Guest Directory', icon: Users, roles: ['hotel_admin', 'receptionist', 'super_admin'] },
      { to: '/billing', label: 'Billing & Invoices', icon: Receipt, roles: ['hotel_admin', 'receptionist', 'super_admin'] },
    ],
  },
  {
    key: 'food-inventory',
    label: 'Food & Inventory',
    icon: CookingPot,
    items: [
      { to: '/restaurant', label: 'Restaurant POS', icon: UtensilsCrossed, roles: ['hotel_admin', 'restaurant_staff', 'super_admin'] },
      { to: '/restaurant-billing', label: 'Restaurant Billing', icon: Receipt, roles: ['hotel_admin', 'super_admin'] },
      { to: '/menu-management', label: 'Menu Management', icon: Tag, roles: ['hotel_admin', 'restaurant_staff', 'super_admin'] },
      { to: '/inventory/dashboard', label: 'Inventory Dashboard', icon: LayoutDashboard, roles: ['hotel_admin', 'restaurant_staff', 'housekeeping_staff', 'maintenance_staff', 'super_admin'] },
      { to: '/inventory/raw-materials', label: 'Raw Materials', icon: Boxes, roles: ['hotel_admin', 'restaurant_staff', 'housekeeping_staff', 'maintenance_staff', 'super_admin'] },
      { to: '/inventory/stock', label: 'Stock & Verification', icon: ArrowLeftRight, roles: ['hotel_admin', 'restaurant_staff', 'housekeeping_staff', 'maintenance_staff', 'super_admin'] },
      { to: '/inventory/recipes', label: 'Recipe Management', icon: UtensilsCrossed, roles: ['hotel_admin', 'restaurant_staff', 'super_admin'] },
      { to: '/inventory/production', label: 'Food Production & Closing', icon: CookingPot, roles: ['hotel_admin', 'restaurant_staff', 'super_admin'] },
      { to: '/inventory/storage-locations', label: 'Storage Locations', icon: MapPin, roles: ['hotel_admin', 'super_admin'] },
      { to: '/procurement', label: 'Procurement', icon: PackageCheck, roles: ['hotel_admin', 'restaurant_manager', 'storekeeper', 'purchase_manager', 'accountant', 'super_admin'] },
    ],
  },
  {
    key: 'operations',
    label: 'Operations',
    icon: HardHat,
    items: [
      { to: '/housekeeping', label: 'Housekeeping', icon: Sparkles, roles: ['hotel_admin', 'housekeeping_staff', 'receptionist', 'super_admin'] },
      { to: '/room-inventory', label: 'Room Inventory', icon: BedDouble, roles: ['hotel_admin', 'housekeeping_staff', 'receptionist', 'maintenance_staff', 'super_admin'] },
      { to: '/assets', label: 'Asset Management', icon: Laptop, roles: ['hotel_admin', 'housekeeping_staff', 'receptionist', 'maintenance_staff', 'super_admin'] },
      { to: '/maintenance', label: 'Maintenance', icon: Wrench, roles: ['hotel_admin', 'maintenance_staff', 'housekeeping_staff', 'receptionist', 'super_admin'] },
      { to: '/expenses', label: 'Expenses', icon: DollarSign, roles: ['hotel_admin', 'super_admin'] },
    ],
  },
  {
    key: 'staff',
    label: 'Staff',
    icon: UsersRound,
    items: [
      { to: '/staff', label: 'Staff Directory', icon: UserCheck, roles: ['hotel_admin', 'super_admin'] },
      { to: '/payroll/dashboard', label: 'Payroll Dashboard', icon: BarChart3, roles: ['hotel_admin', 'super_admin'] },
      { to: '/payroll/global-configuration', label: 'Global Configuration', icon: SlidersHorizontal, roles: ['hotel_admin', 'super_admin'] },
      { to: '/payroll/statutory-deductions', label: 'Statutory Deductions', icon: Receipt, roles: ['hotel_admin', 'super_admin'] },
      { to: '/payroll/weekoff', label: 'Week-off', icon: CalendarDays, roles: ['hotel_admin', 'super_admin'] },
      { to: '/payroll/employees', label: 'Employees Salary', icon: Users, roles: ['hotel_admin', 'super_admin'] },
      { to: '/payroll/holidays', label: 'Holidays', icon: CalendarDays, roles: ['hotel_admin', 'super_admin'] },
      { to: '/payroll/leave-configuration', label: 'Leave Configuration', icon: CalendarDays, roles: ['hotel_admin', 'super_admin'] },
      { to: '/payroll/advance-payments', label: 'Advance Payments', icon: DollarSign, roles: ['hotel_admin', 'super_admin'] },
      { to: '/payroll/attendance', label: 'Payroll Attendance', icon: Clock, roles: ['hotel_admin', 'super_admin'] },
      { to: '/payroll/run', label: 'Payroll Run', icon: Receipt, roles: ['hotel_admin', 'super_admin'] },
      { to: '/payroll/payslips', label: 'Payslips', icon: Receipt, roles: ['hotel_admin', 'super_admin'] },
      { to: '/payroll/file-configuration', label: 'File Configuration', icon: Settings, roles: ['hotel_admin', 'super_admin'] },
      { to: '/payroll/reports', label: 'Payroll Reports', icon: BarChart3, roles: ['hotel_admin', 'super_admin'] },
      { to: '/leave-management', label: 'Leave Management', icon: CalendarDays, roles: ['hotel_admin', 'super_admin'] },
      { to: '/my-leave', label: 'My Leave Requests', icon: CalendarDays, roles: ['hotel_admin', 'receptionist', 'housekeeping_staff', 'restaurant_staff', 'maintenance_staff'] },
      { to: '/attendance', label: 'My Attendance', icon: Clock, roles: ['hotel_admin', 'receptionist', 'housekeeping_staff', 'restaurant_staff', 'maintenance_staff'] },
    ],
  },
  {
    key: 'settings',
    label: 'Settings',
    icon: SlidersHorizontal,
    items: [
      { to: '/notifications', label: 'Notifications', icon: Bell, roles: ['hotel_admin', 'receptionist', 'housekeeping_staff', 'restaurant_staff', 'maintenance_staff', 'super_admin'] },
      { to: '/settings', label: 'Hotel Settings', icon: Settings, roles: ['hotel_admin'] },
      { to: '/roles-responsibilities', label: 'Roles & Access', icon: KeyRound, roles: ['hotel_admin'] },
    ],
  },
];

/* standalone items shown above the groups */
const standaloneItems = [
  { to: '/superadmin', label: 'Super Admin', icon: ShieldCheck, roles: ['super_admin'] },
];

/* subscription item (rendered inside Settings group or standalone depending on role) */
const subscriptionItem = (user) => ({
  to: user?.role === 'super_admin' ? '/superadmin/modules' : '/subscription',
  label: user?.role === 'super_admin' ? 'Module Pricing' : 'Subscription',
  icon: Receipt,
  roles: ['hotel_admin', 'super_admin'],
});

/* ───────────────────── helpers ───────────────────── */

const moduleByPath = {
  '/frontdesk': 'frontdesk',
  '/reservations': 'reservations',
  '/rooms': 'rooms',
  '/guests': 'guests',
  '/housekeeping': 'housekeeping',
  '/restaurant': 'restaurant',
  '/restaurant-billing': 'restaurant',
  '/menu-management': 'restaurant',
  '/inventory': 'inventory',
  '/inventory/dashboard': 'inventory',
  '/inventory/categories': 'inventory',
  '/inventory/items': 'inventory',
  '/inventory/stock': 'inventory',
  '/inventory/raw-materials': 'inventory',
  '/inventory/raw-materials/bulk-upload': 'inventory',
  '/inventory/raw-materials/bulk-upload/logs': 'inventory',
  '/inventory/raw-material-categories': 'inventory',
  '/inventory/recipes': 'inventory',
  '/inventory/production': 'inventory',
  '/inventory/storage-locations': 'inventory',
  '/room-inventory': 'inventory',
  '/assets': 'maintenance',
  '/procurement': 'inventory',
  '/maintenance': 'maintenance',
  '/expenses': 'expenses',
  '/staff': 'staff',
  '/payroll': 'staff',
  '/payroll/dashboard': 'staff',
  '/payroll/global-configuration': 'staff',
  '/payroll/statutory-deductions': 'staff',
  '/payroll/weekoff': 'staff',
  '/payroll/employees': 'staff',
  '/payroll/holidays': 'staff',
  '/payroll/leave-configuration': 'staff',
  '/payroll/advance-payments': 'staff',
  '/payroll/attendance': 'staff',
  '/payroll/run': 'staff',
  '/payroll/payslips': 'staff',
  '/payroll/file-configuration': 'staff',
  '/payroll/reports': 'staff',
  '/leave-management': 'staff',
  '/my-leave': 'staff',
  '/attendance': 'staff',
  '/reports': 'reports',
  '/ai-assistant': 'ai_assistant',
};

const permissionByPath = {
  '/dashboard': 'dashboard.view',
  '/frontdesk': 'frontdesk.view',
  '/reservations': 'reservations.view',
  '/rooms': 'rooms.view',
  '/guests': 'guests.view',
  '/billing': 'billing.view',
  '/housekeeping': 'housekeeping.view',
  '/restaurant': 'restaurant_pos.view',
  '/restaurant-billing': 'restaurant_billing.view',
  '/menu-management': 'menu_management.view',
  '/inventory': 'inventory_dashboard.view',
  '/inventory/dashboard': 'inventory_dashboard.view',
  '/inventory/categories': 'raw_materials.view',
  '/inventory/items': 'raw_materials.view',
  '/inventory/stock': 'stock_verification.view',
  '/inventory/raw-materials': 'raw_materials.view',
  '/inventory/raw-material-categories': 'raw_materials.view',
  '/inventory/recipes': 'restaurant_recipes.view',
  '/inventory/production': 'food_production.view',
  '/inventory/storage-locations': 'storage_locations.view',
  '/room-inventory': 'room_inventory.view',
  '/assets': 'assets.view',
  '/procurement': 'procurement.view',
  '/maintenance': 'maintenance.view',
  '/expenses': 'expenses.view',
  '/staff': 'staff_directory.view',
  '/payroll': 'staff_directory.view',
  '/payroll/dashboard': 'staff_directory.view',
  '/payroll/global-configuration': 'staff_directory.view',
  '/payroll/statutory-deductions': 'staff_directory.view',
  '/payroll/weekoff': 'staff_directory.view',
  '/payroll/employees': 'staff_directory.view',
  '/payroll/holidays': 'staff_directory.view',
  '/payroll/leave-configuration': 'staff_directory.view',
  '/payroll/advance-payments': 'staff_directory.view',
  '/payroll/attendance': 'staff_directory.view',
  '/payroll/run': 'staff_directory.view',
  '/payroll/payslips': 'staff_directory.view',
  '/payroll/file-configuration': 'staff_directory.view',
  '/payroll/reports': 'staff_directory.view',
  '/leave-management': 'leave.view',
  '/my-leave': 'leave.view',
  '/attendance': 'staff_self.view',
  '/reports': 'reports.view',
  '/ai-assistant': 'ai_assistant.view',
  '/notifications': 'notifications.view',
  '/settings': 'settings.view',
  '/roles-responsibilities': 'roles_responsibilities.view',
};

function canSeeItem(item, user, hotel) {
  if (!user) return false;
  if (user.role === 'super_admin') return true;

  const overrides = user.permissionOverrides || {};
  const permKey = permissionByPath[item.to];
  const hasOverride = permKey && Object.hasOwn(overrides, permKey);
  const hasPermission = permKey && user.permissions
    ? user.permissions[permKey] === true
    : hasOverride
      ? overrides[permKey]
      : item.roles.includes(user.role);
  if (!hasPermission) return false;

  const modKey = moduleByPath[item.to];
  const selectedModules = hotel?.currentSubscription?.selectedModules || [];
  return !modKey || !selectedModules.length || selectedModules.includes(modKey);
}

function isNavItemActive(pathname, item) {
  return pathname.startsWith(item.to)
    || (item.to === '/inventory/raw-materials' && pathname === '/inventory/raw-material-categories');
}

function findGroupForPath(pathname) {
  for (const group of navGroups) {
    if (group.items.some((item) => isNavItemActive(pathname, item))) {
      return group.key;
    }
  }
  return null;
}

const SIDEBAR_LOCK_KEY = 'nestnn.sidebar.locked';

/* Desktop: show when hovered OR pinned open */
const deskShow = 'min-[1100px]:hidden min-[1100px]:group-hover/sidebar:block min-[1100px]:group-data-[expanded=true]/sidebar:block';
const deskInline = 'min-[1100px]:hidden min-[1100px]:group-hover/sidebar:inline min-[1100px]:group-data-[expanded=true]/sidebar:inline';
const deskRow = 'min-[1100px]:justify-center min-[1100px]:px-0 min-[1100px]:group-hover/sidebar:justify-start min-[1100px]:group-hover/sidebar:px-3 min-[1100px]:group-data-[expanded=true]/sidebar:justify-start min-[1100px]:group-data-[expanded=true]/sidebar:px-3';

/* ───────────────────── component ───────────────────── */

export const Sidebar = ({
  isCollapsed,
  setIsCollapsed,
  isMobileOpen,
  setIsMobileOpen,
  isLocked = false,
  setIsLocked
}) => {
  const { user, hotel } = useAuth();
  const location = useLocation();
  const { unreadCount } = useNotifications();

  /* which group is open */
  const [expandedGroup, setExpandedGroup] = useState(() => findGroupForPath(location.pathname));

  /* auto-expand the group that contains the active route */
  useEffect(() => {
    const group = findGroupForPath(location.pathname);
    if (group) setExpandedGroup(group);
  }, [location.pathname]);

  const toggleGroup = useCallback((key) => {
    setExpandedGroup((prev) => (prev === key ? null : key));
  }, []);

  const toggleLock = useCallback(() => {
    if (!setIsLocked) return;
    setIsLocked((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_LOCK_KEY, next ? '1' : '0');
      } catch {
        /* ignore storage failures */
      }
      setIsCollapsed(!next);
      return next;
    });
  }, [setIsCollapsed, setIsLocked]);

  /* build the subscription item with the correct path based on role */
  const subItem = subscriptionItem(user);

  /* add subscription to the settings group's items for rendering */
  const resolvedGroups = navGroups.map((group) => {
    if (group.key === 'settings') {
      return { ...group, items: [subItem, ...group.items] };
    }
    return group;
  });

  /* Hover expands when unlocked; locked stays open. */
  const syncExpanded = () => {
    if (window.matchMedia('(min-width: 1100px)').matches) setIsCollapsed(false);
  };
  const syncCollapsed = () => {
    if (isLocked) return;
    if (window.matchMedia('(min-width: 1100px)').matches) setIsCollapsed(true);
  };

  return (
    <div
      data-expanded={isLocked ? 'true' : undefined}
      className={`group/sidebar fixed inset-y-0 left-0 z-40 w-72 transform transition-[width,transform] duration-300 min-[1100px]:inset-y-3 min-[1100px]:left-3 ${
        isLocked
          ? 'min-[1100px]:w-64'
          : 'min-[1100px]:w-20 min-[1100px]:hover:w-64'
      } ${
        isMobileOpen ? 'translate-x-0' : '-translate-x-full min-[1100px]:translate-x-0'
      }`}
      onMouseEnter={syncExpanded}
      onMouseLeave={syncCollapsed}
    >
      <aside
        role="navigation"
        aria-label="Application navigation"
        className="flex h-[100dvh] w-full flex-col overflow-hidden border border-white/[0.08] bg-gradient-to-b from-[#352219] via-orvelle-sidebar to-[#291810] text-slate-300 shadow-[8px_0_24px_rgba(29,16,11,0.12)] min-[1100px]:h-full min-[1100px]:rounded-2xl"
      >
        {/* Brand Header */}
        <div className="flex h-[4.5rem] flex-shrink-0 items-center justify-between gap-2 border-b border-white/[0.08] bg-black/20 px-3">
          <NestnnLogo size="md" dark className="overflow-hidden min-[1100px]:hidden" />
          <NestnnLogo
            size="md"
            dark
            className={`hidden overflow-hidden ${deskShow}`}
          />
          <NestnnLogo
            size="md"
            variant="icon"
            dark
            className={`hidden min-[1100px]:block ${isLocked ? 'min-[1100px]:hidden' : 'min-[1100px]:group-hover/sidebar:hidden'}`}
          />

          <div className="ml-auto flex items-center gap-1">
            <button
              type="button"
              onClick={toggleLock}
              className={`hidden rounded-lg p-1.5 transition-colors hover:bg-white/10 hover:text-white min-[1100px]:inline-flex ${
                isLocked ? 'bg-amber-400/15 text-amber-200' : 'text-slate-400'
              }`}
              title={isLocked ? 'Unlock sidebar' : 'Lock sidebar open'}
              aria-pressed={isLocked}
              aria-label={isLocked ? 'Unlock sidebar' : 'Lock sidebar open'}
            >
              {isLocked ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => setIsMobileOpen(false)}
              className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white min-[1100px]:hidden"
              title="Close navigation"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Hotel Context Badge — desktop: while hovered or locked */}
        {hotel && (
          <div className={`border-b border-white/[0.07] bg-white/[0.03] px-4 py-3 ${deskShow}`}>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">Property</p>
            <p className="mt-0.5 truncate text-xs font-semibold text-white/90">{hotel.name}</p>
          </div>
        )}

        {/* Navigation — thin scrollbar; parent scrolls long menus fully */}
        <nav className="sidebar-nav min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-3 py-3">
          {standaloneItems
            .filter((item) => canSeeItem(item, user, hotel))
            .map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end
                  onClick={() => setIsMobileOpen(false)}
                  title={item.label}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition-all ${deskRow} ${
                      isActive
                        ? 'bg-amber-400/[0.12] font-semibold text-amber-200'
                        : 'text-slate-400 hover:bg-white/[0.05] hover:text-white'
                    }`
                  }
                >
                  <Icon className="h-[18px] w-[18px] flex-shrink-0" />
                  <span className={`truncate ${deskInline}`}>
                    {item.label}
                  </span>
                </NavLink>
              );
            })}

          <div className="space-y-0.5">
            {resolvedGroups.map((group) => {
              const visibleItems = group.items.filter((item) => canSeeItem(item, user, hotel));
              if (!visibleItems.length) return null;

              const GroupIcon = group.icon;
              const isExpanded = expandedGroup === group.key;
              const hasActiveChild = visibleItems.some((item) => location.pathname.startsWith(item.to));

              return (
                <div key={group.key}>
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.key)}
                    title={group.label}
                    className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition-all ${deskRow} ${
                      hasActiveChild && !isExpanded
                        ? 'bg-amber-400/[0.07] text-amber-200'
                        : 'text-slate-400 hover:bg-white/[0.05] hover:text-white'
                    }`}
                  >
                    <GroupIcon className="h-[18px] w-[18px] flex-shrink-0" />
                    <span className={`flex-1 truncate text-left ${deskInline}`}>
                      {group.label}
                    </span>
                    {group.key === 'settings' && unreadCount > 0 && !isExpanded && (
                      <span className={`ml-auto flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-[9px] font-extrabold leading-none text-white min-[1100px]:absolute min-[1100px]:-right-1 min-[1100px]:-top-1 min-[1100px]:group-hover/sidebar:static min-[1100px]:group-data-[expanded=true]/sidebar:static`}>
                        {unreadCount > 9 ? '9+' : unreadCount}
                      </span>
                    )}
                    <ChevronDown
                      className={`h-3.5 w-3.5 flex-shrink-0 text-slate-500 transition-transform duration-200 ${deskInline} ${
                        isExpanded ? 'rotate-0' : '-rotate-90'
                      }`}
                    />
                  </button>

                  <div
                    className={`grid transition-[grid-template-rows,opacity] duration-200 ${
                      isExpanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                    } min-[1100px]:grid-rows-[0fr] min-[1100px]:opacity-0 ${
                      isExpanded
                        ? 'min-[1100px]:group-hover/sidebar:grid-rows-[1fr] min-[1100px]:group-hover/sidebar:opacity-100 min-[1100px]:group-data-[expanded=true]/sidebar:grid-rows-[1fr] min-[1100px]:group-data-[expanded=true]/sidebar:opacity-100'
                        : ''
                    }`}
                  >
                    <div className="min-h-0 overflow-hidden">
                      <div className="ml-3 space-y-px border-l border-white/[0.08] py-0.5 pl-2.5">
                        {visibleItems.map((item) => {
                          const Icon = item.icon;
                          const isNotifications = item.to === '/notifications';
                          return (
                            <NavLink
                              key={item.to}
                              to={item.to}
                              onClick={() => setIsMobileOpen(false)}
                              className={({ isActive }) =>
                                `flex items-center gap-2.5 rounded-md px-2.5 py-[7px] text-[13px] font-medium transition-all ${
                                  isActive || isNavItemActive(location.pathname, item)
                                    ? 'bg-amber-400/[0.10] font-semibold text-amber-200'
                                    : 'text-slate-400 hover:bg-white/[0.05] hover:text-white'
                                }`
                              }
                            >
                              <Icon className="h-4 w-4 flex-shrink-0" />
                              <span className="truncate">{item.label}</span>
                              {isNotifications && unreadCount > 0 && (
                                <span className="ml-auto rounded-full bg-rose-500 px-1.5 py-0.5 text-[9px] font-extrabold leading-none text-white">
                                  {unreadCount}
                                </span>
                              )}
                            </NavLink>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </nav>

        {/* Footer profile (Sign Out lives in the header user menu) */}
        <div className="flex-shrink-0 border-t border-white/[0.08] bg-black/15 p-3">
          <div className={`flex items-center gap-3 px-2 py-1 min-[1100px]:justify-center min-[1100px]:px-0 min-[1100px]:group-hover/sidebar:justify-start min-[1100px]:group-hover/sidebar:px-2 min-[1100px]:group-data-[expanded=true]/sidebar:justify-start min-[1100px]:group-data-[expanded=true]/sidebar:px-2`}>
            <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full border border-amber-300/30 bg-amber-400/10 text-[11px] font-bold uppercase text-amber-200">
              {user?.name?.charAt(0) || 'U'}
            </div>
            <div className={`min-w-0 flex-1 ${deskShow}`}>
              <p className="truncate text-xs font-semibold text-white">{user?.name}</p>
              <p className="truncate text-[10px] font-medium uppercase text-slate-400">
                {user?.role?.replace(/_/g, ' ')}
              </p>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
};
