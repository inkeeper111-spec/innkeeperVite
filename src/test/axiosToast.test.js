import { afterEach, describe, expect, it } from 'vitest';
import api, { showApiErrorToast } from '../api/axios';

describe('API success toast controls', () => {
  const originalAdapter = api.defaults.adapter;

  afterEach(() => {
    api.defaults.adapter = originalAdapter;
  });

  it('suppresses success toasts only when explicitly requested', async () => {
    api.defaults.adapter = async (config) => ({
      data: { success: true },
      status: 200,
      statusText: 'OK',
      headers: {},
      config
    });
    const toasts = [];
    const listener = (event) => toasts.push(event.detail);
    window.addEventListener('innkeeper:toast', listener);

    try {
      await api.patch('/notifications/notification-1/read', {}, { skipSuccessToast: true });
      expect(toasts).toHaveLength(0);

      await api.patch('/other-resource', {});
      expect(toasts).toHaveLength(1);
      expect(toasts[0]).toMatchObject({ type: 'success', message: 'Data updated successfully.' });
    } finally {
      window.removeEventListener('innkeeper:toast', listener);
    }
  });

  it('shows page-specific error messages through the shared toast event', () => {
    const toasts = [];
    const listener = (event) => toasts.push(event.detail);
    window.addEventListener('innkeeper:toast', listener);

    try {
      showApiErrorToast({
        config: { method: 'post', url: '/orders' },
        response: { status: 500, data: {} }
      }, 'Order placement failed.');

      expect(toasts).toEqual([{
        type: 'error',
        message: 'Order placement failed.',
        key: '500:POST:/orders:'
      }]);
    } finally {
      window.removeEventListener('innkeeper:toast', listener);
    }
  });

  it('does not toast when a closed/expired session returns 401', async () => {
    api.defaults.adapter = async (config) => {
      const error = new Error('Unauthorized');
      error.config = config;
      error.response = {
        status: 401,
        statusText: 'Unauthorized',
        data: { success: false, message: 'Session expired' },
        headers: {},
        config
      };
      throw error;
    };

    const toasts = [];
    const listener = (event) => toasts.push(event.detail);
    window.addEventListener('innkeeper:toast', listener);

    try {
      await expect(api.get('/auth/me', { skipStaffRefresh: true })).rejects.toBeTruthy();
      expect(toasts).toHaveLength(0);
    } finally {
      window.removeEventListener('innkeeper:toast', listener);
    }
  });
});
