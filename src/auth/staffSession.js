export const STAFF_SESSION_KEYS = {
  accessToken: 'innkeeper.staff.accessToken',
  refreshToken: 'innkeeper.staff.refreshToken',
  sessionId: 'innkeeper.staff.sessionId'
};

export const STAFF_ROLES = [
  'super_admin',
  'hotel_admin',
  'receptionist',
  'restaurant_staff',
  'restaurant_manager',
  'cashier',
  'waiter',
  'head_chef',
  'sous_chef',
  'cook',
  'housekeeping_staff',
  'restaurant_receptionist',
  'storekeeper',
  'steward',
  'purchase_manager',
  'accountant',
  'maintenance_staff'
];

/** Tab-scoped storage so each browser tab can keep its own logged-in staff user. */
const staffStore = () => {
  if (typeof window === 'undefined') return null;
  return window.sessionStorage;
};

const clearLegacyLocalStaffKeys = () => {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(STAFF_SESSION_KEYS.accessToken);
  window.localStorage.removeItem(STAFF_SESSION_KEYS.refreshToken);
  window.localStorage.removeItem(STAFF_SESSION_KEYS.sessionId);
};

/**
 * One-time per tab: lift an older localStorage staff session into sessionStorage,
 * then clear localStorage so other tabs no longer share/overwrite it.
 */
const migrateLegacyLocalStaffSession = () => {
  const store = staffStore();
  if (!store || store.getItem(STAFF_SESSION_KEYS.accessToken)) return;
  const accessToken = window.localStorage.getItem(STAFF_SESSION_KEYS.accessToken);
  if (!accessToken) return;
  store.setItem(STAFF_SESSION_KEYS.accessToken, accessToken);
  const refreshToken = window.localStorage.getItem(STAFF_SESSION_KEYS.refreshToken);
  const sessionId = window.localStorage.getItem(STAFF_SESSION_KEYS.sessionId);
  if (refreshToken) store.setItem(STAFF_SESSION_KEYS.refreshToken, refreshToken);
  if (sessionId) store.setItem(STAFF_SESSION_KEYS.sessionId, sessionId);
  clearLegacyLocalStaffKeys();
};

export const getStaffAccessToken = () => {
  migrateLegacyLocalStaffSession();
  return staffStore()?.getItem(STAFF_SESSION_KEYS.accessToken) || null;
};

export const getStaffRefreshToken = () => {
  migrateLegacyLocalStaffSession();
  return staffStore()?.getItem(STAFF_SESSION_KEYS.refreshToken) || null;
};

export const getStaffSessionId = () => {
  migrateLegacyLocalStaffSession();
  return staffStore()?.getItem(STAFF_SESSION_KEYS.sessionId) || null;
};

export const setStaffSession = ({ accessToken, refreshToken }) => {
  const store = staffStore();
  if (!store) return null;
  const sessionId = globalThis.crypto?.randomUUID?.()
    || `${Date.now()}-${Math.random().toString(36).slice(2)}`;

  store.setItem(STAFF_SESSION_KEYS.sessionId, sessionId);
  store.setItem(STAFF_SESSION_KEYS.refreshToken, refreshToken);
  store.setItem(STAFF_SESSION_KEYS.accessToken, accessToken);
  // Stop cross-tab sharing from any leftover localStorage staff keys.
  clearLegacyLocalStaffKeys();
  return sessionId;
};

export const updateStaffTokens = ({ accessToken, refreshToken }) => {
  const store = staffStore();
  if (!store) return;
  store.setItem(STAFF_SESSION_KEYS.refreshToken, refreshToken);
  store.setItem(STAFF_SESSION_KEYS.accessToken, accessToken);
  clearLegacyLocalStaffKeys();
};

export const clearStaffSession = () => {
  const store = staffStore();
  store?.removeItem(STAFF_SESSION_KEYS.refreshToken);
  store?.removeItem(STAFF_SESSION_KEYS.sessionId);
  store?.removeItem(STAFF_SESSION_KEYS.accessToken);
  clearLegacyLocalStaffKeys();
};

export const isStaffRole = (role) => STAFF_ROLES.includes(role);
