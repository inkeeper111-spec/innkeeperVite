import React, { useState, useEffect, useMemo } from 'react';
import api, { showApiErrorToast } from '../../api/axios';
import { useCurrency } from '../../hooks/useCurrency';
import { useAuth } from '../../contexts/AuthContext';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { PaginatedTable } from '../../components/ui/PaginatedTable';
import { DataSkeleton } from '../../components/ui/DataSkeleton';
import {
  Wrench,
  PlusCircle,
  CheckCircle2,
  Clock,
  Users,
  DollarSign,
  CalendarClock,
  FileSpreadsheet,
  Eye,
  Download,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  ClipboardList
} from 'lucide-react';
import dayjs from 'dayjs';

const TABS = [
  { id: 'tickets', label: 'Tickets & Workflow', icon: Wrench },
  { id: 'workload', label: 'Technician Workload', icon: Users },
  { id: 'expenses', label: 'Expenses', icon: DollarSign },
  { id: 'preventive', label: 'Preventive Maintenance', icon: CalendarClock },
  { id: 'reports', label: 'Reports', icon: FileSpreadsheet }
];

const CATEGORIES = [
  { value: 'electrical', label: 'Electrical' },
  { value: 'plumbing', label: 'Plumbing' },
  { value: 'air_conditioning', label: 'Air Conditioning' },
  { value: 'furniture', label: 'Furniture' },
  { value: 'electronics', label: 'Electronics' },
  { value: 'painting', label: 'Painting' },
  { value: 'cleaning', label: 'Cleaning' },
  { value: 'general_maintenance', label: 'General Maintenance' }
];

const STATUS_BADGE = {
  open: 'warning',
  assigned: 'info',
  in_progress: 'info',
  waiting_for_parts: 'warning',
  pending_verification: 'warning',
  completed: 'success',
  resolved: 'success',
  closed: 'secondary',
  rejected: 'danger'
};

export const MaintenancePage = () => {
  const { currencySymbol } = useCurrency();
  const { user } = useAuth();
  const isManager = ['super_admin', 'hotel_admin', 'receptionist'].includes(user?.role);
  const isAdmin = ['super_admin', 'hotel_admin'].includes(user?.role);

  const [activeTab, setActiveTab] = useState('tickets');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState('');
  const [actionError, setActionError] = useState('');

  // Data
  const [tickets, setTickets] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [assets, setAssets] = useState([]);
  const [inventoryItems, setInventoryItems] = useState([]);
  const [staff, setStaff] = useState([]);
  const [workload, setWorkload] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [totalExpenditure, setTotalExpenditure] = useState(0);
  const [schedules, setSchedules] = useState([]);

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');

  // Reports
  const [reportType, setReportType] = useState('open');
  const [reportData, setReportData] = useState({ headers: [], rows: [] });

  // Modals
  const [isNewTicketOpen, setIsNewTicketOpen] = useState(false);
  const [ticketFiles, setTicketFiles] = useState([]);
  const [ticketForm, setTicketForm] = useState({
    roomId: '',
    assetId: '',
    issueTitle: '',
    equipmentName: '',
    category: 'general_maintenance',
    issueDescription: '',
    priority: 'medium',
    assignedTechnician: '',
    targetCompletionDate: '',
    estimatedCost: 0,
    takesRoomOutOfService: false,
    roomOutOfOrderReason: '',
    roomOutOfServiceMode: 'out_of_order'
  });

  const [detailData, setDetailData] = useState(null);
  const [isRejectOpen, setIsRejectOpen] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [reassignmentSelections, setReassignmentSelections] = useState({});

  const [workLogModalTicket, setWorkLogModalTicket] = useState(null);
  const [workLogForm, setWorkLogForm] = useState({
    diagnosis: '',
    workPerformed: '',
    labourCharges: 0,
    additionalExpenses: 0,
    timeSpentMinutes: 30,
    completionNotes: '',
    submitForVerification: false
  });
  const [beforeFiles, setBeforeFiles] = useState([]);
  const [afterFiles, setAfterFiles] = useState([]);

  const [expenseModalTicket, setExpenseModalTicket] = useState(null);
  const [expenseForm, setExpenseForm] = useState({
    expenseCategory: 'spare_parts',
    sparePart: '',
    inventoryItemId: '',
    quantity: 1,
    unitPrice: 0,
    labourCost: 0,
    otherExpenses: 0,
    vendorDetails: '',
    notes: ''
  });
  const [invoiceFile, setInvoiceFile] = useState(null);

  const [verifyModalTicket, setVerifyModalTicket] = useState(null);
  const [verifyForm, setVerifyForm] = useState({ approved: true, verificationNotes: '', restoreRoom: true });

  const [reopenModalTicket, setReopenModalTicket] = useState(null);
  const [reopenReason, setReopenReason] = useState('');

  const [isPmModalOpen, setIsPmModalOpen] = useState(false);
  const [pmForm, setPmForm] = useState({
    title: '',
    description: '',
    category: 'air_conditioning',
    assetId: '',
    roomId: '',
    frequencyDays: 90,
    reminderDaysBefore: 3,
    nextDueDate: '',
    assignedTechnician: '',
    priority: 'medium'
  });

  const showSuccess = (msg) => {
    setMessage(msg);
    setTimeout(() => setMessage(''), 4000);
  };

  const fetchMaintenance = async () => {
    try {
      setLoading(true);
      const [tRes, rRes, sRes, aRes, invRes, wlRes, expRes, pmRes] = await Promise.all([
        api.get('/maintenance'),
        api.get('/rooms').catch(() => ({ data: { success: false } })),
        api.get('/staff/assignees?roles=maintenance_staff').catch(() => ({ data: { success: false } })),
        api.get('/assets?limit=200').catch(() => ({ data: { success: false } })),
        api.get('/room-inventory/items?limit=200').catch(() => ({ data: { success: false } })),
        api.get('/maintenance/technicians/workload').catch(() => ({ data: { success: false } })),
        api.get('/maintenance/expenses').catch(() => ({ data: { success: false } })),
        api.get('/maintenance/preventive').catch(() => ({ data: { success: false } }))
      ]);
      if (tRes.data.success) setTickets(tRes.data.data);
      if (rRes.data.success) setRooms(rRes.data.data || []);
      if (sRes.data.success) setStaff(sRes.data.data || []);
      if (aRes.data.success) setAssets(aRes.data.data || []);
      if (invRes.data.success) setInventoryItems(invRes.data.data || []);
      if (wlRes.data.success) setWorkload(wlRes.data.data || []);
      if (expRes.data.success) {
        setExpenses(expRes.data.data || []);
        setTotalExpenditure(expRes.data.totalExpenditure || 0);
      }
      if (pmRes.data.success) setSchedules(pmRes.data.data || []);
    } catch (e) {
      showApiErrorToast(e, 'Failed to load maintenance data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMaintenance();
  }, []);

  const fetchReport = async (type = reportType) => {
    try {
      const res = await api.get(`/maintenance/reports?type=${type}`);
      if (res.data.success) setReportData(res.data.data);
    } catch (err) {
      showApiErrorToast(err, 'Failed to load maintenance report.');
    }
  };

  useEffect(() => {
    if (activeTab === 'reports') fetchReport(reportType);
  }, [activeTab, reportType]);

  const handleExportCsv = async () => {
    try {
      const res = await api.get(`/maintenance/reports?type=${reportType}&format=csv`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `maintenance-${reportType}-report.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      showApiErrorToast(err, 'Failed to export report.');
    }
  };

  const maintenanceStaff = useMemo(
    () => staff.filter((s) => s.userId?.role === 'maintenance_staff' && s.userId?.isActive),
    [staff]
  );

  const filteredTickets = useMemo(() => {
    return tickets.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
      if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${t.ticketNumber} ${t.issueTitle || ''} ${t.issueDescription} ${t.roomNumber || ''} ${t.assetId?.assetCode || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tickets, statusFilter, priorityFilter, categoryFilter, search]);

  const openTicketDetail = async (id) => {
    try {
      const res = await api.get(`/maintenance/${id}`);
      if (res.data.success) setDetailData(res.data.data);
    } catch (err) {
      showApiErrorToast(err, 'Failed to load ticket details.');
    }
  };

  const handleCreateTicket = async (e) => {
    e.preventDefault();
    if (submitting) return;
    try {
      setSubmitting(true);
      const fd = new FormData();
      Object.entries(ticketForm).forEach(([k, v]) => {
        if (v !== '' && v !== null && v !== undefined) fd.append(k, v);
      });
      for (const f of ticketFiles) fd.append('attachments', f);

      const res = await api.post('/maintenance', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      if (res.data.success) {
        setIsNewTicketOpen(false);
        setTicketFiles([]);
        setTicketForm({
          roomId: '',
          assetId: '',
          issueTitle: '',
          equipmentName: '',
          category: 'general_maintenance',
          issueDescription: '',
          priority: 'medium',
          assignedTechnician: '',
          targetCompletionDate: '',
          estimatedCost: 0,
          takesRoomOutOfService: false,
          roomOutOfOrderReason: '',
          roomOutOfServiceMode: 'out_of_order'
        });
        showSuccess('Maintenance ticket created.');
        await fetchMaintenance();
      }
    } catch (err) {
      showApiErrorToast(err, 'Failed to create ticket.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateStatus = async (ticketId, newStatus) => {
    setActionError('');
    try {
      const res = await api.put(`/maintenance/${ticketId}`, { status: newStatus });
      if (res.data.success) {
        showSuccess(`Ticket moved to ${newStatus.replace(/_/g, ' ')}.`);
        await fetchMaintenance();
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to update ticket status.';
      setActionError(msg);
      showApiErrorToast(err, msg);
    }
  };

  const handleAcceptTicket = async (ticketId) => {
    try {
      const res = await api.post(`/maintenance/${ticketId}/accept`);
      showSuccess(res.data.message || 'Ticket accepted.');
      await fetchMaintenance();
    } catch (err) {
      showApiErrorToast(err, 'Failed to accept ticket.');
    }
  };

  const handleRejectTicket = async (e) => {
    e.preventDefault();
    if (!selectedTicket || !rejectionReason.trim()) return;
    try {
      await api.post(`/maintenance/${selectedTicket._id}/reject`, { reason: rejectionReason.trim() });
      setIsRejectOpen(false);
      setRejectionReason('');
      setSelectedTicket(null);
      showSuccess('Ticket rejected.');
      await fetchMaintenance();
    } catch (err) {
      showApiErrorToast(err, 'Failed to reject ticket.');
    }
  };

  const handleReassignTicket = async (ticketId) => {
    const techId = reassignmentSelections[ticketId];
    if (!techId) return;
    try {
      await api.put(`/maintenance/${ticketId}`, { assignedTechnician: techId });
      showSuccess('Technician assigned.');
      await fetchMaintenance();
    } catch (err) {
      showApiErrorToast(err, 'Failed to assign technician.');
    }
  };

  const handleAddWorkLog = async (e) => {
    e.preventDefault();
    if (!workLogModalTicket || submitting) return;
    try {
      setSubmitting(true);
      const fd = new FormData();
      Object.entries(workLogForm).forEach(([k, v]) => fd.append(k, v));
      for (const f of beforeFiles) fd.append('beforeImages', f);
      for (const f of afterFiles) fd.append('afterImages', f);

      await api.post(`/maintenance/${workLogModalTicket._id}/work-logs`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setWorkLogModalTicket(null);
      setBeforeFiles([]);
      setAfterFiles([]);
      setWorkLogForm({ diagnosis: '', workPerformed: '', labourCharges: 0, additionalExpenses: 0, timeSpentMinutes: 30, completionNotes: '', submitForVerification: false });
      showSuccess('Work log recorded.');
      await fetchMaintenance();
    } catch (err) {
      showApiErrorToast(err, 'Failed to save work log.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecordExpense = async (e) => {
    e.preventDefault();
    if (!expenseModalTicket || submitting) return;
    try {
      setSubmitting(true);
      const fd = new FormData();
      Object.entries(expenseForm).forEach(([k, v]) => {
        if (v !== '' && v !== null && v !== undefined) fd.append(k, v);
      });
      if (invoiceFile) fd.append('invoice', invoiceFile);
      await api.post(`/maintenance/${expenseModalTicket._id}/expenses`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setExpenseModalTicket(null);
      setInvoiceFile(null);
      setExpenseForm({ expenseCategory: 'spare_parts', sparePart: '', inventoryItemId: '', quantity: 1, unitPrice: 0, labourCost: 0, otherExpenses: 0, vendorDetails: '', notes: '' });
      showSuccess('Maintenance expense recorded.');
      await fetchMaintenance();
    } catch (err) {
      showApiErrorToast(err, 'Failed to record expense.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyTicket = async (e) => {
    e.preventDefault();
    if (!verifyModalTicket || submitting) return;
    try {
      setSubmitting(true);
      await api.post(`/maintenance/${verifyModalTicket._id}/verify`, verifyForm);
      setVerifyModalTicket(null);
      setVerifyForm({ approved: true, verificationNotes: '', restoreRoom: true });
      showSuccess(verifyForm.approved ? 'Ticket verified and completed.' : 'Ticket reopened to In Progress.');
      await fetchMaintenance();
    } catch (err) {
      showApiErrorToast(err, 'Verification failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReopenTicket = async (e) => {
    e.preventDefault();
    if (!reopenModalTicket || !reopenReason.trim() || submitting) return;
    try {
      setSubmitting(true);
      await api.post(`/maintenance/${reopenModalTicket._id}/reopen`, { reason: reopenReason.trim() });
      setReopenModalTicket(null);
      setReopenReason('');
      showSuccess('Ticket reopened.');
      await fetchMaintenance();
    } catch (err) {
      showApiErrorToast(err, 'Failed to reopen ticket.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreatePm = async (e) => {
    e.preventDefault();
    if (submitting) return;
    try {
      setSubmitting(true);
      await api.post('/maintenance/preventive', pmForm);
      setIsPmModalOpen(false);
      setPmForm({ title: '', description: '', category: 'air_conditioning', assetId: '', roomId: '', frequencyDays: 90, reminderDaysBefore: 3, nextDueDate: '', assignedTechnician: '', priority: 'medium' });
      showSuccess('Preventive maintenance schedule created.');
      await fetchMaintenance();
    } catch (err) {
      showApiErrorToast(err, 'Failed to create preventive schedule.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGeneratePmTicket = async (scheduleId) => {
    try {
      const res = await api.post(`/maintenance/preventive/${scheduleId}/generate-ticket`);
      showSuccess(res.data.message || 'Preventive ticket generated.');
      await fetchMaintenance();
    } catch (err) {
      showApiErrorToast(err, 'Failed to generate ticket.');
    }
  };

  const handleCompletePm = async (scheduleId) => {
    const notes = window.prompt('Enter completion notes for this preventive maintenance:');
    if (notes === null) return;
    try {
      await api.post(`/maintenance/preventive/${scheduleId}/complete`, { notes });
      showSuccess('Preventive maintenance completed and rescheduled.');
      await fetchMaintenance();
    } catch (err) {
      showApiErrorToast(err, 'Failed to log preventive completion.');
    }
  };

  if (loading) return <DataSkeleton rows={6} />;

  const openCount = tickets.filter((t) => !['completed', 'resolved', 'closed', 'rejected'].includes(t.status)).length;
  const pendingVerifyCount = tickets.filter((t) => t.status === 'pending_verification').length;
  const overduePmCount = schedules.filter((s) => s.isOverdue).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-orvelle-primary">Maintenance Management</h1>
          <p className="text-sm text-orvelle-muted">
            Track repair tickets, asset maintenance, technician work logs, spare-part expenses, and preventive schedules.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={fetchMaintenance}>
            <RefreshCw className="mr-1.5 h-4 w-4" /> Refresh
          </Button>
          {isManager && (
            <Button variant="outline" size="sm" onClick={() => setIsPmModalOpen(true)}>
              <CalendarClock className="mr-1.5 h-4 w-4" /> New PM Schedule
            </Button>
          )}
          <Button size="sm" onClick={() => setIsNewTicketOpen(true)}>
            <PlusCircle className="mr-1.5 h-4 w-4" /> New Ticket
          </Button>
        </div>
      </div>

      {message && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" /> {message}
        </div>
      )}
      {actionError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{actionError}</div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card className="p-4">
          <p className="text-xs font-semibold uppercase text-orvelle-muted">Active Tickets</p>
          <p className="mt-1 text-2xl font-bold text-orvelle-primary">{openCount}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-semibold uppercase text-orvelle-muted">Pending Verification</p>
          <p className="mt-1 text-2xl font-bold text-amber-600">{pendingVerifyCount}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-semibold uppercase text-orvelle-muted">Overdue Preventive</p>
          <p className="mt-1 text-2xl font-bold text-rose-600">{overduePmCount}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-semibold uppercase text-orvelle-muted">Total Expenditure</p>
          <p className="mt-1 text-2xl font-bold text-orvelle-primary">{currencySymbol}{Number(totalExpenditure || 0).toLocaleString()}</p>
        </Card>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-orvelle-border pb-2">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors ${
                active
                  ? 'bg-orvelle-primary text-white shadow-sm'
                  : 'text-orvelle-muted hover:bg-orvelle-cream hover:text-orvelle-primary'
              }`}
            >
              <Icon className="h-4 w-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: TICKETS & WORKFLOW */}
      {activeTab === 'tickets' && (
        <Card className="p-4 space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Input placeholder="Search ticket, room, asset..." value={search} onChange={(e) => setSearch(e.target.value)} />
            <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="all">All Statuses</option>
              <option value="open">Open</option>
              <option value="assigned">Assigned</option>
              <option value="in_progress">In Progress</option>
              <option value="waiting_for_parts">Waiting for Parts</option>
              <option value="pending_verification">Pending Verification</option>
              <option value="completed">Completed</option>
              <option value="rejected">Rejected</option>
            </Select>
            <Select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)}>
              <option value="all">All Priorities</option>
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </Select>
            <Select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
              <option value="all">All Categories</option>
              {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
            </Select>
          </div>

          <PaginatedTable
            data={filteredTickets}
            emptyMessage="No maintenance tickets found."
            columns={[
              {
                header: 'Ticket',
                render: (t) => (
                  <div>
                    <div className="font-mono text-xs font-bold text-orvelle-primary">{t.ticketNumber}</div>
                    <div className="text-[11px] text-orvelle-muted">{dayjs(t.createdAt).format('DD MMM YY')}</div>
                  </div>
                )
              },
              {
                header: 'Issue & Asset',
                render: (t) => (
                  <div>
                    <div className="font-semibold text-orvelle-primary">{t.issueTitle || t.issueDescription}</div>
                    <div className="text-xs text-orvelle-muted">
                      {t.roomNumber ? `Room ${t.roomNumber}` : 'General'} {t.assetId ? `· ${t.assetId.assetCode} (${t.assetId.name})` : ''}
                    </div>
                  </div>
                )
              },
              { header: 'Priority', render: (t) => <Badge variant={t.priority}>{t.priority}</Badge> },
              {
                header: 'Status',
                render: (t) => (
                  <div className="space-y-1">
                    <Badge variant={STATUS_BADGE[t.status] || 'secondary'}>{t.status.replace(/_/g, ' ')}</Badge>
                    {t.takesRoomOutOfService && <div className="text-[10px] font-bold text-rose-600">Room OOS</div>}
                  </div>
                )
              },
              {
                header: 'Technician',
                render: (t) => (
                  <div className="text-xs">
                    <div>{t.assignedTechnician?.name || 'Unassigned'}</div>
                    {isManager && !['completed', 'closed', 'resolved'].includes(t.status) && (
                      <div className="mt-1 flex items-center gap-1">
                        <select
                          className="rounded border border-orvelle-border px-1.5 py-0.5 text-[11px]"
                          value={reassignmentSelections[t._id] || ''}
                          onChange={(e) => setReassignmentSelections({ ...reassignmentSelections, [t._id]: e.target.value })}
                        >
                          <option value="">Assign...</option>
                          {maintenanceStaff.map((s) => (
                            <option key={s.userId._id} value={s.userId._id}>{s.userId.name}</option>
                          ))}
                        </select>
                        {reassignmentSelections[t._id] && (
                          <Button size="xs" onClick={() => handleReassignTicket(t._id)}>Go</Button>
                        )}
                      </div>
                    )}
                  </div>
                )
              },
              { header: 'Expense', render: (t) => `${currencySymbol}${Number(t.totalExpense || t.actualCost || 0).toFixed(2)}` },
              {
                header: 'Actions',
                render: (t) => {
                  const isFinal = ['completed', 'closed', 'resolved'].includes(t.status);
                  const isPendingAccept = t.assignedTechnician && t.assignmentStatus === 'pending' && !isFinal && t.status !== 'rejected';
                  return (
                    <div className="flex flex-wrap gap-1">
                      <Button size="xs" variant="outline" onClick={() => openTicketDetail(t._id)} title="View Logs & Expenses">
                        <Eye className="h-3.5 w-3.5" />
                      </Button>
                      {isPendingAccept && (
                        <>
                          <Button size="xs" onClick={() => handleAcceptTicket(t._id)}>Accept</Button>
                          <Button size="xs" variant="outline" onClick={() => { setSelectedTicket(t); setIsRejectOpen(true); }}>Reject</Button>
                        </>
                      )}
                      {!isFinal && t.status !== 'rejected' && (
                        <>
                          {['open', 'assigned'].includes(t.status) && (!isPendingAccept || isManager) && (
                            <Button size="xs" variant="outline" onClick={() => handleUpdateStatus(t._id, 'in_progress')}>Start</Button>
                          )}
                          {t.status === 'in_progress' && (
                            <Button size="xs" variant="outline" onClick={() => handleUpdateStatus(t._id, 'waiting_for_parts')}>Wait Parts</Button>
                          )}
                          <Button size="xs" variant="outline" onClick={() => setWorkLogModalTicket(t)} title="Work Log">
                            <ClipboardList className="mr-1 h-3 w-3" /> Log
                          </Button>
                          <Button size="xs" variant="outline" onClick={() => setExpenseModalTicket(t)} title="Record Expense">
                            <DollarSign className="h-3 w-3" />
                          </Button>
                        </>
                      )}
                      {t.status === 'pending_verification' && isManager && (
                        <Button size="xs" onClick={() => setVerifyModalTicket(t)}>
                          <ShieldCheck className="mr-1 h-3 w-3" /> Verify
                        </Button>
                      )}
                      {isFinal && isAdmin && (
                        <Button size="xs" variant="outline" onClick={() => setReopenModalTicket(t)}>
                          <RotateCcw className="mr-1 h-3 w-3" /> Reopen
                        </Button>
                      )}
                    </div>
                  );
                }
              }
            ]}
          />
        </Card>
      )}

      {/* TAB 2: TECHNICIAN WORKLOAD */}
      {activeTab === 'workload' && (
        <Card className="p-4">
          <PaginatedTable
            data={workload}
            emptyMessage="No active maintenance technicians found."
            columns={[
              { header: 'Technician', render: (w) => <div><div className="font-semibold text-orvelle-primary">{w.name}</div><div className="text-xs text-orvelle-muted">{w.email}</div></div> },
              { header: 'Total Assigned', render: (w) => w.totalAssigned },
              { header: 'Pending', render: (w) => <Badge variant="warning">{w.pending}</Badge> },
              { header: 'In Progress', render: (w) => <Badge variant="info">{w.inProgress}</Badge> },
              { header: 'Completed', render: (w) => <Badge variant="success">{w.completed}</Badge> },
              { header: 'Overdue', render: (w) => <Badge variant={w.overdue > 0 ? 'danger' : 'secondary'}>{w.overdue}</Badge> }
            ]}
          />
        </Card>
      )}

      {/* TAB 3: EXPENSES */}
      {activeTab === 'expenses' && (
        <Card className="p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-orvelle-primary">Maintenance Expenditure Ledger</h3>
            <div className="text-sm font-bold text-orvelle-primary">
              Total: {currencySymbol}{Number(totalExpenditure || 0).toLocaleString()}
            </div>
          </div>
          <PaginatedTable
            data={expenses}
            emptyMessage="No maintenance expenses recorded yet."
            columns={[
              { header: 'Date', render: (e) => dayjs(e.expenseDate).format('DD MMM YY') },
              { header: 'Ticket', render: (e) => e.ticketId?.ticketNumber || '-' },
              { header: 'Room / Asset', render: (e) => `${e.roomId ? `Room ${e.roomId.roomNumber}` : '-'} ${e.assetId ? `· ${e.assetId.assetCode}` : ''}` },
              { header: 'Spare Part', render: (e) => e.sparePart || e.expenseCategory.replace(/_/g, ' ') },
              { header: 'Qty × Price', render: (e) => `${e.quantity} × ${currencySymbol}${e.unitPrice}` },
              { header: 'Labour + Other', render: (e) => `${currencySymbol}${e.labourCost} + ${currencySymbol}${e.otherExpenses}` },
              { header: 'Total', render: (e) => <strong>{currencySymbol}{Number(e.totalExpense || 0).toFixed(2)}</strong> },
              { header: 'Vendor', render: (e) => e.vendorDetails || '-' }
            ]}
          />
        </Card>
      )}

      {/* TAB 4: PREVENTIVE MAINTENANCE */}
      {activeTab === 'preventive' && (
        <Card className="p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-orvelle-primary">Preventive Maintenance Schedules</h3>
            {isManager && (
              <Button size="sm" onClick={() => setIsPmModalOpen(true)}>
                <PlusCircle className="mr-1.5 h-4 w-4" /> Add Schedule
              </Button>
            )}
          </div>
          <PaginatedTable
            data={schedules}
            emptyMessage="No preventive maintenance schedules configured."
            columns={[
              { header: 'Schedule', render: (s) => <div><div className="font-semibold text-orvelle-primary">{s.title}</div><div className="text-xs text-orvelle-muted">{s.category.replace(/_/g, ' ')}</div></div> },
              { header: 'Room / Asset', render: (s) => `${s.roomId ? `Room ${s.roomId.roomNumber}` : 'Property-wide'} ${s.assetId ? `· ${s.assetId.assetCode}` : ''}` },
              { header: 'Frequency', render: (s) => `Every ${s.frequencyDays} days` },
              { header: 'Next Due', render: (s) => dayjs(s.nextDueDate).format('DD MMM YYYY') },
              {
                header: 'Status',
                render: (s) => (
                  <Badge variant={s.isOverdue ? 'danger' : s.isDueSoon ? 'warning' : 'success'}>
                    {s.isOverdue ? 'Overdue' : s.isDueSoon ? `Due in ${s.daysUntilDue}d` : 'Scheduled'}
                  </Badge>
                )
              },
              { header: 'Completions', render: (s) => s.completedHistory?.length || 0 },
              {
                header: 'Actions',
                render: (s) => (
                  <div className="flex gap-1.5">
                    {isManager && <Button size="xs" variant="outline" onClick={() => handleGeneratePmTicket(s._id)}>Generate Ticket</Button>}
                    <Button size="xs" onClick={() => handleCompletePm(s._id)}>Mark Completed</Button>
                  </div>
                )
              }
            ]}
          />
        </Card>
      )}

      {/* TAB 5: REPORTS */}
      {activeTab === 'reports' && (
        <Card className="p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              <Select value={reportType} onChange={(e) => setReportType(e.target.value)} className="w-60">
                <option value="open">Open Maintenance Requests</option>
                <option value="completed">Completed Maintenance Requests</option>
                <option value="overdue">Overdue Maintenance</option>
                <option value="technician_performance">Technician Performance</option>
                <option value="asset_history">Asset Maintenance History</option>
                <option value="room_history">Room-Wise Maintenance History</option>
                <option value="expenditure">Maintenance Expenditure Report</option>
                <option value="preventive_schedule">Preventive Maintenance Schedule</option>
              </Select>
              <Button size="sm" variant="outline" onClick={() => fetchReport(reportType)}>Run</Button>
            </div>
            <Button size="sm" onClick={handleExportCsv}>
              <Download className="mr-1.5 h-4 w-4" /> Export CSV
            </Button>
          </div>
          <div className="overflow-x-auto rounded-lg border border-orvelle-border">
            <table className="w-full text-left text-xs">
              <thead className="bg-orvelle-ivory text-orvelle-muted">
                <tr>{(reportData.headers || []).map((h, i) => <th key={i} className="px-3 py-2 font-semibold">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-orvelle-border/50">
                {(reportData.rows || []).length === 0 ? (
                  <tr><td colSpan={Math.max(1, reportData.headers?.length || 1)} className="px-3 py-6 text-center text-orvelle-muted">No report data.</td></tr>
                ) : (
                  reportData.rows.map((row, idx) => (
                    <tr key={idx}>
                      {Object.values(row).map((v, cIdx) => <td key={cIdx} className="px-3 py-2 whitespace-nowrap">{String(v ?? '-')}</td>)}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* MODAL: NEW MAINTENANCE TICKET */}
      <Modal isOpen={isNewTicketOpen} onClose={() => setIsNewTicketOpen(false)} title="Create Maintenance Request" maxWidth="max-w-2xl">
        <form onSubmit={handleCreateTicket} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input label="Issue Title *" required value={ticketForm.issueTitle} onChange={(e) => setTicketForm({ ...ticketForm, issueTitle: e.target.value })} placeholder="e.g., AC compressor failure" />
            <Select label="Category *" value={ticketForm.category} onChange={(e) => setTicketForm({ ...ticketForm, category: e.target.value })}>
              {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
            </Select>
            <Select label="Room (Optional)" value={ticketForm.roomId} onChange={(e) => setTicketForm({ ...ticketForm, roomId: e.target.value })}>
              <option value="">General / Non-Room</option>
              {rooms.map((r) => <option key={r._id} value={r._id}>Room {r.roomNumber} (Floor {r.floor})</option>)}
            </Select>
            <Select label="Linked Asset (Optional)" value={ticketForm.assetId} onChange={(e) => setTicketForm({ ...ticketForm, assetId: e.target.value })}>
              <option value="">No specific asset</option>
              {assets.map((a) => <option key={a._id} value={a._id}>{a.assetCode} — {a.name}</option>)}
            </Select>
            <Select label="Priority" value={ticketForm.priority} onChange={(e) => setTicketForm({ ...ticketForm, priority: e.target.value })}>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </Select>
            <Input label="Target Completion Date" type="date" value={ticketForm.targetCompletionDate} onChange={(e) => setTicketForm({ ...ticketForm, targetCompletionDate: e.target.value })} />
            {isManager && (
              <Select label="Assign Technician" value={ticketForm.assignedTechnician} onChange={(e) => setTicketForm({ ...ticketForm, assignedTechnician: e.target.value })}>
                <option value="">Unassigned</option>
                {maintenanceStaff.map((s) => <option key={s.userId._id} value={s.userId._id}>{s.userId.name}</option>)}
              </Select>
            )}
            <Input label={`Estimated Cost (${currencySymbol})`} type="number" min="0" value={ticketForm.estimatedCost} onChange={(e) => setTicketForm({ ...ticketForm, estimatedCost: e.target.value })} />
          </div>

          <Input label="Issue Description *" required value={ticketForm.issueDescription} onChange={(e) => setTicketForm({ ...ticketForm, issueDescription: e.target.value })} placeholder="Describe the issue in detail" />

          {isManager && ticketForm.roomId && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 space-y-2">
              <label className="flex items-center gap-2 text-xs font-semibold text-amber-900">
                <input type="checkbox" checked={ticketForm.takesRoomOutOfService} onChange={(e) => setTicketForm({ ...ticketForm, takesRoomOutOfService: e.target.checked })} />
                Mark Room Out of Order / Out of Service (checked against active reservations)
              </label>
              {ticketForm.takesRoomOutOfService && (
                <Input label="Out of Order Reason" value={ticketForm.roomOutOfOrderReason} onChange={(e) => setTicketForm({ ...ticketForm, roomOutOfOrderReason: e.target.value })} placeholder="Reason for blocking room availability" />
              )}
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold text-orvelle-muted">Image Attachments</label>
            <input type="file" multiple accept="image/*,application/pdf" onChange={(e) => setTicketFiles(Array.from(e.target.files || []))} className="block w-full text-xs" />
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setIsNewTicketOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={submitting}>{submitting ? 'Creating...' : 'Create Ticket'}</Button>
          </div>
        </form>
      </Modal>

      {/* MODAL: WORK LOG */}
      <Modal isOpen={Boolean(workLogModalTicket)} onClose={() => setWorkLogModalTicket(null)} title={`Work Log — ${workLogModalTicket?.ticketNumber || ''}`} maxWidth="max-w-2xl">
        <form onSubmit={handleAddWorkLog} className="space-y-4">
          <Input label="Initial Diagnosis" value={workLogForm.diagnosis} onChange={(e) => setWorkLogForm({ ...workLogForm, diagnosis: e.target.value })} />
          <Input label="Work Performed *" required value={workLogForm.workPerformed} onChange={(e) => setWorkLogForm({ ...workLogForm, workPerformed: e.target.value })} />
          <div className="grid grid-cols-3 gap-3">
            <Input label={`Labour (${currencySymbol})`} type="number" min="0" value={workLogForm.labourCharges} onChange={(e) => setWorkLogForm({ ...workLogForm, labourCharges: e.target.value })} />
            <Input label={`Additional (${currencySymbol})`} type="number" min="0" value={workLogForm.additionalExpenses} onChange={(e) => setWorkLogForm({ ...workLogForm, additionalExpenses: e.target.value })} />
            <Input label="Time Spent (mins)" type="number" min="0" value={workLogForm.timeSpentMinutes} onChange={(e) => setWorkLogForm({ ...workLogForm, timeSpentMinutes: e.target.value })} />
          </div>
          <Input label="Completion Notes" value={workLogForm.completionNotes} onChange={(e) => setWorkLogForm({ ...workLogForm, completionNotes: e.target.value })} />
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="mb-1 block font-semibold text-orvelle-muted">Before Images</label>
              <input type="file" multiple accept="image/*" onChange={(e) => setBeforeFiles(Array.from(e.target.files || []))} />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-orvelle-muted">After Images</label>
              <input type="file" multiple accept="image/*" onChange={(e) => setAfterFiles(Array.from(e.target.files || []))} />
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold text-orvelle-primary">
            <input type="checkbox" checked={workLogForm.submitForVerification} onChange={(e) => setWorkLogForm({ ...workLogForm, submitForVerification: e.target.checked })} />
            Submit ticket for Supervisor Verification (Pending Verification)
          </label>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setWorkLogModalTicket(null)}>Cancel</Button>
            <Button type="submit" disabled={submitting}>Save Work Log</Button>
          </div>
        </form>
      </Modal>

      {/* MODAL: RECORD EXPENSE (WITH SPARE PART INVENTORY DEDUCTION) */}
      <Modal isOpen={Boolean(expenseModalTicket)} onClose={() => setExpenseModalTicket(null)} title={`Record Expense — ${expenseModalTicket?.ticketNumber || ''}`}>
        <form onSubmit={handleRecordExpense} className="space-y-4">
          <Select label="Expense Category" value={expenseForm.expenseCategory} onChange={(e) => setExpenseForm({ ...expenseForm, expenseCategory: e.target.value })}>
            <option value="spare_parts">Spare Parts</option>
            <option value="labour">Labour</option>
            <option value="vendor_service">Vendor Service</option>
            <option value="consumables">Consumables</option>
            <option value="other">Other</option>
          </Select>
          <Select
            label="Source Spare Part from Room Inventory (Auto-deducts Stock)"
            value={expenseForm.inventoryItemId}
            onChange={(e) => {
              const item = inventoryItems.find((i) => i._id === e.target.value);
              setExpenseForm({
                ...expenseForm,
                inventoryItemId: e.target.value,
                sparePart: item ? item.itemName : expenseForm.sparePart,
                unitPrice: item ? item.unitPurchasePrice : expenseForm.unitPrice
              });
            }}
          >
            <option value="">External / Not from inventory</option>
            {inventoryItems.map((i) => <option key={i._id} value={i._id}>{i.itemName} ({i.itemCode}) — Stock: {i.currentStock}</option>)}
          </Select>
          <Input label="Spare Part / Description" value={expenseForm.sparePart} onChange={(e) => setExpenseForm({ ...expenseForm, sparePart: e.target.value })} />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Quantity" type="number" min="0" value={expenseForm.quantity} onChange={(e) => setExpenseForm({ ...expenseForm, quantity: e.target.value })} />
            <Input label={`Unit Price (${currencySymbol})`} type="number" min="0" step="0.01" value={expenseForm.unitPrice} onChange={(e) => setExpenseForm({ ...expenseForm, unitPrice: e.target.value })} />
            <Input label={`Labour Cost (${currencySymbol})`} type="number" min="0" step="0.01" value={expenseForm.labourCost} onChange={(e) => setExpenseForm({ ...expenseForm, labourCost: e.target.value })} />
            <Input label={`Other Expenses (${currencySymbol})`} type="number" min="0" step="0.01" value={expenseForm.otherExpenses} onChange={(e) => setExpenseForm({ ...expenseForm, otherExpenses: e.target.value })} />
          </div>
          <Input label="Vendor Details" value={expenseForm.vendorDetails} onChange={(e) => setExpenseForm({ ...expenseForm, vendorDetails: e.target.value })} />
          <div>
            <label className="mb-1 block text-xs font-semibold text-orvelle-muted">Invoice Attachment</label>
            <input type="file" accept="image/*,application/pdf" onChange={(e) => setInvoiceFile(e.target.files?.[0] || null)} className="text-xs" />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setExpenseModalTicket(null)}>Cancel</Button>
            <Button type="submit" disabled={submitting}>Save Expense</Button>
          </div>
        </form>
      </Modal>

      {/* MODAL: VERIFY COMPLETION */}
      <Modal isOpen={Boolean(verifyModalTicket)} onClose={() => setVerifyModalTicket(null)} title={`Verify Completion — ${verifyModalTicket?.ticketNumber || ''}`}>
        <form onSubmit={handleVerifyTicket} className="space-y-4">
          <Select label="Verification Decision" value={verifyForm.approved ? 'approve' : 'reject'} onChange={(e) => setVerifyForm({ ...verifyForm, approved: e.target.value === 'approve' })}>
            <option value="approve">Approve & Complete Ticket</option>
            <option value="reject">Verification Failed — Reopen to In Progress</option>
          </Select>
          <Input
            label={verifyForm.approved ? 'Verification Notes' : 'Failure Reason (Required) *'}
            required={!verifyForm.approved}
            value={verifyForm.verificationNotes}
            onChange={(e) => setVerifyForm({ ...verifyForm, verificationNotes: e.target.value })}
          />
          {verifyForm.approved && verifyModalTicket?.takesRoomOutOfService && (
            <label className="flex items-center gap-2 text-xs font-semibold text-orvelle-primary">
              <input type="checkbox" checked={verifyForm.restoreRoom} onChange={(e) => setVerifyForm({ ...verifyForm, restoreRoom: e.target.checked })} />
              Restore room availability (checked against active reservations)
            </label>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setVerifyModalTicket(null)}>Cancel</Button>
            <Button type="submit" disabled={submitting}>Submit Verification</Button>
          </div>
        </form>
      </Modal>

      {/* MODAL: REOPEN COMPLETED TICKET */}
      <Modal isOpen={Boolean(reopenModalTicket)} onClose={() => setReopenModalTicket(null)} title={`Reopen Ticket — ${reopenModalTicket?.ticketNumber || ''}`}>
        <form onSubmit={handleReopenTicket} className="space-y-4">
          <Input label="Reopen Reason *" required value={reopenReason} onChange={(e) => setReopenReason(e.target.value)} placeholder="Explain why this completed ticket is being reopened" />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setReopenModalTicket(null)}>Cancel</Button>
            <Button type="submit" disabled={submitting}>Reopen Ticket</Button>
          </div>
        </form>
      </Modal>

      {/* MODAL: REJECT ASSIGNMENT */}
      <Modal isOpen={isRejectOpen} onClose={() => setIsRejectOpen(false)} title="Reject Maintenance Assignment">
        <form onSubmit={handleRejectTicket} className="space-y-4">
          <Input label="Rejection Reason *" required value={rejectionReason} onChange={(e) => setRejectionReason(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setIsRejectOpen(false)}>Cancel</Button>
            <Button type="submit">Reject Assignment</Button>
          </div>
        </form>
      </Modal>

      {/* MODAL: NEW PREVENTIVE MAINTENANCE SCHEDULE */}
      <Modal isOpen={isPmModalOpen} onClose={() => setIsPmModalOpen(false)} title="Create Preventive Maintenance Schedule" maxWidth="max-w-xl">
        <form onSubmit={handleCreatePm} className="space-y-4">
          <Input label="Title *" required value={pmForm.title} onChange={(e) => setPmForm({ ...pmForm, title: e.target.value })} placeholder="e.g., AC Servicing Every 90 Days" />
          <div className="grid grid-cols-2 gap-3">
            <Select label="Category" value={pmForm.category} onChange={(e) => setPmForm({ ...pmForm, category: e.target.value })}>
              {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
              <option value="fire_safety">Fire Safety</option>
              <option value="generator">Generator</option>
            </Select>
            <Input label="Frequency (Days) *" type="number" min="1" required value={pmForm.frequencyDays} onChange={(e) => setPmForm({ ...pmForm, frequencyDays: e.target.value })} />
            <Select label="Room (Optional)" value={pmForm.roomId} onChange={(e) => setPmForm({ ...pmForm, roomId: e.target.value })}>
              <option value="">Property-wide</option>
              {rooms.map((r) => <option key={r._id} value={r._id}>Room {r.roomNumber}</option>)}
            </Select>
            <Select label="Asset (Optional)" value={pmForm.assetId} onChange={(e) => setPmForm({ ...pmForm, assetId: e.target.value })}>
              <option value="">None</option>
              {assets.map((a) => <option key={a._id} value={a._id}>{a.assetCode} — {a.name}</option>)}
            </Select>
            <Input label="Next Due Date" type="date" value={pmForm.nextDueDate} onChange={(e) => setPmForm({ ...pmForm, nextDueDate: e.target.value })} />
            <Select label="Assigned Technician" value={pmForm.assignedTechnician} onChange={(e) => setPmForm({ ...pmForm, assignedTechnician: e.target.value })}>
              <option value="">Unassigned</option>
              {maintenanceStaff.map((s) => <option key={s.userId._id} value={s.userId._id}>{s.userId.name}</option>)}
            </Select>
          </div>
          <Input label="Description" value={pmForm.description} onChange={(e) => setPmForm({ ...pmForm, description: e.target.value })} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setIsPmModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={submitting}>Save Schedule</Button>
          </div>
        </form>
      </Modal>

      {/* MODAL: TICKET DETAIL & LOGS TIMELINE */}
      <Modal isOpen={Boolean(detailData)} onClose={() => setDetailData(null)} title={detailData ? `${detailData.ticket.ticketNumber} — ${detailData.ticket.issueTitle || detailData.ticket.category}` : ''} maxWidth="max-w-3xl">
        {detailData && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 rounded-xl bg-orvelle-ivory p-4 sm:grid-cols-3">
              <div><span className="text-orvelle-muted">Status:</span> <strong className="capitalize">{detailData.ticket.status.replace(/_/g, ' ')}</strong></div>
              <div><span className="text-orvelle-muted">Priority:</span> <strong className="capitalize">{detailData.ticket.priority}</strong></div>
              <div><span className="text-orvelle-muted">Room:</span> <strong>{detailData.ticket.roomNumber || 'General'}</strong></div>
              <div><span className="text-orvelle-muted">Asset:</span> <strong>{detailData.ticket.assetId ? `${detailData.ticket.assetId.assetCode} (${detailData.ticket.assetId.name})` : 'None'}</strong></div>
              <div><span className="text-orvelle-muted">Total Expense:</span> <strong>{currencySymbol}{detailData.ticket.totalExpense || 0}</strong></div>
              <div><span className="text-orvelle-muted">Reopen Count:</span> <strong>{detailData.ticket.reopenCount || 0}</strong></div>
            </div>

            <div>
              <h4 className="mb-2 font-bold uppercase text-orvelle-muted">Maintenance Status & Work Logs ({detailData.logs.length})</h4>
              <div className="max-h-60 overflow-y-auto divide-y divide-orvelle-border/50 rounded-lg border border-orvelle-border">
                {detailData.logs.map((l) => (
                  <div key={l._id} className="p-3 space-y-1">
                    <div className="flex justify-between">
                      <strong className="capitalize text-orvelle-primary">{l.action.replace(/_/g, ' ')} {l.newStatus ? `(${l.newStatus.replace(/_/g, ' ')})` : ''}</strong>
                      <span className="text-orvelle-muted">{dayjs(l.createdAt).format('DD MMM YY h:mm A')} · {l.performedBy?.name || ''}</span>
                    </div>
                    {l.diagnosis && <div><strong>Diagnosis:</strong> {l.diagnosis}</div>}
                    {l.workPerformed && <div><strong>Work:</strong> {l.workPerformed}</div>}
                    {l.notes && <div className="text-orvelle-muted">{l.notes}</div>}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default MaintenancePage;
