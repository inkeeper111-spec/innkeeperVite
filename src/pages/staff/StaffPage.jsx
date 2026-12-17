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
  UserCheck, PlusCircle, Calendar, Clock,
  DollarSign, Pencil, ClipboardList, BarChart3,
  TrendingDown, CreditCard, ChevronDown
} from 'lucide-react';
import dayjs from 'dayjs';
import { formatTime12h, formatTimeRange12h } from '../../utils/timeFormat';

const money = (formatCurrency, value) => formatCurrency(Number(value) || 0);

const CalcAccordionItem = ({ title, children, defaultOpen = false }) => (
  <details
    open={defaultOpen}
    className="group rounded-lg border border-[#e8ddd0] bg-white open:bg-[#fbf7f2]"
  >
    <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 text-[11px] font-bold uppercase tracking-wide text-[#6b4f3a]">
      <span>{title}</span>
      <ChevronDown className="h-3.5 w-3.5 shrink-0 transition-transform group-open:rotate-180" />
    </summary>
    <div className="space-y-1 border-t border-[#e8ddd0] px-3 py-2 text-[11px] normal-case font-normal leading-relaxed text-slate-600">
      {children}
    </div>
  </details>
);

const SalaryCalcAccordion = ({ s, formatCurrency }) => {
  const workingDays = Number(s.workingDays) || 0;
  const effectiveDays = Number(s.effectiveDays) || 0;
  const halfCredit = (Number(s.halfDays) || 0) * 0.5;
  const gross = Number(s.grossSalary ?? s.baseSalary) || 0;
  const basic = Number(s.basicSalary ?? s.baseSalary) || 0;
  const allow = Number(s.allowances) || 0;
  const oneDay = Number(s.oneDaySalary) || (workingDays > 0 ? gross / workingDays : 0);
  const attendanceEarn = Number(s.earnedBeforeStatutory) || (oneDay * effectiveDays);
  const pfAmount = Number(s.pfAmount) || 0;
  const esiAmount = Number(s.esiAmount) || 0;
  const ptAmount = Number(s.professionTaxAmount) || 0;
  const fixedPart = Number(s.fixedDeductionAmount) || 0;
  const attendanceDeduction = Number(s.attendanceDeduction) || 0;

  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold text-slate-800">
        {s.name} — salary calculation
      </p>
      <CalcAccordionItem title="Gross / Basic / Allowances" defaultOpen>
        <p>Gross (includes allowances): <strong>{money(formatCurrency, gross)}</strong></p>
        <p>Basic split: <strong>{money(formatCurrency, basic)}</strong></p>
        <p>Allowances (part of gross): <strong>{money(formatCurrency, allow)}</strong></p>
      </CalcAccordionItem>
      <CalcAccordionItem title="One-day salary" defaultOpen>
        <p>
          1-day gross = Gross ÷ month days = {money(formatCurrency, gross)} ÷ {workingDays}
          {' '}= <strong>{money(formatCurrency, oneDay)}</strong>
        </p>
        <p>
          1-day basic = Basic ÷ month days = {money(formatCurrency, basic)} ÷ {workingDays}
          {' '}= <strong>{money(formatCurrency, s.oneDayBasic ?? (workingDays > 0 ? basic / workingDays : 0))}</strong>
        </p>
      </CalcAccordionItem>
      <CalcAccordionItem title="Payable days / attendance earn" defaultOpen>
        <p>
          Effective days = Present ({s.presentDays}) + Late ({s.lateDays}) + Leave ({s.leaveDays}) + Half × 0.5 ({halfCredit})
          {' '}= <strong>{effectiveDays}</strong> / {workingDays}
        </p>
        <p>
          Attendance earn = 1-day × effective days = {money(formatCurrency, oneDay)} × {effectiveDays}
          {' '}= <strong>{money(formatCurrency, attendanceEarn)}</strong>
        </p>
        <p>Unpaid days value = <strong>{money(formatCurrency, attendanceDeduction)}</strong></p>
      </CalcAccordionItem>
      <CalcAccordionItem title="PF / ESI / PT deductions" defaultOpen>
        <p>
          PF {s.pfEligible === 'Y' ? `(${s.pfPercent}% of earned basic)` : '(not eligible)'}:
          {' '}<strong>{s.pfEligible === 'Y' ? money(formatCurrency, pfAmount) : '—'}</strong>
        </p>
        <p>
          ESI {s.esiEligible === 'Y' ? `(${s.esiPercent}% of earned basic)` : '(not eligible)'}:
          {' '}<strong>{s.esiEligible === 'Y' ? money(formatCurrency, esiAmount) : '—'}</strong>
        </p>
        <p>
          Profession tax ({s.professionTaxMode || 'FIXED'}):
          {' '}<strong>{ptAmount > 0 ? money(formatCurrency, ptAmount) : '—'}</strong>
        </p>
        <p>
          Fixed / custom deductions:
          {' '}<strong>{fixedPart > 0 ? money(formatCurrency, fixedPart) : '—'}</strong>
        </p>
      </CalcAccordionItem>
      <CalcAccordionItem title="Earned salary" defaultOpen>
        <p>
          Earned = (Gross ÷ {workingDays}) × {effectiveDays} − PF − ESI − PT − Fixed
        </p>
        <p>
          = {money(formatCurrency, attendanceEarn)} − {money(formatCurrency, pfAmount)} − {money(formatCurrency, esiAmount)} − {money(formatCurrency, ptAmount)} − {money(formatCurrency, fixedPart)}
        </p>
        <p className="text-sm font-black text-slate-900">
          = {money(formatCurrency, s.earnedSalary)}
        </p>
        <p>
          Total deduction = <strong>{money(formatCurrency, s.deductionAmount)}</strong>
        </p>
      </CalcAccordionItem>
    </div>
  );
};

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

const formatLateDuration = (lateMinutes = 0) => {
  const total = Math.max(0, Math.round(Number(lateMinutes) || 0));
  if (!total) return '';
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  if (hours && minutes) return `${hours}h ${minutes}m`;
  if (hours) return `${hours}h`;
  return `${minutes}m`;
};

const minutesFromTime = (hhmm) => {
  const match = String(hhmm || '').trim().match(/^(\d{1,2}):(\d{2})/);
  if (!match) return null;
  return (Number(match[1]) * 60) + Number(match[2]);
};

/** Show worked duration only when both punches exist. */
const formatWorkingHours = (rec) => {
  if (!rec?.checkInTime || !rec?.checkOutTime) return '—';
  let hours = Number(rec.workingHours);
  if (!Number.isFinite(hours) || hours <= 0) {
    const inMins = minutesFromTime(rec.checkInTime);
    const outMins = minutesFromTime(rec.checkOutTime);
    if (inMins == null || outMins == null) return '—';
    let diff = outMins - inMins;
    if (diff < 0) diff += 24 * 60;
    hours = diff / 60;
  }
  const totalMins = Math.round(hours * 60);
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  if (h && m) return `${h}h ${m}m`;
  if (h) return `${h}h`;
  return `${m}m`;
};

const WEEKDAY_OPTIONS = [
  { label: 'Sun', value: 0 },
  { label: 'Mon', value: 1 },
  { label: 'Tue', value: 2 },
  { label: 'Wed', value: 3 },
  { label: 'Thu', value: 4 },
  { label: 'Fri', value: 5 },
  { label: 'Sat', value: 6 }
];

const formatShiftDays = (shift) => {
  if (shift?.isGeneral) return 'Every day';
  if (Array.isArray(shift?.weekdays) && shift.weekdays.length) {
    const labels = WEEKDAY_OPTIONS
      .filter((day) => shift.weekdays.includes(day.value))
      .map((day) => day.label);
    return labels.length === 7 ? 'Every day' : labels.join(', ');
  }
  if (shift?.shiftDate) return dayjs(shift.shiftDate).format('MMM D, YYYY');
  return '—';
};

const ALL_WEEKDAYS = [0, 1, 2, 3, 4, 5, 6];

const EMPTY_STAFF_FORM = {
  name: '',
  email: '',
  role: '',
  department: '',
  designation: '',
  phone: '',
  employeeId: '',
  joiningDate: '',
  salary: 0,
  allowances: 0,
  fixedDeductions: 0
};

const nextEmployeeIdFromStaff = (rows = []) => {
  const existing = new Set(rows.map((row) => String(row.employeeId || '').toUpperCase()));
  let max = 1000;
  rows.forEach((row) => {
    const match = String(row.employeeId || '').trim().match(/^EMP-(\d+)$/i);
    if (match) max = Math.max(max, Number(match[1]));
  });
  let next = max + 1;
  let candidate = `EMP-${String(next).padStart(4, '0')}`;
  while (existing.has(candidate.toUpperCase())) {
    next += 1;
    candidate = `EMP-${String(next).padStart(4, '0')}`;
  }
  return candidate;
};

const DEFAULT_SHIFT_FORM = {
  userId: '',
  isGeneral: false,
  weekdays: [1, 2, 3, 4, 5],
  startTime: '',
  endTime: '',
  generalStartTime: '',
  generalEndTime: '',
  notes: ''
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

  // Date filters
  const [attendanceDate, setAttendanceDate] = useState(dayjs().format('YYYY-MM-DD'));
  const [summaryMonth,   setSummaryMonth]   = useState(dayjs().format('YYYY-MM'));
  const [expandedSummaryId, setExpandedSummaryId] = useState(null);

  // Modals
  const [isAddStaffOpen,    setIsAddStaffOpen]    = useState(false);
  const [isEditStaffOpen,   setIsEditStaffOpen]   = useState(false);
  const [isAddShiftOpen,    setIsAddShiftOpen]    = useState(false);
  const [isAttMarkOpen,     setIsAttMarkOpen]     = useState(false);
  const [isSalaryOpen,      setIsSalaryOpen]      = useState(false);
  const [editingStaff,      setEditingStaff]      = useState(null);
  const [editingShift,      setEditingShift]      = useState(null);

  // Forms
  const [staffForm, setStaffForm] = useState({ ...EMPTY_STAFF_FORM });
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
  const [shiftForm, setShiftForm] = useState({ ...DEFAULT_SHIFT_FORM });
  const [attForm, setAttForm] = useState({
    userId: '', date: dayjs().format('YYYY-MM-DD'),
    checkInTime: '', checkOutTime: '', status: 'present', notes: ''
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

  const showMsg = (msg) => {
    if (!msg) return;
    window.dispatchEvent(new CustomEvent('innkeeper:toast', {
      detail: { type: 'success', message: msg }
    }));
  };
  const showErr = (msg) => {
    if (!msg) return;
    window.dispatchEvent(new CustomEvent('innkeeper:toast', {
      detail: { type: 'error', message: msg }
    }));
  };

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
  const resetStaffForm = () => setStaffForm({ ...EMPTY_STAFF_FORM });

  const closeAddStaffModal = () => {
    setIsAddStaffOpen(false);
    resetStaffForm();
  };

  const openAddStaffModal = async () => {
    const previewId = nextEmployeeIdFromStaff(staff);
    setStaffForm({ ...EMPTY_STAFF_FORM, employeeId: previewId });
    setIsAddStaffOpen(true);
    try {
      const res = await api.get('/staff/next-employee-id', { skipToast: true });
      const nextId = res.data?.data?.employeeId || previewId;
      setStaffForm((prev) => ({ ...prev, employeeId: nextId }));
    } catch {
      setStaffForm((prev) => ({ ...prev, employeeId: previewId }));
    }
  };

  const handleCreateStaff = async (e) => {
    e.preventDefault();
    if (savingStaff) return;
    setSavingStaff(true);
    try {
      const { employeeId, ...payload } = staffForm;
      const res = await api.post('/staff', payload);
      if (res.data?.success !== false) {
        closeAddStaffModal();
        fetchStaff();
      }
    } catch (err) { /* API error toast is shown by the shared axios handler */ }
    finally { setSavingStaff(false); }
  };

  const handleUpdateStaff = async (e) => {
    e.preventDefault();
    try {
      const { salary, basicSalary, allowances, fixedDeductions, ...payload } = editForm;
      await api.patch(`/staff/${editingStaff._id}`, payload);
      setIsEditStaffOpen(false);
      fetchStaff();
    } catch (err) { /* API error toast is shown by the shared axios handler */ }
  };

  const handleStatusToggle = async (s) => {
    const nextStatus = s.status === 'active' ? 'inactive' : 'active';
    try {
      await api.patch(`/staff/${s._id}`, { status: nextStatus });
      fetchStaff();
    } catch (err) { /* API error toast is shown by the shared axios handler */ }
  };

  const openEdit = (s) => {
    setEditingStaff(s);
    setEditForm({
      name:        s.userId?.name || '',
      email:       s.userId?.email || '',
      phone:       s.userId?.phone || '',
      employeeId:  s.employeeId || '',
      designation: s.designation,
      department:  s.department,
      joiningDate: s.joiningDate ? dayjs(s.joiningDate).format('YYYY-MM-DD') : '',
      status:      s.status,
      address:     s.address || '',
      resignationDate: s.resignationDate ? dayjs(s.resignationDate).format('YYYY-MM-DD') : '',
      terminationDate: s.terminationDate ? dayjs(s.terminationDate).format('YYYY-MM-DD') : '',
      terminationReason: s.terminationReason || ''
    });
    setIsEditStaffOpen(true);
  };

  const staffHasShiftConfigured = (userId) => {
    const uid = String(userId?._id || userId || '');
    if (!uid) return false;
    const fromApi = staff.find((entry) => String(entry.userId?._id || entry.userId) === uid)?.shiftConfigured;
    if (typeof fromApi === 'boolean') return fromApi;
    return shifts.some((sh) => (
      String(sh.userId?._id || sh.userId) === uid && sh.status !== 'cancelled'
    ));
  };

  const staffShiftLabels = (userId) => {
    const uid = String(userId?._id || userId || '');
    if (!uid) return [];
    const staffShifts = shifts.filter((sh) => (
      String(sh.userId?._id || sh.userId) === uid
      && sh.status !== 'cancelled'
      && (sh.startTime || sh.endTime)
    ));
    if (!staffShifts.length) return [];
    const groups = new Map();
    staffShifts.forEach((sh) => {
      const range = formatTimeRange12h(sh.startTime, sh.endTime);
      if (!groups.has(range)) groups.set(range, []);
      groups.get(range).push(sh);
    });
    if (groups.size === 1) return [...groups.keys()];
    return [...groups.entries()].map(([range, items]) => {
      const days = [...new Set(items.map((sh) => formatShiftDays(sh)).filter((day) => day && day !== '—'))];
      return days.length ? `${days.join(', ')} · ${range}` : range;
    });
  };

  const staffInvitePending = (profile) => {
    if (typeof profile?.invitePending === 'boolean') return profile.invitePending;
    if (profile?.userId?.lastLogin) return Boolean(profile?.userId?.mustSetPassword);
    return true;
  };

  const staffLoginReady = (profile) => (
    staffHasShiftConfigured(profile?.userId)
    && !staffInvitePending(profile)
    && profile?.userId?.isActive !== false
  );

  const staffClockDefaults = (userId, date = attendanceDate) => {
    const uid = String(userId?._id || userId || '');
    const target = dayjs(date);
    const dayKey = target.format('YYYY-MM-DD');
    const weekday = target.day();
    const staffShifts = shifts.filter((sh) => (
      String(sh.userId?._id || sh.userId) === uid && sh.status !== 'cancelled'
    ));
    const weekdayShift = staffShifts.find((sh) => (
      !sh.isGeneral
      && Array.isArray(sh.weekdays)
      && sh.weekdays.includes(weekday)
    ));
    const legacyDateShift = staffShifts.find((sh) => (
      !sh.isGeneral
      && sh.shiftDate
      && dayjs(sh.shiftDate).format('YYYY-MM-DD') === dayKey
    ));
    const generalShift = staffShifts.find((sh) => sh.isGeneral);
    const shift = weekdayShift || legacyDateShift || generalShift || null;
    return {
      checkInTime: shift?.startTime || '',
      checkOutTime: shift?.endTime || '',
      shiftConfigured: staffShifts.length > 0
    };
  };

  const toggleShiftWeekday = (dayValue) => {
    setShiftForm((prev) => {
      const selected = new Set(prev.weekdays || []);
      if (selected.has(dayValue)) selected.delete(dayValue);
      else selected.add(dayValue);
      return { ...prev, weekdays: [...selected].sort((a, b) => a - b) };
    });
  };

  const remainingGeneralWeekdays = (!shiftForm.isGeneral
    ? ALL_WEEKDAYS.filter((day) => !(shiftForm.weekdays || []).includes(day))
    : []);

  const closeShiftModal = () => {
    setIsAddShiftOpen(false);
    setEditingShift(null);
    setShiftForm({ ...DEFAULT_SHIFT_FORM });
  };

  const openCreateShift = (userId = '') => {
    setEditingShift(null);
    setShiftForm({
      ...DEFAULT_SHIFT_FORM,
      userId: userId || ''
    });
    if (userId) {
      const generalShift = shifts.find((sh) => (
        String(sh.userId?._id || sh.userId) === String(userId)
        && sh.isGeneral
        && sh.status !== 'cancelled'
      ));
      if (generalShift) {
        setShiftForm({
          ...DEFAULT_SHIFT_FORM,
          userId,
          generalStartTime: generalShift.startTime || '',
          generalEndTime: generalShift.endTime || ''
        });
      }
    }
    setIsAddShiftOpen(true);
  };

  const openEditShift = (shift) => {
    const isGeneral = Boolean(shift?.isGeneral)
      || (Array.isArray(shift?.weekdays) && shift.weekdays.length === 7);
    setEditingShift(shift);
    setShiftForm({
      userId: shift?.userId?._id || shift?.userId || '',
      isGeneral,
      weekdays: !isGeneral && Array.isArray(shift?.weekdays) && shift.weekdays.length
        ? [...shift.weekdays]
        : [...DEFAULT_SHIFT_FORM.weekdays],
      startTime: shift?.startTime || '',
      endTime: shift?.endTime || '',
      generalStartTime: '',
      generalEndTime: '',
      notes: shift?.notes || ''
    });
    setIsAddShiftOpen(true);
  };

  const applyStaffToShiftForm = (userId) => {
    const generalShift = shifts.find((sh) => (
      String(sh.userId?._id || sh.userId) === String(userId)
      && sh.isGeneral
      && sh.status !== 'cancelled'
    ));
    setShiftForm((prev) => ({
      ...prev,
      userId,
      generalStartTime: generalShift?.startTime || prev.generalStartTime || '',
      generalEndTime: generalShift?.endTime || prev.generalEndTime || ''
    }));
  };

  const hasJoinedByDate = (profile, date) => {
    if (!profile?.joiningDate) return true;
    return !dayjs(date).isBefore(dayjs(profile.joiningDate), 'day');
  };

  // ── Attendance ──────────────────────────────────────────────────────────────
  const handleMarkAttendance = async (e) => {
    e.preventDefault();
    try {
      const needsClockTimes = !['absent', 'on_leave'].includes(attForm.status);
      const defaults = staffClockDefaults(attForm.userId, attForm.date);
      if (needsClockTimes && !defaults.shiftConfigured) {
        showErr('Assign a shift first. Attendance is available only after the staff is active with a shift.');
        return;
      }
      const payload = {
        ...attForm,
        checkInTime: needsClockTimes
          ? (attForm.checkInTime || defaults.checkInTime || '')
          : '',
        checkOutTime: needsClockTimes
          ? (attForm.checkOutTime || defaults.checkOutTime || '')
          : ''
      };
      await api.post('/staff/attendance', payload, { skipSuccessToast: true });
      setIsAttMarkOpen(false);
      showMsg('Attendance recorded.');
      fetchAttendance(attForm.date);
    } catch (err) { /* API error toast is shown by the shared axios handler */ }
  };

  const handleQuickStatusChange = async (record, newStatus) => {
    try {
      const needsClockTimes = !['absent', 'on_leave'].includes(newStatus);
      const defaults = staffClockDefaults(record.userId);
      if (needsClockTimes && !defaults.shiftConfigured) {
        showErr('Assign a shift first. Attendance is available only after the staff is active with a shift.');
        return;
      }
      if (record._id && !String(record._id).startsWith('virtual-')) {
        const payload = { status: newStatus };
        if (needsClockTimes && !record.checkInTime) {
          // Use shift start — never laptop "now"
          payload.checkInTime = defaults.checkInTime || '';
        }
        // Do not invent checkout from shift end; leave open until punch/admin edit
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
            userId: record.userId?._id || record.userId,
            date: record.date || attendanceDate,
            status: newStatus,
            checkInTime: needsClockTimes ? (defaults.checkInTime || '') : '',
            checkOutTime: ''
          },
          { skipSuccessToast: true }
        );
      }
      fetchAttendance(attendanceDate);
    } catch (err) { /* API error toast is shown by the shared axios handler */ }
  };

  const handleAdminTimeChange = async (record, field, value) => {
    if (!record?._id || record._virtual || String(record._id).startsWith('virtual-')) {
      showErr('Mark attendance status first, then set the clock time.');
      return;
    }
    if (field === 'checkOutTime' && value && !record.checkInTime) {
      showErr('Set clock-in time before clock-out.');
      return;
    }
    try {
      await api.patch(
        `/staff/attendance/${record._id}`,
        { [field]: value },
        { skipSuccessToast: true }
      );
      fetchAttendance(attendanceDate);
    } catch (err) { /* API error toast is shown by the shared axios handler */ }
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
        fetchSalaryHistory();
        fetchSummary(salaryMonth);
      }
    } catch (err) { /* API error toast is shown by the shared axios handler */ }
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

  const isPastAttendanceDate = dayjs(attendanceDate).isBefore(dayjs(), 'day');
  const staffWithAttendance = staff.map((s) => {
    const uid = s.userId?._id;
    const existing = attendanceMap[uid] || null;
    if (existing) return { ...s, attendanceRecord: existing };
    // Past day + shift configured + no punch → show as leave (admin can still edit)
    if (isPastAttendanceDate && staffLoginReady(s) && s.status === 'active') {
      return {
        ...s,
        attendanceRecord: {
          _id: `virtual-leave-${uid}-${attendanceDate}`,
          userId: uid,
          date: attendanceDate,
          checkInTime: '',
          checkOutTime: '',
          workingHours: 0,
          lateMinutes: 0,
          status: 'on_leave',
          notes: 'No check-in recorded',
          _virtual: true
        }
      };
    }
    return { ...s, attendanceRecord: null };
  });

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
            <Button variant="outline" size="sm" icon={Calendar} onClick={() => openCreateShift()}>
              Schedule Shift
            </Button>
          )}
          {activeTab === 'directory' && (
            <Button variant="primary" size="sm" icon={PlusCircle} onClick={openAddStaffModal}>
              Add Employee
            </Button>
          )}
        </div>
      </div>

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
              <PaginatedTable tableClassName="w-full min-w-[980px] text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-slate-400 uppercase font-semibold">
                    <th className="pb-3">Employee</th>
                    <th className="pb-3">ID</th>
                    <th className="pb-3">Department</th>
                    <th className="pb-3">Designation</th>
                    <th className="pb-3">Role</th>
                    <th className="pb-3">Joining Date</th>
                    <th className="pb-3">Monthly Salary</th>
                    <th className="pb-3">Shift</th>
                    <th className="pb-3">Status</th>
                    <th className="pb-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {staff.map((s) => {
                    const shiftReady = staffHasShiftConfigured(s.userId);
                    const needsInvite = staffInvitePending(s);
                    const loginReady = staffLoginReady(s);
                    return (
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
                      <td className="py-3.5 text-slate-600 whitespace-nowrap">
                        {s.joiningDate ? dayjs(s.joiningDate).format('DD MMM YYYY') : '—'}
                      </td>
                      <td className="py-3.5 font-black text-slate-900">
                        {formatCurrency(s.salary)}
                      </td>
                      <td className="py-3.5">
                        {shiftReady ? (
                          <div className="space-y-0.5">
                            {(staffShiftLabels(s.userId).length ? staffShiftLabels(s.userId) : ['—']).map((label) => (
                              <p key={label} className="whitespace-nowrap text-[11px] font-semibold text-emerald-700">
                                {label}
                              </p>
                            ))}
                          </div>
                        ) : (
                          <span className="text-[11px] font-semibold uppercase tracking-wide text-amber-700">
                            Shift not configured
                          </span>
                        )}
                      </td>
                      <td className="py-3.5">
                        {!shiftReady ? (
                          <Badge variant="pending">Shift not configured</Badge>
                        ) : needsInvite ? (
                          <Badge variant="pending">Invite pending</Badge>
                        ) : !loginReady ? (
                          <Badge variant="pending">Inactive</Badge>
                        ) : (
                          <Badge variant={s.status}>{s.status}</Badge>
                        )}
                      </td>
                      <td className="py-3.5 text-right">
                        <div className="flex justify-end gap-2 flex-wrap">
                          {needsInvite && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={async () => {
                                try {
                                  await api.post(`/staff/${s._id}/resend-invite`);
                                  fetchStaff();
                                } catch (err) { /* API error toast is shown by the shared axios handler */ }
                              }}
                            >
                              Send invite again
                            </Button>
                          )}
                          {loginReady && (s.status === 'active' || s.status === 'inactive') && (
                            <Button size="sm" variant="outline" onClick={() => handleStatusToggle(s)}>
                              {s.status === 'active' ? 'Deactivate' : 'Activate'}
                            </Button>
                          )}
                          {!shiftReady && (
                            <Button size="sm" variant="outline" icon={Calendar} onClick={() => {
                              openCreateShift(s.userId?._id || '');
                            }}>
                              Assign Shift
                            </Button>
                          )}
                          <Button size="sm" variant="secondary" icon={Pencil} onClick={() => openEdit(s)}>
                            Edit
                          </Button>
                        </div>
                      </td>
                    </tr>
                    );
                  })}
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
                    const shiftOk = staffHasShiftConfigured(s.userId);
                    const invitePending = staffInvitePending(s);
                    const attendanceReady = staffLoginReady(s);
                    const canEditTimes = Boolean(rec) && !rec._virtual && !['absent', 'on_leave'].includes(rec.status);
                    return (
                      <tr key={s._id} className={`transition-colors ${joined ? 'hover:bg-slate-50' : 'bg-slate-50/70'}`}>
                        <td className="py-3 font-bold text-slate-900">{s.userId?.name}</td>
                        <td className="py-3 capitalize text-slate-600 text-[11px]">
                          {s.department?.replace(/_/g, ' ')}
                        </td>
                        <td className="py-3">
                          {!joined ? (
                            <span className="font-mono text-slate-400">—</span>
                          ) : canEditTimes ? (
                            <div className="w-[9.5rem]" title="Admin can edit clock-in time">
                              <TimePicker
                                value={rec.checkInTime || ''}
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
                            <span className="font-mono text-slate-400">
                              {formatTime12h(rec?.checkInTime)}
                            </span>
                          )}
                        </td>
                        <td className="py-3">
                          {!joined ? (
                            <span className="font-mono text-slate-400">—</span>
                          ) : canEditTimes ? (
                            <div className="w-[9.5rem]" title="Admin can edit clock-out time">
                              <TimePicker
                                value={rec.checkOutTime || ''}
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
                            <span className="font-mono text-slate-400">
                              {formatTime12h(rec?.checkOutTime)}
                            </span>
                          )}
                        </td>
                        <td className="py-3 font-semibold text-slate-700">{joined ? formatWorkingHours(rec) : '—'}</td>
                        <td className="py-3">
                          {!joined ? (
                            <span className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Not joined</span>
                          ) : !shiftOk ? (
                            <span className="text-[11px] font-bold uppercase tracking-wide text-amber-700">Shift not configured</span>
                          ) : invitePending ? (
                            <span className="text-[11px] font-bold uppercase tracking-wide text-amber-700">Invite pending</span>
                          ) : rec ? (
                            <div className="flex flex-col gap-1">
                              <span className={`w-fit text-[11px] font-bold px-2 py-0.5 rounded-full border capitalize ${STATUS_COLORS[rec.status] || ''}`}>
                                {rec.status.replace(/_/g, ' ')}
                              </span>
                              {Number(rec.lateMinutes) >= 1 && (
                                <span className="text-[10px] font-semibold text-amber-700">
                                  Late +{formatLateDuration(rec.lateMinutes)}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-400 italic">Awaiting check-in</span>
                          )}
                        </td>
                        <td className="py-3 text-slate-400 text-[11px]">{joined ? (rec?.notes || '—') : '—'}</td>
                        <td className="py-3 text-right">
                          {joined && attendanceReady ? (
                            <div className="flex justify-end gap-1 flex-wrap">
                              {['present','absent','late','half_day','on_leave'].map((st) => (
                                <button key={st}
                                  type="button"
                                  onClick={() => handleQuickStatusChange(
                                    rec && !rec._virtual
                                      ? rec
                                      : { userId: s.userId?._id, date: attendanceDate },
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
                          ) : joined && invitePending ? (
                            <span className="text-[10px] font-semibold uppercase tracking-wide text-amber-600">Invite pending</span>
                          ) : joined ? (
                            <span className="text-[10px] font-semibold uppercase tracking-wide text-amber-600">Need shift</span>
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
                onChange={(e) => {
                  setSummaryMonth(e.target.value);
                  setExpandedSummaryId(null);
                  fetchSummary(e.target.value);
                }}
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
                <PaginatedTable groupRows tableClassName="w-full min-w-[980px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-slate-400 uppercase font-semibold">
                      <th className="pb-3 w-8" />
                      <th className="pb-3">Employee</th>
                      <th className="pb-3">Dept</th>
                      <th className="pb-3 text-center">Present</th>
                      <th className="pb-3 text-center">Absent</th>
                      <th className="pb-3 text-center">Half</th>
                      <th className="pb-3 text-center">Leave</th>
                      <th className="pb-3 text-center">Late</th>
                      <th className="pb-3 text-right">Gross</th>
                      <th className="pb-3 text-right">Earned</th>
                      <th className="pb-3 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {summary.summary?.map((s) => {
                      const rowId = String(s.userId);
                      const expanded = expandedSummaryId === rowId;
                      return (
                        <React.Fragment key={rowId}>
                          <tr className={`transition-colors ${s.absentDays > 3 ? 'bg-rose-50/40' : ''} ${expanded ? 'bg-[#fbf7f2]' : 'hover:bg-slate-50'}`}>
                            <td className="py-3">
                              <button
                                type="button"
                                aria-expanded={expanded}
                                aria-label={`${expanded ? 'Hide' : 'Show'} salary calculation for ${s.name}`}
                                onClick={() => setExpandedSummaryId(expanded ? null : rowId)}
                                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#e8ddd0] text-[#6b4f3a] hover:bg-white"
                              >
                                <ChevronDown className={`h-4 w-4 transition-transform ${expanded ? 'rotate-180' : ''}`} />
                              </button>
                            </td>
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
                              {formatCurrency(s.grossSalary ?? s.baseSalary ?? 0)}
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
                          {expanded && (
                            <tr className="bg-[#f7f1ea]">
                              <td colSpan={11} className="px-3 py-3">
                                <SalaryCalcAccordion s={s} formatCurrency={formatCurrency} />
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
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
                setAdvanceForm({ staffProfileId: '', amount: '', month: dayjs().format('YYYY-MM'), notes: '' });
                fetchAdvances();
              } catch (err) { /* API error toast is shown by the shared axios handler */ }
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
              <PaginatedTable tableClassName="w-full min-w-[760px] text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-slate-400 uppercase font-semibold">
                    <th className="pb-3">Staff Member</th>
                    <th className="pb-3">Days</th>
                    <th className="pb-3">Hours</th>
                    <th className="pb-3">Status</th>
                    <th className="pb-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {shifts.map((sh) => (
                    <tr key={sh._id} className="hover:bg-slate-50">
                      <td className="py-3 font-semibold text-slate-800">{sh.userId?.name}</td>
                      <td className="py-3 text-slate-600">{formatShiftDays(sh)}</td>
                      <td className="py-3 font-mono font-semibold text-brand-700">{formatTimeRange12h(sh.startTime, sh.endTime)}</td>
                      <td className="py-3"><Badge variant={sh.status}>{sh.status}</Badge></td>
                      <td className="py-3 text-right">
                        <Button size="sm" variant="secondary" icon={Pencil} onClick={() => openEditShift(sh)}>
                          Edit
                        </Button>
                      </td>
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
      <Modal isOpen={isAddStaffOpen} onClose={closeAddStaffModal}
        title="Add Staff Member" subtitle="Provision account and department role">
        <form onSubmit={handleCreateStaff} className="space-y-4" autoComplete="off">
          <Input label="Full Name" required autoComplete="off" value={staffForm.name}
            onChange={(e) => setStaffForm({ ...staffForm, name: e.target.value })} placeholder="Enter full name" />
          <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-2">
            <Input label="Work Email" type="email" required autoComplete="off" value={staffForm.email}
              onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })} placeholder="Enter work email" />
            <PhoneInput label="Phone" required value={staffForm.phone}
              defaultCountry="IN"
              placeholder="Enter phone number"
              onChange={(phone) => setStaffForm({ ...staffForm, phone })} />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Employee ID"
              autoComplete="off"
              value={staffForm.employeeId || nextEmployeeIdFromStaff(staff)}
              disabled
              readOnly
              placeholder="Auto generated"
              helperText="Generated automatically"
            />
            <DatePicker label="Joining Date" required value={staffForm.joiningDate}
              onChange={(e) => setStaffForm({ ...staffForm, joiningDate: e.target.value })} />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select label="Department" required placeholder="Select" value={staffForm.department}
              onChange={(e) => setStaffForm({ ...staffForm, department: e.target.value })}
              options={[{ label: 'Select', value: '' }, ...departmentOptions]} />
            <Select label="System Role" placeholder="Select" value={staffForm.role}
              onChange={(e) => setStaffForm({ ...staffForm, role: e.target.value })}
              options={[
                { label: 'Select', value: '' },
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
          {designationOptions ? (
            <Select label="Designation" required placeholder="Select" value={staffForm.designation}
              onChange={(e) => setStaffForm({ ...staffForm, designation: e.target.value })}
              options={[{ label: 'Select', value: '' }, ...designationOptions]} />
          ) : (
            <Input label="Designation" required autoComplete="off" value={staffForm.designation}
              onChange={(e) => setStaffForm({ ...staffForm, designation: e.target.value })} placeholder="Enter designation" />
          )}
          <p className="text-xs text-slate-500">
            Salary, PF, ESI and bank details are set later under Payroll → Employees.
          </p>
          <div className="flex justify-end gap-3 pt-3">
            <Button variant="secondary" type="button" disabled={savingStaff} onClick={closeAddStaffModal}>Cancel</Button>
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
            <Input label="Employee ID" value={editForm.employeeId || ''} disabled readOnly />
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
          <Input label="Address" value={editForm.address || ''}
            onChange={(e) => setEditForm({ ...editForm, address: e.target.value })} />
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
                  ? (defaults.checkInTime || attForm.checkInTime || '')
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
                    ? (attForm.checkInTime || defaults.checkInTime || '')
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
      <Modal isOpen={isAddShiftOpen} onClose={closeShiftModal} title={editingShift ? 'Edit Work Shift' : 'Schedule Work Shift'}>
        <form onSubmit={async (e) => {
          e.preventDefault();
          try {
            if (!shiftForm.isGeneral && !(shiftForm.weekdays || []).length) {
              showErr('Select at least one weekday for the specific shift.');
              return;
            }
            if (!shiftForm.startTime || !shiftForm.endTime) {
              showErr('Set both start time and end time.');
              return;
            }
            const isEditing = Boolean(editingShift?._id);
            const needsGeneralFill = !isEditing && !shiftForm.isGeneral && remainingGeneralWeekdays.length > 0;
            if (needsGeneralFill && (!shiftForm.generalStartTime || !shiftForm.generalEndTime)) {
              showErr('Set general start/end time for the G weekdays.');
              return;
            }
            const payload = {
              userId: shiftForm.userId,
              isGeneral: Boolean(shiftForm.isGeneral),
              shiftType: 'general',
              startTime: shiftForm.startTime,
              endTime: shiftForm.endTime,
              notes: shiftForm.notes || ''
            };
            if (!payload.isGeneral) {
              payload.weekdays = shiftForm.weekdays;
              if (needsGeneralFill) {
                payload.fillGeneralForRemaining = true;
                payload.generalStartTime = shiftForm.generalStartTime;
                payload.generalEndTime = shiftForm.generalEndTime;
              }
            }
            if (isEditing) {
              await api.patch(`/staff/shifts/${editingShift._id}`, {
                isGeneral: payload.isGeneral,
                startTime: payload.startTime,
                endTime: payload.endTime,
                weekdays: payload.isGeneral ? ALL_WEEKDAYS : payload.weekdays,
                notes: payload.notes
              });
              closeShiftModal();
            } else {
              await api.post('/staff/shifts', payload);
              closeShiftModal();
            }
            await Promise.all([fetchShifts(), fetchStaff()]);
          } catch (err) { /* API error toast is shown by the shared axios handler */ }
        }} className="space-y-4">
          <Select label="Staff Member" required value={shiftForm.userId}
            disabled={Boolean(editingShift)}
            onChange={(e) => applyStaffToShiftForm(e.target.value)}>
            <option value="">-- Choose Employee --</option>
            {staff.map((s) => (
              <option key={s.userId?._id} value={s.userId?._id}>
                {s.userId?.name} ({s.department?.replace(/_/g, ' ')})
              </option>
            ))}
          </Select>
          <Select
            label="Schedule Mode"
            value={shiftForm.isGeneral ? 'general' : 'specific'}
            onChange={(e) => setShiftForm({
              ...shiftForm,
              isGeneral: e.target.value === 'general'
            })}
            options={[
              { label: 'Specific weekdays', value: 'specific' },
              { label: 'General (all days)', value: 'general' }
            ]}
          />
          {shiftForm.isGeneral ? (
            <p className="text-xs text-slate-500 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
              Same start/end time applies every day of the week.
            </p>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                  Weekdays <span className="text-rose-500">*</span>
                </p>
                <p className="text-[10px] text-slate-500">
                  Selected = specific · <span className="font-bold text-amber-700">G</span> = general
                </p>
              </div>
              <div className="grid grid-cols-7 gap-1.5 pt-2">
                {WEEKDAY_OPTIONS.map((day) => {
                  const selected = (shiftForm.weekdays || []).includes(day.value);
                  const isGeneralDay = !selected;
                  return (
                    <button
                      key={day.value}
                      type="button"
                      title={selected ? 'Specific shift day' : 'General shift day — click to make specific'}
                      onClick={() => toggleShiftWeekday(day.value)}
                      className={`relative rounded-lg border px-1 pt-3 pb-2 text-[11px] font-bold transition-all ${
                        selected
                          ? 'border-brand-700 bg-brand-700 text-white shadow-sm'
                          : 'border-amber-300 bg-amber-50 text-amber-900 hover:border-amber-400'
                      }`}
                    >
                      {isGeneralDay && (
                        <span className="absolute -top-2 left-1/2 z-10 -translate-x-1/2 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[9px] font-black text-white shadow-sm ring-2 ring-white">
                          G
                        </span>
                      )}
                      {day.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <TimePicker
              label={shiftForm.isGeneral ? 'Start Time' : 'Specific Start Time'}
              required
              value={shiftForm.startTime}
              placeholder="Set start time"
              onChange={(e) => setShiftForm({ ...shiftForm, startTime: e.target.value })}
            />
            <TimePicker
              label={shiftForm.isGeneral ? 'End Time' : 'Specific End Time'}
              required
              value={shiftForm.endTime}
              placeholder="Set end time"
              onChange={(e) => setShiftForm({ ...shiftForm, endTime: e.target.value })}
            />
          </div>
          {!editingShift && !shiftForm.isGeneral && remainingGeneralWeekdays.length > 0 && (
            <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/60 p-3">
              <div className="flex items-start gap-2">
                <span className="mt-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-500 px-1.5 text-[10px] font-black text-white">
                  G
                </span>
                <div>
                  <p className="text-xs font-bold text-amber-900">General shift for other days</p>
                  <p className="text-[11px] text-amber-800/80">
                    {WEEKDAY_OPTIONS
                      .filter((day) => remainingGeneralWeekdays.includes(day.value))
                      .map((day) => day.label)
                      .join(', ')}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <TimePicker
                  label="General Start Time"
                  required
                  value={shiftForm.generalStartTime}
                  placeholder="Set general start"
                  onChange={(e) => setShiftForm({ ...shiftForm, generalStartTime: e.target.value })}
                />
                <TimePicker
                  label="General End Time"
                  required
                  value={shiftForm.generalEndTime}
                  placeholder="Set general end"
                  onChange={(e) => setShiftForm({ ...shiftForm, generalEndTime: e.target.value })}
                />
              </div>
            </div>
          )}
          <div className="flex justify-end gap-3 pt-3">
            <Button variant="secondary" type="button" onClick={closeShiftModal}>Cancel</Button>
            <Button
              variant="primary"
              type="submit"
              disabled={
                !shiftForm.userId
                || !shiftForm.startTime
                || !shiftForm.endTime
                || (!shiftForm.isGeneral && !(shiftForm.weekdays || []).length)
                || (
                  !editingShift
                  && !shiftForm.isGeneral
                  && remainingGeneralWeekdays.length > 0
                  && (!shiftForm.generalStartTime || !shiftForm.generalEndTime)
                )
              }
            >
              {editingShift ? 'Save Shift' : 'Assign Shift'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
