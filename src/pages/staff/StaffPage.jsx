import { PaginatedTable } from '../../components/ui/PaginatedTable';
import React, { useState, useEffect, useCallback } from 'react';
import api from '../../api/axios';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { Input } from '../../components/ui/Input';
import { PhoneInput } from '../../components/ui/PhoneInput';
import { Select } from '../../components/ui/Select';
import { DataSkeleton } from '../../components/ui/DataSkeleton';
import { DatePicker } from '../../components/ui/DatePicker';
import { TimePicker } from '../../components/ui/TimePicker';
import { useAuth } from '../../contexts/AuthContext';
import { useCurrency } from '../../hooks/useCurrency';
import {
  UserCheck, PlusCircle, Calendar, Clock, CheckCircle2,
  DollarSign, Pencil, ClipboardList, BarChart3,
  TrendingDown, AlertTriangle, CreditCard
} from 'lucide-react';
import dayjs from 'dayjs';

const TABS = [
  { key: 'directory',  label: 'Employee Directory', icon: UserCheck },
  { key: 'attendance', label: 'Attendance',          icon: ClipboardList },
  { key: 'summary',    label: 'Monthly Summary',     icon: BarChart3 },
  { key: 'salary',     label: 'Salary & Payroll',    icon: DollarSign },
  { key: 'advances',   label: 'Advances',            icon: CreditCard },
  { key: 'shifts',     label: 'Shift Rosters',       icon: Calendar }
];

const STATUS_COLORS = {
  present:  'text-emerald-700 bg-emerald-50 border-emerald-200',
  absent:   'text-rose-700 bg-rose-50 border-rose-200',
  late:     'text-amber-700 bg-amber-50 border-amber-200',
  half_day: 'text-blue-700 bg-blue-50 border-blue-200',
  on_leave: 'text-purple-700 bg-purple-50 border-purple-200'
};

export const StaffPage = () => {
  const { hotel } = useAuth();
  const { formatCurrency } = useCurrency();
  const [activeTab,   setActiveTab]   = useState('directory');
  const [staff,       setStaff]       = useState([]);
  const [shifts,      setShifts]      = useState([]);
  const [attendance,  setAttendance]  = useState([]);
  const [summary,     setSummary]     = useState(null);
  const [salaryHistory, setSalaryHistory] = useState([]);
  const [advances, setAdvances] = useState([]);
  const [loading,     setLoading]     = useState(true);
  const [savingStaff, setSavingStaff] = useState(false);
  const [message,     setMessage]     = useState('');
  const [error,       setError]       = useState('');

  // Date filters
  const [attendanceDate, setAttendanceDate] = useState(dayjs().format('YYYY-MM-DD'));
  const [summaryMonth,   setSummaryMonth]   = useState(dayjs().format('YYYY-MM'));

  // Modals
  const [isAddStaffOpen,    setIsAddStaffOpen]    = useState(false);
  const [isEditStaffOpen,   setIsEditStaffOpen]   = useState(false);
  const [isAddShiftOpen,    setIsAddShiftOpen]    = useState(false);
  const [isAttMarkOpen,     setIsAttMarkOpen]     = useState(false);
  const [isSalaryOpen,      setIsSalaryOpen]      = useState(false);
  const [editingStaff,      setEditingStaff]      = useState(null);

  // Forms
  const [staffForm, setStaffForm] = useState({
    name: '', email: '', password: '', role: 'receptionist',
    department: 'front_desk', designation: 'Front Desk Agent', phone: '',
    employeeId: '', joiningDate: dayjs().format('YYYY-MM-DD'),
    defaultCheckInTime: '09:00', defaultCheckOutTime: '18:00',
    salary: 3500, allowances: 0, fixedDeductions: 0
  });
  const [editForm,  setEditForm]  = useState({});
  const [departments, setDepartments] = useState([]);
  const [designations, setDesignations] = useState([]);

  const DEFAULT_DEPARTMENTS = [
    { label: 'Front Desk', value: 'front_desk' },
    { label: 'Housekeeping', value: 'housekeeping' },
    { label: 'Restaurant', value: 'restaurant' },
    { label: 'Maintenance', value: 'maintenance' },
    { label: 'Management', value: 'management' },
    { label: 'Accounts', value: 'accounts' },
    { label: 'Security', value: 'security' }
  ];

  const departmentOptions = departments.length
    ? departments.map((d) => ({ label: d.name, value: d.code || d.nameKey || d.name }))
    : DEFAULT_DEPARTMENTS;

  const designationOptions = designations.length
    ? designations.map((d) => ({ label: d.name, value: d.name }))
    : null;
  const [shiftForm, setShiftForm] = useState({
    userId: '', shiftDate: dayjs().format('YYYY-MM-DD'),
    shiftType: 'morning', startTime: '07:00', endTime: '15:30', notes: ''
  });
  const [attForm, setAttForm] = useState({
    userId: '', date: dayjs().format('YYYY-MM-DD'),
    checkInTime: dayjs().format('HH:mm'), checkOutTime: '', status: 'present', notes: ''
  });
  const [salaryMonth,     setSalaryMonth]     = useState(dayjs().format('YYYY-MM'));
  const [salaryMethod,    setSalaryMethod]    = useState('bank_transfer');
  const [selectedForPay,  setSelectedForPay]  = useState([]); // staffProfileIds
  const [advanceForm, setAdvanceForm] = useState({
    staffProfileId: '',
    amount: '',
    month: dayjs().format('YYYY-MM'),
    notes: ''
  });

  const showMsg = (msg) => { setMessage(msg); setTimeout(() => setMessage(''), 4000); };
  const showErr = (msg) => { setError(msg);   setTimeout(() => setError(''),   4000); };

  const fetchStaff = useCallback(async () => {
    const res = await api.get('/staff');
    if (res.data.success) setStaff(res.data.data);
  }, []);

  const fetchMasters = useCallback(async () => {
    try {
      const [deptRes, desigRes] = await Promise.all([
        api.get('/staff/departments', { skipToast: true }),
        api.get('/staff/designations', { skipToast: true })
      ]);
      if (deptRes.data?.success) setDepartments(deptRes.data.data || []);
      if (desigRes.data?.success) setDesignations(desigRes.data.data || []);
    } catch {
      // Fall back to hardcoded department selects when masters are unavailable.
    }
  }, []);

  const fetchShifts = useCallback(async () => {
    const res = await api.get('/staff/shifts');
    if (res.data.success) setShifts(res.data.data);
  }, []);

  const fetchAttendance = useCallback(async (date) => {
    const d = date || attendanceDate;
    const res = await api.get(`/staff/attendance?startDate=${d}&endDate=${d}&limit=100`);
    if (res.data.success) setAttendance(res.data.data.attendance);
  }, [attendanceDate]);

  const fetchSummary = useCallback(async (month) => {
    const m = month || summaryMonth;
    const res = await api.get(`/staff/attendance/summary?month=${m}`);
    if (res.data.success) setSummary(res.data.data);
  }, [summaryMonth]);

  const fetchSalaryHistory = useCallback(async () => {
    const res = await api.get('/staff/salary?limit=50');
    if (res.data.success) setSalaryHistory(res.data.data.records);
  }, []);

  const fetchAdvances = useCallback(async () => {
    const res = await api.get('/staff/advances');
    if (res.data.success) setAdvances(res.data.data);
  }, []);

  useEffect(() => {
    const init = async () => {
      setLoading(true);
      try {
        await Promise.all([
          fetchStaff(),
          fetchMasters(),
          fetchShifts(),
          fetchAttendance(),
          fetchSummary(),
          fetchSalaryHistory(),
          fetchAdvances()
        ]);
      } catch (e) { console.error(e); }
      finally { setLoading(false); }
    };
    init();
  }, []);

  // ── Tab change side-effects ──
  useEffect(() => {
    if (activeTab === 'attendance') fetchAttendance(attendanceDate);
    if (activeTab === 'summary')   fetchSummary(summaryMonth);
    if (activeTab === 'salary')    fetchSalaryHistory();
    if (activeTab === 'advances')  fetchAdvances();
  }, [activeTab]);

  // ── Staff CRUD ──────────────────────────────────────────────────────────────
  const handleCreateStaff = async (e) => {
    e.preventDefault();
    if (savingStaff) return;
    setSavingStaff(true);
    try {
      const res = await api.post('/staff', staffForm);
      if (res.data.success) {
        setIsAddStaffOpen(false);
        setStaffForm({
          name: '', email: '', password: '', role: 'receptionist',
          department: 'front_desk', designation: 'Front Desk Agent', phone: '',
          employeeId: '', joiningDate: dayjs().format('YYYY-MM-DD'),
          defaultCheckInTime: '09:00', defaultCheckOutTime: '18:00',
          salary: 3500, allowances: 0, fixedDeductions: 0
        });
        showMsg(`${staffForm.name} onboarded successfully.`);
        fetchStaff();
      }
    } catch (err) { showErr(err.response?.data?.message || 'Failed to add staff.'); }
    finally { setSavingStaff(false); }
  };

  const handleUpdateStaff = async (e) => {
    e.preventDefault();
    try {
      await api.patch(`/staff/${editingStaff._id}`, editForm);
      setIsEditStaffOpen(false);
      showMsg('Staff profile updated.');
      fetchStaff();
    } catch (err) { showErr(err.response?.data?.message || 'Failed to update staff.'); }
  };

  const handleStatusToggle = async (s) => {
    const nextStatus = s.status === 'active' ? 'inactive' : 'active';
    try {
      await api.patch(`/staff/${s._id}`, { status: nextStatus });
      showMsg(`Staff marked as ${nextStatus}.`);
      fetchStaff();
    } catch (err) { showErr(err.response?.data?.message || 'Failed to update status.'); }
  };

  const openEdit = (s) => {
    setEditingStaff(s);
    setEditForm({
      name:        s.userId?.name || '',
      email:       s.userId?.email || '',
      phone:       s.userId?.phone || '',
      designation: s.designation,
      department:  s.department,
      salary:      s.salary,
      allowances:  s.allowances || 0,
      fixedDeductions: s.fixedDeductions || 0,
      joiningDate: s.joiningDate ? dayjs(s.joiningDate).format('YYYY-MM-DD') : '',
      defaultCheckInTime: s.defaultCheckInTime || '',
      defaultCheckOutTime: s.defaultCheckOutTime || '',
      status:      s.status,
      address:     s.address || '',
      resignationDate: s.resignationDate ? dayjs(s.resignationDate).format('YYYY-MM-DD') : '',
      terminationDate: s.terminationDate ? dayjs(s.terminationDate).format('YYYY-MM-DD') : '',
      terminationReason: s.terminationReason || ''
    });
    setIsEditStaffOpen(true);
  };

  const staffClockDefaults = (userId) => {
    const profile = staff.find((entry) => String(entry.userId?._id || entry.userId) === String(userId));
    return {
      checkInTime: profile?.defaultCheckInTime || '',
      checkOutTime: profile?.defaultCheckOutTime || ''
    };
  };

  const hasJoinedByDate = (profile, date) => {
    if (!profile?.joiningDate) return true;
    return !dayjs(date).isBefore(dayjs(profile.joiningDate), 'day');
  };

  // ── Attendance ──────────────────────────────────────────────────────────────
  const handleMarkAttendance = async (e) => {
    e.preventDefault();
    try {
      await api.post('/staff/attendance', attForm, { skipSuccessToast: true });
      setIsAttMarkOpen(false);
      showMsg('Attendance recorded.');
      fetchAttendance(attForm.date);
    } catch (err) { showErr(err.response?.data?.message || 'Failed to record attendance.'); }
  };

  const handleQuickStatusChange = async (record, newStatus) => {
    try {
      const needsClockTimes = !['absent', 'on_leave'].includes(newStatus);
      const defaults = staffClockDefaults(record.userId);
      if (record._id) {
        const payload = { status: newStatus };
        if (needsClockTimes && !record.checkInTime) {
          payload.checkInTime = defaults.checkInTime || dayjs().format('HH:mm');
        }
        if (needsClockTimes && !record.checkOutTime && defaults.checkOutTime) {
          payload.checkOutTime = defaults.checkOutTime;
        }
        if (!needsClockTimes) {
          payload.checkInTime = '';
          payload.checkOutTime = '';
        }
        await api.patch(
          `/staff/attendance/${record._id}`,
          payload,
          { skipSuccessToast: true }
        );
      } else {
        await api.post(
          '/staff/attendance',
          {
            userId: record.userId,
            date: record.date || attendanceDate,
            status: newStatus,
            checkInTime: needsClockTimes ? (defaults.checkInTime || dayjs().format('HH:mm')) : '',
            checkOutTime: needsClockTimes ? (defaults.checkOutTime || '') : ''
          },
          { skipSuccessToast: true }
        );
      }
      fetchAttendance(attendanceDate);
    } catch (err) { showErr(err.response?.data?.message || 'Status update failed.'); }
  };

  const handleAdminTimeChange = async (record, field, value) => {
    if (!record?._id) {
      showErr('Mark attendance status first, then set the clock time.');
      return;
    }
    const nextIn = field === 'checkInTime' ? value : (record.checkInTime || '');
    const nextOut = field === 'checkOutTime' ? value : (record.checkOutTime || '');
    if (field === 'checkOutTime' && value && !record.checkInTime) {
      showErr('Set clock-in time before clock-out.');
      return;
    }
    if (nextIn && nextOut && nextOut < nextIn) {
      showErr('Clock-out time cannot be earlier than clock-in.');
      return;
    }
    try {
      await api.patch(
        `/staff/attendance/${record._id}`,
        { [field]: value },
        { skipSuccessToast: true }
      );
      fetchAttendance(attendanceDate);
    } catch (err) {
      showErr(err.response?.data?.message || 'Failed to update clock time.');
    }
  };

  // ── Salary ──────────────────────────────────────────────────────────────────
  const handleProcessSalary = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/staff/salary/process', {
        month:           salaryMonth,
        staffProfileIds: selectedForPay,
        paymentMethod:   salaryMethod
      });
      if (res.data.success) {
        setIsSalaryOpen(false);
        setSelectedForPay([]);
        showMsg(res.data.message);
        fetchSalaryHistory();
        fetchSummary(salaryMonth);
      }
    } catch (err) { showErr(err.response?.data?.message || 'Salary processing failed.'); }
  };

  const toggleSelectPay = (id) => {
    setSelectedForPay((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  // ── Attendance for date table (merge staff list with existing records) ──────
  const attendanceMap = attendance.reduce((acc, r) => {
    acc[r.userId?._id || r.userId] = r;
    return acc;
  }, {});

  const staffWithAttendance = staff.map((s) => ({
    ...s,
    attendanceRecord: attendanceMap[s.userId?._id] || null
  }));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Staff, Attendance & Payroll</h1>
          <p className="text-xs text-slate-500 mt-1">
            Employee directory, daily attendance tracking, monthly payroll processing, and salary expense integration
          </p>
        </div>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          {activeTab === 'attendance' && (
            <Button variant="primary" size="sm" icon={ClipboardList} onClick={() => {
              setAttForm({
                userId: '',
                date: attendanceDate,
                checkInTime: '',
                checkOutTime: '',
                status: 'present',
                notes: ''
              });
              setIsAttMarkOpen(true);
            }}>
              Mark Attendance
            </Button>
          )}
          {activeTab === 'salary' && (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={async () => {
                  const res = await api.get(`/staff/salary/export?month=${salaryMonth}`, { responseType: 'blob' });
                  const url = window.URL.createObjectURL(res.data);
                  const link = document.createElement('a');
                  link.href = url;
                  link.download = `payroll-${salaryMonth}.csv`;
                  link.click();
                  window.URL.revokeObjectURL(url);
                }}
              >
                Download Payroll CSV
              </Button>
              <Button variant="primary" size="sm" icon={DollarSign} onClick={() => setIsSalaryOpen(true)}>
                Process Salary
              </Button>
            </>
          )}
          {activeTab === 'shifts' && (
            <Button variant="outline" size="sm" icon={Calendar} onClick={() => setIsAddShiftOpen(true)}>
              Schedule Shift
            </Button>
          )}
          {activeTab === 'directory' && (
            <Button variant="primary" size="sm" icon={PlusCircle} onClick={() => setIsAddStaffOpen(true)}>
              Add Employee
            </Button>
          )}
        </div>
      </div>

      {/* Banners */}
      {message && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold rounded-xl flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />{message}
        </div>
      )}
      {error && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold rounded-xl flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-500 flex-shrink-0" />{error}
        </div>
      )}

      {/* Tabs */}
      <div className="overflow-x-auto border-b border-slate-200">
        <div className="flex min-w-max">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button key={key} onClick={() => setActiveTab(key)}
            className={`shrink-0 whitespace-nowrap px-3 py-3 text-sm font-semibold border-b-2 transition-all flex items-center gap-1.5 sm:px-5 ${
              activeTab === key
                ? 'border-brand-600 text-brand-600'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}>
            <Icon className="w-4 h-4" />{label}
          </button>
        ))}
        </div>
      </div>

      {/* ── DIRECTORY TAB ── */}
      {activeTab === 'directory' && (
        <Card>
          {loading ? <DataSkeleton rows={6} columns={5} label="Loading staff records" /> : (
            <div className="overflow-x-auto">
              <PaginatedTable tableClassName="w-full min-w-[850px] text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-slate-400 uppercase font-semibold">
                    <th className="pb-3">Employee</th>
                    <th className="pb-3">ID</th>
                    <th className="pb-3">Department</th>
                    <th className="pb-3">Designation</th>
                    <th className="pb-3">Role</th>
                    <th className="pb-3">Monthly Salary</th>
                    <th className="pb-3">Status</th>
                    <th className="pb-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {staff.map((s) => (
                    <tr key={s._id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3.5">
                        <p className="font-bold text-slate-900">{s.userId?.name}</p>
                        <p className="text-[11px] text-slate-400">{s.userId?.email}</p>
                      </td>
                      <td className="py-3.5 font-mono text-slate-500">{s.employeeId}</td>
                      <td className="py-3.5 capitalize font-semibold text-slate-700">
                        {s.department?.replace(/_/g, ' ')}
                      </td>
                      <td className="py-3.5 text-slate-600">{s.designation}</td>
                      <td className="py-3.5 capitalize text-brand-600 font-medium">
                        {s.userId?.role?.replace(/_/g, ' ')}
                      </td>
                      <td className="py-3.5 font-black text-slate-900">
                        {formatCurrency(s.salary)}
                      </td>
                      <td className="py-3.5"><Badge variant={s.status}>{s.status}</Badge></td>
                      <td className="py-3.5 text-right">
                        <div className="flex justify-end gap-2">
                          {(s.status === 'active' || s.status === 'inactive') && (
                            <Button size="sm" variant="outline" onClick={() => handleStatusToggle(s)}>
                              {s.status === 'active' ? 'Deactivate' : 'Activate'}
                            </Button>
                          )}
                          <Button size="sm" variant="secondary" icon={Pencil} onClick={() => openEdit(s)}>
                            Edit
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </PaginatedTable>
            </div>
          )}
        </Card>
      )}

      {/* ── ATTENDANCE TAB ── */}
      {activeTab === 'attendance' && (
        <>
          <div className="flex flex-col gap-3 rounded-xl border border-slate-200/80 bg-white p-3 sm:flex-row sm:items-center sm:p-4">
            <DatePicker
              label="Select Date"
              value={attendanceDate}
              onChange={(e) => { setAttendanceDate(e.target.value); fetchAttendance(e.target.value); }}
              className="w-56"
            />
            <div className="text-xs font-medium text-slate-500 sm:ml-auto">
              {dayjs(attendanceDate).format('dddd, MMMM D, YYYY')}
            </div>
          </div>

          <Card>
            <div className="overflow-x-auto">
              <PaginatedTable tableClassName="w-full min-w-[780px] text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-slate-400 uppercase font-semibold">
                    <th className="pb-3">Employee</th>
                    <th className="pb-3">Department</th>
                    <th className="pb-3">Clock In</th>
                    <th className="pb-3">Clock Out</th>
                    <th className="pb-3">Hours</th>
                    <th className="pb-3">Status</th>
                    <th className="pb-3">Notes</th>
                    <th className="pb-3 text-right">Quick Change</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {staffWithAttendance.map((s) => {
                    const rec = s.attendanceRecord;
                    const joined = hasJoinedByDate(s, attendanceDate);
                    return (
                      <tr key={s._id} className={`transition-colors ${joined ? 'hover:bg-slate-50' : 'bg-slate-50/70'}`}>
                        <td className="py-3 font-bold text-slate-900">{s.userId?.name}</td>
                        <td className="py-3 capitalize text-slate-600 text-[11px]">
                          {s.department?.replace(/_/g, ' ')}
                        </td>
                        <td className="py-3">
                          {!joined ? (
                            <span className="font-mono text-slate-400">—</span>
                          ) : rec ? (
                            <div className="w-[9.5rem]" title="Admin can edit clock-in time">
                              <TimePicker
                                value={rec.checkInTime || ''}
                                disabled={rec.status === 'absent' || rec.status === 'on_leave'}
                                placeholder="Select time"
                                className="!px-2 !py-1.5 !text-xs font-mono font-bold text-emerald-700"
                                onChange={(e) => {
                                  if (e.target.value !== (rec.checkInTime || '')) {
                                    handleAdminTimeChange(rec, 'checkInTime', e.target.value);
                                  }
                                }}
                              />
                            </div>
                          ) : (
                            <span className="font-mono text-slate-400">—</span>
                          )}
                        </td>
                        <td className="py-3">
                          {!joined ? (
                            <span className="font-mono text-slate-400">—</span>
                          ) : rec ? (
                            <div className="w-[9.5rem]" title="Admin can edit clock-out time">
                              <TimePicker
                                value={rec.checkOutTime || ''}
                                disabled={rec.status === 'absent' || rec.status === 'on_leave'}
                                placeholder="Select time"
                                className="!px-2 !py-1.5 !text-xs font-mono text-slate-600"
                                onChange={(e) => {
                                  if (e.target.value !== (rec.checkOutTime || '')) {
                                    handleAdminTimeChange(rec, 'checkOutTime', e.target.value);
                                  }
                                }}
                              />
                            </div>
                          ) : (
                            <span className="font-mono text-slate-400">—</span>
                          )}
                        </td>
                        <td className="py-3 font-semibold text-slate-700">{joined ? (rec?.workingHours || 0) : '—'}</td>
                        <td className="py-3">
                          {!joined ? (
                            <span className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Not joined</span>
                          ) : rec ? (
                            <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border capitalize ${STATUS_COLORS[rec.status] || ''}`}>
                              {rec.status.replace(/_/g, ' ')}
                            </span>
                          ) : (
                            <span className="text-[11px] text-slate-400 italic">Not marked</span>
                          )}
                        </td>
                        <td className="py-3 text-slate-400 text-[11px]">{joined ? (rec?.notes || '—') : '—'}</td>
                        <td className="py-3 text-right">
                          {joined ? (
                            <div className="flex justify-end gap-1 flex-wrap">
                              {['present','absent','late','half_day','on_leave'].map((st) => (
                                <button key={st}
                                  type="button"
                                  onClick={() => handleQuickStatusChange(
                                    rec || { userId: s.userId?._id, date: attendanceDate },
                                    st
                                  )}
                                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded border transition-colors capitalize ${
                                    rec?.status === st
                                      ? STATUS_COLORS[st]
                                      : 'bg-slate-50 text-slate-500 border-slate-200 hover:bg-slate-100'
                                  }`}
                                >
                                  {st.replace(/_/g, ' ')}
                                </button>
                              ))}
                            </div>
                          ) : (
                            <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Disabled</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </PaginatedTable>
            </div>
          </Card>
        </>
      )}

      {/* ── MONTHLY SUMMARY TAB ── */}
      {activeTab === 'summary' && (
        <>
          <div className="flex flex-col gap-3 rounded-xl border border-slate-200/80 bg-white p-3 sm:flex-row sm:items-center sm:p-4">
            <div>
              <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Select Month</label>
              <Input
                type="month"
                value={summaryMonth}
                onChange={(e) => { setSummaryMonth(e.target.value); fetchSummary(e.target.value); }}
              />
            </div>
            {summary && (
              <div className="flex flex-wrap gap-4 text-xs sm:ml-auto">
                <div className="text-center">
                  <p className="text-slate-400 font-semibold uppercase text-[10px]">Working Days</p>
                  <p className="font-black text-slate-900 text-lg">{summary.workingDays}</p>
                </div>
                <div className="text-center">
                  <p className="text-slate-400 font-semibold uppercase text-[10px]">Total Payroll</p>
                  <p className="font-black text-rose-600 text-lg">{formatCurrency(summary.totalPayroll)}</p>
                </div>
              </div>
            )}
          </div>

          {!summary ? (
            <DataSkeleton variant="list" rows={4} label="Loading monthly summary" />
          ) : (
            <Card>
              <div className="overflow-x-auto">
                <PaginatedTable tableClassName="w-full min-w-[1000px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-slate-400 uppercase font-semibold">
                      <th className="pb-3">Employee</th>
                      <th className="pb-3">Dept</th>
                      <th className="pb-3 text-center">Present</th>
                      <th className="pb-3 text-center">Absent</th>
                      <th className="pb-3 text-center">Half Day</th>
                      <th className="pb-3 text-center">Leave</th>
                      <th className="pb-3 text-center">Late</th>
                      <th className="pb-3 text-right">Base Salary</th>
                      <th className="pb-3 text-right">Deduction</th>
                      <th className="pb-3 text-right">Earned Salary</th>
                      <th className="pb-3 text-right">Salary Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {summary.summary?.map((s) => (
                      <tr key={s.userId} className={`hover:bg-slate-50 transition-colors ${s.absentDays > 3 ? 'bg-rose-50/40' : ''}`}>
                        <td className="py-3">
                          <p className="font-bold text-slate-900">{s.name}</p>
                          <p className="text-[11px] text-slate-400">{s.employeeId}</p>
                        </td>
                        <td className="py-3 capitalize text-slate-600 text-[11px]">
                          {s.department?.replace(/_/g, ' ')}
                        </td>
                        <td className="py-3 text-center font-bold text-emerald-700">{s.presentDays}</td>
                        <td className={`py-3 text-center font-bold ${s.absentDays > 0 ? 'text-rose-600' : 'text-slate-400'}`}>
                          {s.absentDays}
                        </td>
                        <td className="py-3 text-center text-blue-600 font-bold">{s.halfDays}</td>
                        <td className="py-3 text-center text-purple-600 font-bold">{s.leaveDays}</td>
                        <td className="py-3 text-center text-amber-600 font-bold">{s.lateDays}</td>
                        <td className="py-3 text-right font-semibold text-slate-700">
                          {formatCurrency(s.baseSalary)}
                        </td>
                        <td className="py-3 text-right font-bold text-rose-600">
                          {s.deductionAmount > 0 ? `-${formatCurrency(s.deductionAmount)}` : '—'}
                        </td>
                        <td className="py-3 text-right font-black text-slate-900">
                          {formatCurrency(s.earnedSalary)}
                        </td>
                        <td className="py-3 text-right">
                          <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border capitalize ${
                            s.salaryStatus === 'paid'          ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                            s.salaryStatus === 'processed'     ? 'bg-brand-50 text-brand-700 border-brand-200'       :
                            s.salaryStatus === 'not_processed' ? 'bg-slate-50 text-slate-500 border-slate-200'       :
                            'bg-amber-50 text-amber-700 border-amber-200'
                          }`}>
                            {s.salaryStatus.replace(/_/g, ' ')}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </PaginatedTable>
              </div>
            </Card>
          )}
        </>
      )}

      {/* ── SALARY TAB ── */}
      {activeTab === 'salary' && (
        <>
          {/* Summary cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Paid This Month', value: formatCurrency(salaryHistory.filter(s => s.month === dayjs().format('YYYY-MM') && s.status === 'paid').reduce((a,b) => a + b.netSalary, 0)), color: 'text-emerald-600' },
              { label: 'Records Total',   value: salaryHistory.length, color: 'text-slate-900' },
              { label: 'Unique Months',   value: [...new Set(salaryHistory.map(s => s.month))].length, color: 'text-brand-600' },
              { label: 'Total Bonuses',   value: formatCurrency(salaryHistory.reduce((a,b) => a + (b.bonusAmount || 0), 0)), color: 'text-amber-600' }
            ].map(({ label, value, color }) => (
              <Card key={label}>
                <p className="text-[10px] font-bold uppercase text-slate-400">{label}</p>
                <p className={`text-2xl font-black mt-1 ${color}`}>{value}</p>
              </Card>
            ))}
          </div>

          <Card title="Salary Disbursement History" subtitle="All processed payroll records auto-linked to expense ledger">
            {salaryHistory.length === 0 ? (
              <div className="py-12 text-center text-slate-400 text-xs">No salary records yet. Process your first payroll run.</div>
            ) : (
              <div className="overflow-x-auto">
                <PaginatedTable tableClassName="w-full min-w-[1000px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-slate-400 uppercase font-semibold">
                      <th className="pb-3">Employee</th>
                      <th className="pb-3">Month</th>
                      <th className="pb-3 text-center">Present</th>
                      <th className="pb-3 text-right">Base Salary</th>
                      <th className="pb-3 text-right">Deduction</th>
                      <th className="pb-3 text-right">Bonus</th>
                      <th className="pb-3 text-right">Net Salary</th>
                      <th className="pb-3">Method</th>
                      <th className="pb-3">Expense Ref</th>
                      <th className="pb-3 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {salaryHistory.map((r) => (
                      <tr key={r._id} className="hover:bg-slate-50">
                        <td className="py-3">
                          <p className="font-bold text-slate-900">{r.userId?.name}</p>
                          <p className="text-[11px] text-slate-400">{r.staffProfileId?.employeeId}</p>
                        </td>
                        <td className="py-3 font-semibold text-slate-700">
                          {dayjs(r.month).format('MMMM YYYY')}
                        </td>
                        <td className="py-3 text-center font-bold text-emerald-700">{r.presentDays}/{r.workingDays}</td>
                        <td className="py-3 text-right font-semibold text-slate-700">{formatCurrency(r.baseSalary)}</td>
                        <td className="py-3 text-right font-bold text-rose-600">
                          {r.deductionAmount > 0 ? `-${formatCurrency(r.deductionAmount)}` : '—'}
                        </td>
                        <td className="py-3 text-right font-bold text-amber-600">
                          {r.bonusAmount > 0 ? `+${formatCurrency(r.bonusAmount)}` : '—'}
                        </td>
                        <td className="py-3 text-right font-black text-slate-900">{formatCurrency(r.netSalary)}</td>
                        <td className="py-3 capitalize text-slate-600 text-[11px]">
                          {r.paymentMethod?.replace(/_/g, ' ')}
                        </td>
                        <td className="py-3 font-mono text-[11px] text-brand-600">
                          {r.expenseId ? '✓ Logged' : '—'}
                        </td>
                        <td className="py-3 text-right">
                          <Badge variant={r.status === 'paid' ? 'active' : r.status}>{r.status}</Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </PaginatedTable>
              </div>
            )}
          </Card>
        </>
      )}

      {activeTab === 'advances' && (
        <Card title="Salary advances" subtitle="Deducted automatically in payroll for the selected month">
          <form
            className="mb-4 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4"
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await api.post('/staff/advances', {
                  staffProfileId: advanceForm.staffProfileId,
                  amount: Number(advanceForm.amount),
                  month: advanceForm.month,
                  notes: advanceForm.notes
                });
                showMsg('Advance recorded.');
                setAdvanceForm({ staffProfileId: '', amount: '', month: dayjs().format('YYYY-MM'), notes: '' });
                fetchAdvances();
              } catch (err) {
                showErr(err.response?.data?.message || 'Failed to record advance.');
              }
            }}
          >
            <Select
              required
              value={advanceForm.staffProfileId}
              onChange={(e) => setAdvanceForm({ ...advanceForm, staffProfileId: e.target.value })}
              options={[{ value: '', label: 'Employee' }, ...staff.map((s) => ({ value: s._id, label: s.userId?.name || 'Staff' }))]}
            />
            <Input required type="number" placeholder="Amount" value={advanceForm.amount} onChange={(e) => setAdvanceForm({ ...advanceForm, amount: e.target.value })} />
            <Input type="month" value={advanceForm.month} onChange={(e) => setAdvanceForm({ ...advanceForm, month: e.target.value })} />
            <div className="flex gap-2">
              <Input placeholder="Notes" value={advanceForm.notes} onChange={(e) => setAdvanceForm({ ...advanceForm, notes: e.target.value })} />
              <Button type="submit" size="sm">Add</Button>
            </div>
          </form>
          <div className="overflow-x-auto">
          <PaginatedTable tableClassName="w-full min-w-[600px] text-left text-xs">
            <thead>
              <tr className="text-slate-400 uppercase border-b border-slate-100">
                <th className="pb-2">Employee</th>
                <th className="pb-2">Month</th>
                <th className="pb-2">Amount</th>
                <th className="pb-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {advances.map((a) => (
                <tr key={a._id}>
                  <td className="py-2 font-semibold">{a.userId?.name}</td>
                  <td className="py-2">{a.month}</td>
                  <td className="py-2 font-black">{formatCurrency(a.amount)}</td>
                  <td className="py-2"><Badge variant={a.status}>{a.status}</Badge></td>
                </tr>
              ))}
            </tbody>
          </PaginatedTable>
          </div>
        </Card>
      )}

      {/* ── SHIFTS TAB ── */}
      {activeTab === 'shifts' && (
        <Card>
          {shifts.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-xs">No shifts scheduled yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <PaginatedTable tableClassName="w-full min-w-[650px] text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-slate-400 uppercase font-semibold">
                    <th className="pb-3">Staff Member</th>
                    <th className="pb-3">Date</th>
                    <th className="pb-3">Shift Type</th>
                    <th className="pb-3">Hours</th>
                    <th className="pb-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {shifts.map((sh) => (
                    <tr key={sh._id} className="hover:bg-slate-50">
                      <td className="py-3 font-semibold text-slate-800">{sh.userId?.name}</td>
                      <td className="py-3 text-slate-600">{dayjs(sh.shiftDate).format('MMM D, YYYY')}</td>
                      <td className="py-3 capitalize font-bold text-brand-700">{sh.shiftType}</td>
                      <td className="py-3 text-slate-500 font-mono">{sh.startTime} – {sh.endTime}</td>
                      <td className="py-3 text-right"><Badge variant={sh.status}>{sh.status}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </PaginatedTable>
            </div>
          )}
        </Card>
      )}

      {/* ═══════════════════ MODALS ═══════════════════ */}

      {/* Add Staff */}
      <Modal isOpen={isAddStaffOpen} onClose={() => setIsAddStaffOpen(false)}
        title="Add Staff Member" subtitle="Provision account and department role">
        <form onSubmit={handleCreateStaff} className="space-y-4">
          <Input label="Full Name" required value={staffForm.name}
            onChange={(e) => setStaffForm({ ...staffForm, name: e.target.value })} placeholder="Jane Doe" />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input label="Work Email" type="email" required value={staffForm.email}
              onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })} />
            <Input label="Initial Password" type="password" required value={staffForm.password}
              onChange={(e) => setStaffForm({ ...staffForm, password: e.target.value })} placeholder="••••••••" />
          </div>
          <PhoneInput label="Phone" required value={staffForm.phone}
            defaultCountry="IN"
            onChange={(phone) => setStaffForm({ ...staffForm, phone })} />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input label="Employee ID" required value={staffForm.employeeId}
              onChange={(e) => setStaffForm({ ...staffForm, employeeId: e.target.value })}
              placeholder="EMP-1001" />
            <DatePicker label="Joining Date" required value={staffForm.joiningDate}
              onChange={(e) => setStaffForm({ ...staffForm, joiningDate: e.target.value })} />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input label="Default check-in" type="time" value={staffForm.defaultCheckInTime}
              onChange={(e) => setStaffForm({ ...staffForm, defaultCheckInTime: e.target.value })} />
            <Input label="Default check-out" type="time" value={staffForm.defaultCheckOutTime}
              onChange={(e) => setStaffForm({ ...staffForm, defaultCheckOutTime: e.target.value })} />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select label="Department" required value={staffForm.department}
              onChange={(e) => setStaffForm({ ...staffForm, department: e.target.value })}
              options={departmentOptions} />
            <Select label="System Role" value={staffForm.role}
              onChange={(e) => setStaffForm({ ...staffForm, role: e.target.value })}
              options={[
                { label: 'Receptionist',       value: 'receptionist' },
                { label: 'Housekeeping Staff',  value: 'housekeeping_staff' },
                { label: 'Restaurant Staff',    value: 'restaurant_staff' },
                { label: 'Restaurant Manager',  value: 'restaurant_manager' },
                { label: 'Cashier',             value: 'cashier' },
                { label: 'Waiter',              value: 'waiter' },
                { label: 'Head Chef',           value: 'head_chef' },
                { label: 'Sous Chef',           value: 'sous_chef' },
                { label: 'Cook',                value: 'cook' },
                { label: 'Storekeeper',         value: 'storekeeper' },
                { label: 'Steward',             value: 'steward' },
                { label: 'Purchase Manager',     value: 'purchase_manager' },
                { label: 'Accountant',           value: 'accountant' },
                { label: 'Host / Receptionist', value: 'restaurant_receptionist' },
                { label: 'Maintenance Staff',   value: 'maintenance_staff' },
                { label: 'Hotel Administrator', value: 'hotel_admin' }
              ]} />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {designationOptions ? (
              <Select label="Designation" required value={staffForm.designation}
                onChange={(e) => setStaffForm({ ...staffForm, designation: e.target.value })}
                options={designationOptions} />
            ) : (
              <Input label="Designation" required value={staffForm.designation}
                onChange={(e) => setStaffForm({ ...staffForm, designation: e.target.value })} placeholder="Shift Supervisor" />
            )}
            <Input label="Basic Salary" type="number" value={staffForm.salary}
              onChange={(e) => setStaffForm({ ...staffForm, salary: e.target.value })} />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input label="Allowances" type="number" value={staffForm.allowances}
              onChange={(e) => setStaffForm({ ...staffForm, allowances: e.target.value })} />
            <Input label="Fixed Deductions" type="number" value={staffForm.fixedDeductions}
              onChange={(e) => setStaffForm({ ...staffForm, fixedDeductions: e.target.value })} />
          </div>
          <div className="flex justify-end gap-3 pt-3">
            <Button variant="secondary" type="button" disabled={savingStaff} onClick={() => setIsAddStaffOpen(false)}>Cancel</Button>
            <Button variant="primary" type="submit" loading={savingStaff}>Onboard Employee</Button>
          </div>
        </form>
      </Modal>

      {/* Edit Staff */}
      <Modal isOpen={isEditStaffOpen} onClose={() => setIsEditStaffOpen(false)}
        title={`Edit: ${editingStaff?.userId?.name}`}>
        <form onSubmit={handleUpdateStaff} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input label="Full Name" value={editForm.name || ''}
              onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} />
            <Input label="Email" type="email" value={editForm.email || ''}
              onChange={(e) => setEditForm({ ...editForm, email: e.target.value })} />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <PhoneInput label="Phone" value={editForm.phone || ''}
              defaultCountry="IN"
              onChange={(phone) => setEditForm({ ...editForm, phone })} />
            <Select label="Department" value={editForm.department || 'front_desk'}
              onChange={(e) => setEditForm({ ...editForm, department: e.target.value })}
              options={departmentOptions} />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <DatePicker label="Joining Date" required value={editForm.joiningDate || ''}
              onChange={(e) => setEditForm({ ...editForm, joiningDate: e.target.value })} />
            <Select label="Employment Status" value={editForm.status || 'active'}
              onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
              options={[
                { label: 'Active', value: 'active' },
                { label: 'Inactive', value: 'inactive' },
                { label: 'On Leave', value: 'on_leave' },
                { label: 'Resigned', value: 'resigned' },
                { label: 'Terminated', value: 'terminated' }
              ]} />
            {designationOptions ? (
              <Select label="Designation" value={editForm.designation || ''}
                onChange={(e) => setEditForm({ ...editForm, designation: e.target.value })}
                options={designationOptions} />
            ) : (
              <Input label="Designation" value={editForm.designation || ''}
                onChange={(e) => setEditForm({ ...editForm, designation: e.target.value })} />
            )}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input label="Default check-in" type="time" value={editForm.defaultCheckInTime || ''}
              onChange={(e) => setEditForm({ ...editForm, defaultCheckInTime: e.target.value })} />
            <Input label="Default check-out" type="time" value={editForm.defaultCheckOutTime || ''}
              onChange={(e) => setEditForm({ ...editForm, defaultCheckOutTime: e.target.value })} />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input label="Basic Salary" type="number" value={editForm.salary || 0}
              onChange={(e) => setEditForm({ ...editForm, salary: e.target.value, basicSalary: e.target.value })} />
            <Input label="Address" value={editForm.address || ''}
              onChange={(e) => setEditForm({ ...editForm, address: e.target.value })} />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input label="Allowances" type="number" value={editForm.allowances || 0}
              onChange={(e) => setEditForm({ ...editForm, allowances: e.target.value })} />
            <Input label="Fixed Deductions" type="number" value={editForm.fixedDeductions || 0}
              onChange={(e) => setEditForm({ ...editForm, fixedDeductions: e.target.value })} />
          </div>
          {(editForm.status === 'resigned' || editForm.status === 'terminated') && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {editForm.status === 'resigned' && (
                <DatePicker label="Resignation Date" value={editForm.resignationDate || ''}
                  onChange={(e) => setEditForm({ ...editForm, resignationDate: e.target.value })} />
              )}
              {editForm.status === 'terminated' && (
                <>
                  <DatePicker label="Termination Date" value={editForm.terminationDate || ''}
                    onChange={(e) => setEditForm({ ...editForm, terminationDate: e.target.value })} />
                  <Input label="Termination Reason" value={editForm.terminationReason || ''}
                    onChange={(e) => setEditForm({ ...editForm, terminationReason: e.target.value })} />
                </>
              )}
            </div>
          )}
          <div className="flex justify-end gap-3 pt-3">
            <Button variant="secondary" type="button" onClick={() => setIsEditStaffOpen(false)}>Cancel</Button>
            <Button variant="primary" type="submit">Save Changes</Button>
          </div>
        </form>
      </Modal>

      {/* Mark Attendance (single) */}
      <Modal isOpen={isAttMarkOpen} onClose={() => setIsAttMarkOpen(false)}
        title="Record Attendance" subtitle="Mark attendance for a specific staff member">
        <form onSubmit={handleMarkAttendance} className="space-y-4">
          <Select
            label="Staff Member"
            required
            value={attForm.userId}
            onChange={(e) => {
              const userId = e.target.value;
              const defaults = staffClockDefaults(userId);
              const profile = staff.find((entry) => String(entry.userId?._id) === String(userId));
              const needsClockTimes = !['absent', 'on_leave'].includes(attForm.status);
              setAttForm({
                ...attForm,
                userId,
                checkInTime: needsClockTimes
                  ? (defaults.checkInTime || attForm.checkInTime || dayjs().format('HH:mm'))
                  : '',
                checkOutTime: needsClockTimes ? (defaults.checkOutTime || '') : '',
                date: hasJoinedByDate(profile, attForm.date)
                  ? attForm.date
                  : (profile?.joiningDate ? dayjs(profile.joiningDate).format('YYYY-MM-DD') : attForm.date)
              });
            }}
            options={[
              { label: '-- Select Employee --', value: '' },
              ...staff.map((s) => ({
                label: `${s.userId?.name} — ${s.department?.replace(/_/g, ' ')}`,
                value: s.userId?._id
              }))
            ]}
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input label="Date" type="date" value={attForm.date}
              onChange={(e) => setAttForm({ ...attForm, date: e.target.value })} />
            <Select label="Status" value={attForm.status}
              onChange={(e) => {
                const nextStatus = e.target.value;
                const needsClockTimes = !['absent', 'on_leave'].includes(nextStatus);
                const defaults = staffClockDefaults(attForm.userId);
                setAttForm({
                  ...attForm,
                  status: nextStatus,
                  checkInTime: needsClockTimes
                    ? (attForm.checkInTime || defaults.checkInTime || dayjs().format('HH:mm'))
                    : '',
                  checkOutTime: needsClockTimes
                    ? (attForm.checkOutTime || defaults.checkOutTime || '')
                    : ''
                });
              }}
              options={[
                { label: 'Present',  value: 'present' },
                { label: 'Absent',   value: 'absent' },
                { label: 'Late',     value: 'late' },
                { label: 'Half Day', value: 'half_day' },
                { label: 'On Leave', value: 'on_leave' }
              ]} />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <TimePicker
              label="Clock In"
              value={attForm.checkInTime}
              disabled={['absent', 'on_leave'].includes(attForm.status)}
              onChange={(e) => setAttForm({ ...attForm, checkInTime: e.target.value })}
            />
            <TimePicker
              label="Clock Out"
              value={attForm.checkOutTime}
              disabled={['absent', 'on_leave'].includes(attForm.status)}
              onChange={(e) => setAttForm({ ...attForm, checkOutTime: e.target.value })}
            />
          </div>
          <Input label="Notes" value={attForm.notes}
            onChange={(e) => setAttForm({ ...attForm, notes: e.target.value })}
            placeholder="Late due to traffic" />
          <div className="flex justify-end gap-3 pt-3">
            <Button variant="secondary" type="button" onClick={() => setIsAttMarkOpen(false)}>Cancel</Button>
            <Button variant="primary" type="submit" disabled={!attForm.userId}>Record</Button>
          </div>
        </form>
      </Modal>

      {/* Process Salary */}
      <Modal isOpen={isSalaryOpen} onClose={() => setIsSalaryOpen(false)}
        title="Process Monthly Salary" subtitle="Calculate attendance-based salaries and auto-log as expenses"
        maxWidth="max-w-2xl">
        <form onSubmit={handleProcessSalary} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1.5">Payroll Month</label>
              <Input
                type="month"
                value={salaryMonth}
                onChange={(e) => { setSalaryMonth(e.target.value); fetchSummary(e.target.value); }}
              />
            </div>
            <Select label="Payment Method" value={salaryMethod}
              onChange={(e) => setSalaryMethod(e.target.value)}
              options={[
                { label: 'Bank Transfer', value: 'bank_transfer' },
                { label: 'Cash',          value: 'cash' },
                { label: 'Cheque',        value: 'cheque' },
                { label: 'UPI',           value: 'upi' }
              ]} />
          </div>

          {/* Staff selection */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-bold uppercase text-slate-600">
                Select Staff to Pay (leave blank to process ALL)
              </label>
              {selectedForPay.length > 0 && (
                <button type="button" onClick={() => setSelectedForPay([])}
                  className="text-[11px] text-rose-500 hover:text-rose-700 font-semibold">
                  Clear selection
                </button>
              )}
            </div>
            <div className="border border-slate-200 rounded-xl overflow-hidden max-h-48 overflow-y-auto divide-y divide-slate-100">
              {staff.filter(s => s.status === 'active').map((s) => {
                const summaryRow = summary?.summary?.find(r => r.userId === s.userId?._id);
                const alreadyPaid = summaryRow?.salaryStatus === 'paid';
                return (
                  <label key={s._id}
                    className={`flex items-center gap-3 px-4 py-2.5 cursor-pointer hover:bg-slate-50 text-xs ${alreadyPaid ? 'opacity-50' : ''}`}>
                    <input type="checkbox" disabled={alreadyPaid}
                      checked={selectedForPay.includes(s._id)}
                      onChange={() => toggleSelectPay(s._id)}
                      className="rounded border-slate-300 text-brand-600" />
                    <div className="flex-1">
                      <span className="font-bold text-slate-900">{s.userId?.name}</span>
                      <span className="text-slate-400 ml-2">{s.employeeId}</span>
                    </div>
                    <span className="font-bold text-slate-700">
                      {formatCurrency(summaryRow ? summaryRow.earnedSalary : s.salary)}
                    </span>
                    {alreadyPaid && <span className="text-[10px] text-emerald-600 font-bold bg-emerald-50 px-1.5 py-0.5 rounded">Paid</span>}
                  </label>
                );
              })}
            </div>
          </div>

          <div className="p-3 bg-brand-50 border border-brand-200 rounded-xl text-xs text-brand-800">
            <strong>Note:</strong> Salary calculations are based on recorded attendance. Each processed salary automatically creates an <strong>Expense record</strong> under the <strong>Salaries</strong> category, keeping your financial ledger in sync.
          </div>

          <div className="flex justify-end gap-3 pt-3">
            <Button variant="secondary" type="button" onClick={() => setIsSalaryOpen(false)}>Cancel</Button>
            <Button variant="primary" type="submit" icon={DollarSign}>
              Process & Log Expenses
            </Button>
          </div>
        </form>
      </Modal>

      {/* Schedule Shift */}
      <Modal isOpen={isAddShiftOpen} onClose={() => setIsAddShiftOpen(false)} title="Schedule Work Shift">
        <form onSubmit={async (e) => {
          e.preventDefault();
          try {
            await api.post('/staff/shifts', shiftForm);
            setIsAddShiftOpen(false);
            showMsg('Shift scheduled.');
            fetchShifts();
          } catch { showErr('Failed to schedule shift.'); }
        }} className="space-y-4">
          <Select label="Staff Member" required value={shiftForm.userId}
            onChange={(e) => setShiftForm({ ...shiftForm, userId: e.target.value })}>
            <option value="">-- Choose Employee --</option>
            {staff.map((s) => (
              <option key={s.userId?._id} value={s.userId?._id}>
                {s.userId?.name} ({s.department?.replace(/_/g, ' ')})
              </option>
            ))}
          </Select>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input label="Shift Date" type="date" required value={shiftForm.shiftDate}
              onChange={(e) => setShiftForm({ ...shiftForm, shiftDate: e.target.value })} />
            <Select label="Shift Type" value={shiftForm.shiftType}
              onChange={(e) => setShiftForm({ ...shiftForm, shiftType: e.target.value })}
              options={[
                { label: 'Morning (07:00–15:30)',  value: 'morning' },
                { label: 'Evening (15:00–23:30)',  value: 'evening' },
                { label: 'Night (23:00–07:30)',    value: 'night' },
                { label: 'General (09:00–18:00)',  value: 'general' }
              ]} />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input label="Start Time" type="time" value={shiftForm.startTime}
              onChange={(e) => setShiftForm({ ...shiftForm, startTime: e.target.value })} />
            <Input label="End Time" type="time" value={shiftForm.endTime}
              onChange={(e) => setShiftForm({ ...shiftForm, endTime: e.target.value })} />
          </div>
          <div className="flex justify-end gap-3 pt-3">
            <Button variant="secondary" type="button" onClick={() => setIsAddShiftOpen(false)}>Cancel</Button>
            <Button variant="primary" type="submit" disabled={!shiftForm.userId}>Assign Shift</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
