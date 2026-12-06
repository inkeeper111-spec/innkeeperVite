import { PaginatedTable } from '../../components/ui/PaginatedTable';
import React, { useEffect, useState } from 'react';
import api from '../../api/axios';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { DataSkeleton } from '../../components/ui/DataSkeleton';
import { LogIn, LogOut, CheckCircle2, AlertTriangle } from 'lucide-react';
import dayjs from 'dayjs';
import { formatTime12h } from '../../utils/timeFormat';

const formatLateDuration = (lateMinutes = 0) => {
  const total = Math.max(0, Math.round(Number(lateMinutes) || 0));
  if (!total) return '';
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  if (hours && minutes) return `${hours}h ${minutes}m`;
  if (hours) return `${hours}h`;
  return `${minutes}m`;
};

const formatWorkingHours = (rec) => {
  if (!rec?.checkInTime || !rec?.checkOutTime) return '—';
  const hours = Number(rec.workingHours);
  if (!Number.isFinite(hours) || hours < 0) return '—';
  const totalMins = Math.round(hours * 60);
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  if (h && m) return `${h}h ${m}m`;
  if (h) return `${h}h`;
  return `${m}m`;
};

export const MyAttendancePage = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);

  const load = async () => {
    try {
      setLoading(true);
      const attRes = await api.get('/staff/attendance/me');
      if (attRes.data.success) setData(attRes.data.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load attendance.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const flash = (ok, msg) => {
    if (ok) { setMessage(msg); setTimeout(() => setMessage(''), 3000); }
    else { setError(msg); setTimeout(() => setError(''), 3000); }
  };

  const handleCheck = async (type) => {
    setError('');
    setMessage('');
    setChecking(true);
    try {
      const res = await api.post(`/staff/attendance/${type}`);
      flash(true, res.data.message);
      load();
    } catch (err) {
      flash(false, err.response?.data?.message || err.message || 'Action failed.');
    } finally {
      setChecking(false);
    }
  };

  if (loading && !data) return <DataSkeleton variant="page" rows={4} columns={5} label="Loading your attendance" />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-slate-900 tracking-tight">My Attendance</h1>
        <p className="text-xs text-slate-500 mt-1">Daily check-in/out and working hours</p>
      </div>

      {message && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold rounded-xl flex gap-2 items-center">
          <CheckCircle2 className="w-4 h-4" />{message}
        </div>
      )}
      {error && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold rounded-xl flex gap-2 items-center">
          <AlertTriangle className="w-4 h-4" />{error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <p className="text-[10px] uppercase font-bold text-slate-400">Today</p>
          <p className="text-lg font-black mt-1 capitalize">{data?.today?.status || 'Not marked'}</p>
          <p className="text-xs text-slate-500">{formatTime12h(data?.today?.checkInTime)} → {formatTime12h(data?.today?.checkOutTime)}</p>
          {data?.today?.checkInTime && data?.today?.checkOutTime && (
            <p className="text-xs font-semibold text-slate-700 mt-1">
              Worked {formatWorkingHours(data.today)}
            </p>
          )}
          {Number(data?.today?.lateMinutes) >= 1 && (
            <p className="text-xs font-semibold text-amber-700 mt-1">
              Late +{formatLateDuration(data.today.lateMinutes)}
              {data.today.scheduledStartTime ? ` (shift ${formatTime12h(data.today.scheduledStartTime)})` : ''}
            </p>
          )}
        </Card>
        <Card>
          <p className="text-[10px] uppercase font-bold text-slate-400">Present days</p>
          <p className="text-2xl font-black text-emerald-700 mt-1">{data?.totals?.present || 0}</p>
        </Card>
        <Card>
          <p className="text-[10px] uppercase font-bold text-slate-400">Hours this month</p>
          <p className="text-2xl font-black text-brand-700 mt-1">{Math.round(data?.totals?.hours || 0)}</p>
        </Card>
        <Card>
          <p className="text-[10px] uppercase font-bold text-slate-400">Leave days</p>
          <p className="text-2xl font-black text-purple-700 mt-1">{data?.totals?.leave || 0}</p>
        </Card>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:gap-3">
        <Button className="w-full sm:w-auto" icon={LogIn} onClick={() => handleCheck('check-in')} disabled={checking || Boolean(data?.today?.checkInTime)}>
          {checking ? 'Checking in...' : 'Check In'}
        </Button>
        <Button className="w-full sm:w-auto" variant="outline" icon={LogOut} onClick={() => handleCheck('check-out')} disabled={checking || !data?.today?.checkInTime || Boolean(data?.today?.checkOutTime)}>
          {checking ? 'Checking out...' : 'Check Out'}
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-6">
        <Card title="This month" subtitle="Clock records and approved leave">
          <div className="overflow-x-auto">
            <PaginatedTable tableClassName="w-full min-w-[560px] text-left text-xs">
              <thead>
                <tr className="text-slate-400 uppercase border-b border-slate-100">
                  <th className="pb-2">Date</th>
                  <th className="pb-2">In</th>
                  <th className="pb-2">Out</th>
                  <th className="pb-2">Hours</th>
                  <th className="pb-2">Late</th>
                  <th className="pb-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data?.records || []).map((r) => (
                  <tr key={r._id}>
                    <td className="py-2">{dayjs(r.date).format('MMM D')}</td>
                    <td className="py-2 font-mono">{formatTime12h(r.checkInTime)}</td>
                    <td className="py-2 font-mono">{formatTime12h(r.checkOutTime)}</td>
                    <td className="py-2 font-semibold">{formatWorkingHours(r)}</td>
                    <td className="py-2 text-amber-700 font-semibold">
                      {Number(r.lateMinutes) >= 1 ? `+${formatLateDuration(r.lateMinutes)}` : '—'}
                    </td>
                    <td className="py-2 capitalize"><Badge variant={r.status}>{r.status?.replace(/_/g, ' ')}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </PaginatedTable>
          </div>
        </Card>
      </div>
    </div>
  );
};
