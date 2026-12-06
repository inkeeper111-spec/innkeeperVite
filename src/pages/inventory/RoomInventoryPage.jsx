import React, { useState, useEffect, useMemo } from 'react';
import api, { showApiErrorToast } from '../../api/axios';
import { useAuth } from '../../contexts/AuthContext';
import { useCurrency } from '../../hooks/useCurrency';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { PaginatedTable } from '../../components/ui/PaginatedTable';
import { DataSkeleton } from '../../components/ui/DataSkeleton';
import {
  Boxes,
  PlusCircle,
  Layers,
  BedDouble,
  History,
  AlertTriangle,
  FileSpreadsheet,
  RefreshCw,
  Download,
  Edit3,
  Trash2,
  CheckCircle2,
  ArrowLeftRight,
  PackagePlus
} from 'lucide-react';
import dayjs from 'dayjs';

const STANDARD_UNITS = ['Pieces', 'Kilograms', 'Grams', 'Litres', 'Millilitres', 'Packs', 'Boxes', 'Bottles'];

const TABS = [
  { id: 'rooms', label: 'Room Allocations', icon: BedDouble },
  { id: 'master', label: 'Inventory Master', icon: Boxes },
  { id: 'templates', label: 'Room Templates', icon: Layers },
  { id: 'transactions', label: 'Transactions', icon: History },
  { id: 'alerts', label: 'Alerts & Reports', icon: AlertTriangle }
];

const TX_TYPE_LABELS = {
  initial_allocation: 'Initial Allocation',
  stock_replenishment: 'Replenishment',
  consumption: 'Consumption',
  damage: 'Damage',
  missing: 'Missing',
  return: 'Return to Store',
  adjustment: 'Adjustment',
  transfer: 'Room Transfer',
  maintenance_spare_part: 'Maintenance Spare Part'
};

export const RoomInventoryPage = () => {
  const { user } = useAuth();
  const { currencySymbol } = useCurrency();
  const isAdmin = ['super_admin', 'hotel_admin'].includes(user?.role);

  const [activeTab, setActiveTab] = useState('rooms');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState('');

  // Core data
  const [categories, setCategories] = useState([]);
  const [items, setItems] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [allocations, setAllocations] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [roomTypes, setRoomTypes] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [alertsData, setAlertsData] = useState({ summary: {}, alerts: [] });

  // Filters
  const [search, setSearch] = useState('');
  const [filterFloor, setFilterFloor] = useState('all');
  const [filterRoom, setFilterRoom] = useState('all');
  const [filterCategory, setFilterCategory] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [txTypeFilter, setTxTypeFilter] = useState('all');

  // Report state
  const [reportType, setReportType] = useState('room_wise');
  const [reportData, setReportData] = useState({ headers: [], rows: [] });
  const [reportStart, setReportStart] = useState('');
  const [reportEnd, setReportEnd] = useState('');

  // Modals
  const [isItemModalOpen, setIsItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [itemForm, setItemForm] = useState({
    itemName: '',
    categoryId: '',
    description: '',
    baseUnit: 'Pieces',
    purchaseUnit: 'Pieces',
    unitConversion: 1,
    currentStock: 0,
    minStockLevel: 10,
    reorderLevel: 15,
    maxStockLevel: '',
    unitPurchasePrice: 0,
    supplier: '',
    isActive: true
  });

  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [categoryForm, setCategoryForm] = useState({ name: '', description: '' });

  const [stockInModalItem, setStockInModalItem] = useState(null);
  const [stockInForm, setStockInForm] = useState({ quantity: 1, unitMode: 'purchase', reason: 'Supplier delivery' });

  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);
  const [templateForm, setTemplateForm] = useState({
    roomTypeId: '',
    name: '',
    description: '',
    changeNotes: '',
    items: [{ itemId: '', standardQuantity: 2 }]
  });

  const [applyModalTemplate, setApplyModalTemplate] = useState(null);
  const [selectedRoomIds, setSelectedRoomIds] = useState([]);
  const [overwriteConflict, setOverwriteConflict] = useState(null);

  const [isTxModalOpen, setIsTxModalOpen] = useState(false);
  const [txForm, setTxForm] = useState({
    roomId: '',
    itemId: '',
    transactionType: 'initial_allocation',
    quantity: 1,
    standardQuantity: '',
    targetRoomId: '',
    reason: '',
    deductCentralStock: false
  });

  const showSuccess = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 4000);
  };

  const fetchAll = async () => {
    try {
      setLoading(true);
      const [catRes, itemRes, tplRes, allocRes, rtRes, txRes, alertRes] = await Promise.all([
        api.get('/room-inventory/categories?includeInactive=true'),
        api.get('/room-inventory/items?limit=200'),
        api.get('/room-inventory/templates'),
        api.get('/room-inventory/rooms'),
        api.get('/room-types'),
        api.get('/room-inventory/transactions?limit=200'),
        api.get('/room-inventory/alerts')
      ]);
      if (catRes.data.success) setCategories(catRes.data.data);
      if (itemRes.data.success) setItems(itemRes.data.data);
      if (tplRes.data.success) setTemplates(tplRes.data.data);
      if (allocRes.data.success) {
        setAllocations(allocRes.data.data);
        setRooms(allocRes.data.rooms || []);
      }
      if (rtRes.data.success) setRoomTypes(rtRes.data.data || []);
      if (txRes.data.success) setTransactions(txRes.data.data);
      if (alertRes.data.success) setAlertsData(alertRes.data.data);
    } catch (err) {
      showApiErrorToast(err, 'Failed to load room inventory data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const fetchReport = async (type = reportType) => {
    try {
      const params = new URLSearchParams({ type });
      if (filterFloor !== 'all') params.set('floor', filterFloor);
      if (filterRoom !== 'all') params.set('roomId', filterRoom);
      if (filterCategory !== 'all') params.set('categoryId', filterCategory);
      if (reportStart) params.set('startDate', reportStart);
      if (reportEnd) params.set('endDate', reportEnd);
      const res = await api.get(`/room-inventory/reports?${params.toString()}`);
      if (res.data.success) setReportData(res.data.data);
    } catch (err) {
      showApiErrorToast(err, 'Failed to load report.');
    }
  };

  useEffect(() => {
    if (activeTab === 'alerts') fetchReport(reportType);
  }, [activeTab, reportType]);

  const handleExportCsv = async () => {
    try {
      const params = new URLSearchParams({ type: reportType, format: 'csv' });
      if (filterFloor !== 'all') params.set('floor', filterFloor);
      if (filterRoom !== 'all') params.set('roomId', filterRoom);
      if (filterCategory !== 'all') params.set('categoryId', filterCategory);
      if (reportStart) params.set('startDate', reportStart);
      if (reportEnd) params.set('endDate', reportEnd);
      const res = await api.get(`/room-inventory/reports?${params.toString()}`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `room-inventory-${reportType}-report.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      showApiErrorToast(err, 'Export failed.');
    }
  };

  const floors = useMemo(() => {
    const set = new Set(rooms.map((r) => String(r.floor || '1')));
    return [...set].sort();
  }, [rooms]);

  const filteredAllocations = useMemo(() => {
    return allocations.filter((a) => {
      if (filterFloor !== 'all' && String(a.roomId?.floor) !== filterFloor) return false;
      if (filterRoom !== 'all' && String(a.roomId?._id) !== filterRoom) return false;
      if (filterCategory !== 'all' && String(a.itemId?.categoryId) !== filterCategory) return false;
      if (filterStatus !== 'all' && a.inventoryStatus !== filterStatus) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const matchRoom = String(a.roomId?.roomNumber || '').toLowerCase().includes(q);
        const matchItem = String(a.itemId?.itemName || '').toLowerCase().includes(q);
        const matchCode = String(a.itemId?.itemCode || '').toLowerCase().includes(q);
        if (!matchRoom && !matchItem && !matchCode) return false;
      }
      return true;
    });
  }, [allocations, filterFloor, filterRoom, filterCategory, filterStatus, search]);

  const filteredItems = useMemo(() => {
    return items.filter((i) => {
      if (filterCategory !== 'all' && String(i.categoryId?._id || i.categoryId) !== filterCategory) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        if (!i.itemName.toLowerCase().includes(q) && !i.itemCode.toLowerCase().includes(q) && !(i.supplier || '').toLowerCase().includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [items, filterCategory, search]);

  const filteredTransactions = useMemo(() => {
    return transactions.filter((t) => {
      if (filterRoom !== 'all' && String(t.roomId?._id) !== filterRoom) return false;
      if (txTypeFilter !== 'all' && t.transactionType !== txTypeFilter) return false;
      return true;
    });
  }, [transactions, filterRoom, txTypeFilter]);

  // Handlers
  const openCreateItem = () => {
    setEditingItem(null);
    setItemForm({
      itemName: '',
      categoryId: categories[0]?._id || '',
      description: '',
      baseUnit: 'Pieces',
      purchaseUnit: 'Pieces',
      unitConversion: 1,
      currentStock: 0,
      minStockLevel: 10,
      reorderLevel: 15,
      maxStockLevel: '',
      unitPurchasePrice: 0,
      supplier: '',
      isActive: true
    });
    setIsItemModalOpen(true);
  };

  const openEditItem = (item) => {
    setEditingItem(item);
    setItemForm({
      itemName: item.itemName,
      categoryId: item.categoryId?._id || item.categoryId || '',
      description: item.description || '',
      baseUnit: item.baseUnit,
      purchaseUnit: item.purchaseUnit,
      unitConversion: item.unitConversion,
      currentStock: item.currentStock,
      minStockLevel: item.minStockLevel,
      reorderLevel: item.reorderLevel,
      maxStockLevel: item.maxStockLevel ?? '',
      unitPurchasePrice: item.unitPurchasePrice,
      supplier: item.supplier || '',
      isActive: item.isActive
    });
    setIsItemModalOpen(true);
  };

  const handleSaveItem = async (e) => {
    e.preventDefault();
    if (submitting) return;
    try {
      setSubmitting(true);
      if (editingItem) {
        await api.patch(`/room-inventory/items/${editingItem._id}`, itemForm);
        showSuccess('Inventory item updated.');
      } else {
        await api.post('/room-inventory/items', itemForm);
        showSuccess('Inventory item created.');
      }
      setIsItemModalOpen(false);
      await fetchAll();
    } catch (err) {
      showApiErrorToast(err, 'Failed to save inventory item.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    if (submitting) return;
    try {
      setSubmitting(true);
      await api.post('/room-inventory/categories', categoryForm);
      setCategoryForm({ name: '', description: '' });
      setIsCategoryModalOpen(false);
      showSuccess('Category created.');
      await fetchAll();
    } catch (err) {
      showApiErrorToast(err, 'Failed to create category.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReceiveStock = async (e) => {
    e.preventDefault();
    if (!stockInModalItem || submitting) return;
    try {
      setSubmitting(true);
      const res = await api.post(`/room-inventory/items/${stockInModalItem._id}/receive-stock`, stockInForm);
      setStockInModalItem(null);
      showSuccess(res.data.message || 'Stock received.');
      await fetchAll();
    } catch (err) {
      showApiErrorToast(err, 'Failed to receive stock.');
    } finally {
      setSubmitting(false);
    }
  };

  const openTemplateModal = (tpl = null) => {
    if (tpl) {
      setTemplateForm({
        roomTypeId: tpl.roomTypeId?._id || tpl.roomTypeId,
        name: tpl.name,
        description: tpl.description || '',
        changeNotes: '',
        items: tpl.items.map((i) => ({ itemId: i.itemId?._id || i.itemId, standardQuantity: i.standardQuantity }))
      });
    } else {
      setTemplateForm({
        roomTypeId: roomTypes[0]?._id || '',
        name: '',
        description: '',
        changeNotes: '',
        items: [{ itemId: items[0]?._id || '', standardQuantity: 2 }]
      });
    }
    setIsTemplateModalOpen(true);
  };

  const handleSaveTemplate = async (e) => {
    e.preventDefault();
    if (submitting) return;
    try {
      setSubmitting(true);
      const res = await api.post('/room-inventory/templates', templateForm);
      setIsTemplateModalOpen(false);
      showSuccess(res.data.message || 'Room template saved.');
      await fetchAll();
    } catch (err) {
      showApiErrorToast(err, 'Failed to save template.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteTemplate = async (id) => {
    if (!window.confirm('Delete this room inventory template? Existing room allocations will not be deleted.')) return;
    try {
      await api.delete(`/room-inventory/templates/${id}`);
      showSuccess('Template deleted.');
      await fetchAll();
    } catch (err) {
      showApiErrorToast(err, 'Failed to delete template.');
    }
  };

  const handleApplyTemplate = async (confirmOverwrite = false) => {
    if (!applyModalTemplate || submitting) return;
    try {
      setSubmitting(true);
      const res = await api.post(`/room-inventory/templates/${applyModalTemplate._id}/apply`, {
        roomIds: selectedRoomIds,
        confirmOverwrite
      });
      setApplyModalTemplate(null);
      setOverwriteConflict(null);
      setSelectedRoomIds([]);
      showSuccess(res.data.message || 'Template applied.');
      await fetchAll();
    } catch (err) {
      if (err.response?.status === 409 && err.response?.data?.requiresConfirmation) {
        setOverwriteConflict(err.response.data);
      } else {
        showApiErrorToast(err, 'Failed to apply template.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const openTransactionModal = (preset = {}) => {
    setTxForm({
      roomId: preset.roomId || rooms[0]?._id || '',
      itemId: preset.itemId || items[0]?._id || '',
      transactionType: preset.transactionType || 'initial_allocation',
      quantity: 1,
      standardQuantity: preset.standardQuantity ?? '',
      targetRoomId: '',
      reason: '',
      deductCentralStock: false
    });
    setIsTxModalOpen(true);
  };

  const handleRecordTransaction = async (e) => {
    e.preventDefault();
    if (submitting) return;
    try {
      setSubmitting(true);
      const res = await api.post('/room-inventory/transactions', txForm);
      setIsTxModalOpen(false);
      showSuccess(res.data.message || 'Transaction recorded.');
      await fetchAll();
    } catch (err) {
      showApiErrorToast(err, 'Transaction failed.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <DataSkeleton rows={6} />;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-orvelle-primary">Room-Wise Inventory Management</h1>
          <p className="text-sm text-orvelle-muted">
            Manage room consumables, category templates, room-wise allocations, immutable transactions, and reorder alerts.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={fetchAll}>
            <RefreshCw className="mr-1.5 h-4 w-4" /> Refresh
          </Button>
          <Button size="sm" onClick={() => openTransactionModal()}>
            <ArrowLeftRight className="mr-1.5 h-4 w-4" /> Record Transaction
          </Button>
          {isAdmin && (
            <Button size="sm" onClick={openCreateItem}>
              <PlusCircle className="mr-1.5 h-4 w-4" /> New Master Item
            </Button>
          )}
        </div>
      </div>

      {feedback && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" /> {feedback}
        </div>
      )}

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card className="p-4">
          <p className="text-xs font-semibold uppercase text-orvelle-muted">Master Items</p>
          <p className="mt-1 text-2xl font-bold text-orvelle-primary">{items.length}</p>
          <p className="text-xs text-orvelle-muted">{categories.length} categories</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-semibold uppercase text-orvelle-muted">Low Central Stock</p>
          <p className="mt-1 text-2xl font-bold text-amber-600">{alertsData.summary?.reorderCount || 0}</p>
          <p className="text-xs text-orvelle-muted">At or below reorder level</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-semibold uppercase text-orvelle-muted">Rooms Below Standard</p>
          <p className="mt-1 text-2xl font-bold text-rose-600">{alertsData.summary?.belowStandardCount || 0}</p>
          <p className="text-xs text-orvelle-muted">Needs replenishment</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-semibold uppercase text-orvelle-muted">Damaged / Missing</p>
          <p className="mt-1 text-2xl font-bold text-rose-700">{alertsData.summary?.damagedOrMissingCount || 0}</p>
          <p className="text-xs text-orvelle-muted">Room items flagged</p>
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
              {tab.id === 'alerts' && (alertsData.summary?.totalAlerts || 0) > 0 && (
                <span className="ml-1 rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                  {alertsData.summary.totalAlerts}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: ROOM ALLOCATIONS */}
      {activeTab === 'rooms' && (
        <Card className="p-4 space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <Input placeholder="Search room or item..." value={search} onChange={(e) => setSearch(e.target.value)} />
            <Select value={filterFloor} onChange={(e) => setFilterFloor(e.target.value)}>
              <option value="all">All Floors</option>
              {floors.map((f) => <option key={f} value={f}>Floor {f}</option>)}
            </Select>
            <Select value={filterRoom} onChange={(e) => setFilterRoom(e.target.value)}>
              <option value="all">All Rooms</option>
              {rooms.map((r) => <option key={r._id} value={r._id}>Room {r.roomNumber} (Floor {r.floor})</option>)}
            </Select>
            <Select value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)}>
              <option value="all">All Categories</option>
              {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </Select>
            <Select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
              <option value="all">All Statuses</option>
              <option value="optimal">Optimal</option>
              <option value="low">Low</option>
              <option value="replenishment_pending">Replenishment Pending</option>
              <option value="critical">Critical</option>
            </Select>
          </div>

          <PaginatedTable
            data={filteredAllocations}
            emptyMessage="No room inventory allocations yet. Create a template or record an initial allocation."
            columns={[
              {
                header: 'Room',
                render: (row) => (
                  <div>
                    <div className="font-semibold text-orvelle-primary">Room {row.roomId?.roomNumber}</div>
                    <div className="text-xs text-orvelle-muted">
                      Floor {row.roomId?.floor || '-'} · {row.roomId?.roomTypeId?.name || 'Standard'}
                    </div>
                  </div>
                )
              },
              {
                header: 'Item',
                render: (row) => (
                  <div>
                    <div className="font-medium">{row.itemId?.itemName}</div>
                    <div className="text-xs text-orvelle-muted">{row.itemId?.itemCode} · {row.itemId?.categoryName}</div>
                  </div>
                )
              },
              { header: 'Std', render: (r) => `${r.standardQuantity} ${r.itemId?.baseUnit || ''}` },
              {
                header: 'Available',
                render: (r) => (
                  <span className={`font-bold ${r.availableQuantity < r.standardQuantity ? 'text-rose-600' : 'text-emerald-700'}`}>
                    {r.availableQuantity}
                  </span>
                )
              },
              { header: 'Consumed', render: (r) => r.consumedQuantity },
              { header: 'Damaged', render: (r) => <span className={r.damagedQuantity > 0 ? 'font-semibold text-amber-700' : ''}>{r.damagedQuantity}</span> },
              { header: 'Missing', render: (r) => <span className={r.missingQuantity > 0 ? 'font-semibold text-rose-700' : ''}>{r.missingQuantity}</span> },
              {
                header: 'Last Replenished',
                render: (r) => r.lastReplenishedAt ? dayjs(r.lastReplenishedAt).format('DD MMM YY') : '-'
              },
              {
                header: 'Status',
                render: (r) => (
                  <Badge variant={r.inventoryStatus === 'optimal' ? 'success' : r.inventoryStatus === 'critical' ? 'danger' : 'warning'}>
                    {r.inventoryStatus.replace(/_/g, ' ')}
                  </Badge>
                )
              },
              {
                header: 'Actions',
                render: (r) => (
                  <div className="flex flex-wrap gap-1">
                    <Button
                      size="xs"
                      variant="outline"
                      onClick={() => openTransactionModal({
                        roomId: r.roomId?._id,
                        itemId: r.itemId?._id,
                        transactionType: 'stock_replenishment',
                        standardQuantity: r.standardQuantity
                      })}
                    >
                      Replenish
                    </Button>
                    <Button
                      size="xs"
                      variant="outline"
                      onClick={() => openTransactionModal({
                        roomId: r.roomId?._id,
                        itemId: r.itemId?._id,
                        transactionType: 'consumption'
                      })}
                    >
                      Consume
                    </Button>
                    <Button
                      size="xs"
                      variant="outline"
                      onClick={() => openTransactionModal({
                        roomId: r.roomId?._id,
                        itemId: r.itemId?._id,
                        transactionType: 'damage'
                      })}
                    >
                      Damage/Missing
                    </Button>
                  </div>
                )
              }
            ]}
          />
        </Card>
      )}

      {/* TAB 2: INVENTORY MASTER */}
      {activeTab === 'master' && (
        <Card className="p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <Input placeholder="Search item name, code, supplier..." value={search} onChange={(e) => setSearch(e.target.value)} className="w-64" />
              <Select value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)} className="w-48">
                <option value="all">All Categories</option>
                {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
              </Select>
            </div>
            {isAdmin && (
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => setIsCategoryModalOpen(true)}>
                  <PlusCircle className="mr-1.5 h-4 w-4" /> Add Category
                </Button>
                <Button size="sm" onClick={openCreateItem}>
                  <PlusCircle className="mr-1.5 h-4 w-4" /> Add Master Item
                </Button>
              </div>
            )}
          </div>

          <PaginatedTable
            data={filteredItems}
            emptyMessage="No inventory master items found. Click 'Add Master Item' to begin."
            columns={[
              { header: 'Code', render: (r) => <span className="font-mono text-xs font-bold">{r.itemCode}</span> },
              {
                header: 'Item',
                render: (r) => (
                  <div>
                    <div className="font-semibold text-orvelle-primary">{r.itemName}</div>
                    <div className="text-xs text-orvelle-muted">{r.categoryId?.name || r.categoryName}</div>
                  </div>
                )
              },
              {
                header: 'Units & Conversion',
                render: (r) => (
                  <div className="text-xs">
                    <div>Base: <strong>{r.baseUnit}</strong></div>
                    <div className="text-orvelle-muted">1 {r.purchaseUnit} = {r.unitConversion} {r.baseUnit}</div>
                  </div>
                )
              },
              {
                header: 'Central Stock',
                render: (r) => (
                  <div>
                    <span className={`font-bold ${r.currentStock <= r.reorderLevel ? 'text-rose-600' : 'text-emerald-700'}`}>
                      {r.currentStock} {r.baseUnit}
                    </span>
                    <div className="text-[11px] text-orvelle-muted">Min {r.minStockLevel} / Reorder {r.reorderLevel}</div>
                  </div>
                )
              },
              { header: 'Unit Price', render: (r) => `${currencySymbol}${Number(r.unitPurchasePrice || 0).toFixed(2)}` },
              { header: 'Supplier', render: (r) => r.supplier || '-' },
              {
                header: 'Status',
                render: (r) => <Badge variant={r.isActive ? 'success' : 'secondary'}>{r.isActive ? 'Active' : 'Inactive'}</Badge>
              },
              {
                header: 'Actions',
                render: (r) => isAdmin ? (
                  <div className="flex gap-1.5">
                    <Button
                      size="xs"
                      variant="outline"
                      onClick={() => {
                        setStockInModalItem(r);
                        setStockInForm({ quantity: 1, unitMode: 'purchase', reason: 'Supplier delivery' });
                      }}
                    >
                      <PackagePlus className="mr-1 h-3.5 w-3.5" /> Stock In
                    </Button>
                    <Button size="xs" variant="outline" onClick={() => openEditItem(r)}>
                      <Edit3 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ) : '-'
              }
            ]}
          />
        </Card>
      )}

      {/* TAB 3: ROOM TEMPLATES */}
      {activeTab === 'templates' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-orvelle-muted">
              Define standard room inventory quantities per room category and apply them to individual or bulk rooms.
            </p>
            {isAdmin && (
              <Button size="sm" onClick={() => openTemplateModal()}>
                <PlusCircle className="mr-1.5 h-4 w-4" /> Create / Edit Template
              </Button>
            )}
          </div>

          {templates.length === 0 ? (
            <Card className="p-8 text-center text-sm text-orvelle-muted">
              No room inventory templates configured yet.
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {templates.map((tpl) => (
                <Card key={tpl._id} className="p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-bold text-orvelle-primary">{tpl.name}</h3>
                        <Badge variant="info">v{tpl.version}</Badge>
                      </div>
                      <p className="text-xs text-orvelle-muted">
                        Room Category: <strong>{tpl.roomTypeId?.name || 'Unknown'}</strong> ({tpl.items.length} items)
                      </p>
                    </div>
                    {isAdmin && (
                      <div className="flex gap-1.5">
                        <Button
                          size="xs"
                          onClick={() => {
                            const matchingRoomIds = rooms
                              .filter((r) => String(r.roomTypeId?._id || r.roomTypeId) === String(tpl.roomTypeId?._id || tpl.roomTypeId))
                              .map((r) => r._id);
                            setSelectedRoomIds(matchingRoomIds);
                            setOverwriteConflict(null);
                            setApplyModalTemplate(tpl);
                          }}
                        >
                          Apply to Rooms
                        </Button>
                        <Button size="xs" variant="outline" onClick={() => openTemplateModal(tpl)}>
                          <Edit3 className="h-3.5 w-3.5" />
                        </Button>
                        <Button size="xs" variant="outline" onClick={() => handleDeleteTemplate(tpl._id)}>
                          <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                        </Button>
                      </div>
                    )}
                  </div>

                  <div className="overflow-hidden rounded-lg border border-orvelle-border">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-orvelle-ivory text-orvelle-muted">
                        <tr>
                          <th className="px-3 py-2">Item</th>
                          <th className="px-3 py-2 text-right">Standard Qty</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-orvelle-border/50">
                        {tpl.items.map((entry, idx) => (
                          <tr key={idx}>
                            <td className="px-3 py-1.5 font-medium">
                              {entry.itemId?.itemName || entry.itemNameSnapshot}
                            </td>
                            <td className="px-3 py-1.5 text-right font-semibold">
                              {entry.standardQuantity} {entry.itemId?.baseUnit || ''}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {tpl.versionHistory?.length > 0 && (
                    <div className="text-[11px] text-orvelle-muted">
                      Version history: {tpl.versionHistory.length} previous revision(s) archived.
                    </div>
                  )}
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: IMMUTABLE TRANSACTIONS */}
      {activeTab === 'transactions' && (
        <Card className="p-4 space-y-4">
          <div className="flex flex-wrap gap-3">
            <Select value={filterRoom} onChange={(e) => setFilterRoom(e.target.value)} className="w-48">
              <option value="all">All Rooms</option>
              {rooms.map((r) => <option key={r._id} value={r._id}>Room {r.roomNumber}</option>)}
            </Select>
            <Select value={txTypeFilter} onChange={(e) => setTxTypeFilter(e.target.value)} className="w-56">
              <option value="all">All Transaction Types</option>
              {Object.entries(TX_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
          </div>

          <PaginatedTable
            data={filteredTransactions}
            emptyMessage="No inventory transactions recorded yet."
            columns={[
              { header: 'Date & Time', render: (r) => dayjs(r.transactionDate).format('DD MMM YY h:mm A') },
              { header: 'Room', render: (r) => r.roomId ? `Room ${r.roomId.roomNumber}` : 'Central Store' },
              { header: 'Item', render: (r) => `${r.itemId?.itemName || ''} (${r.itemId?.itemCode || ''})` },
              {
                header: 'Type',
                render: (r) => (
                  <Badge variant={['damage', 'missing'].includes(r.transactionType) ? 'danger' : r.transactionType === 'stock_replenishment' ? 'success' : 'info'}>
                    {TX_TYPE_LABELS[r.transactionType] || r.transactionType}
                  </Badge>
                )
              },
              { header: 'Qty', render: (r) => <strong>{r.quantity}</strong> },
              { header: 'Prev -> New', render: (r) => `${r.previousQuantity} -> ${r.updatedQuantity}` },
              { header: 'Staff', render: (r) => r.staffId?.name || '-' },
              { header: 'Reason', render: (r) => r.reason || '-' }
            ]}
          />
        </Card>
      )}

      {/* TAB 5: ALERTS & REPORTS */}
      {activeTab === 'alerts' && (
        <div className="space-y-6">
          <Card className="p-4 space-y-3">
            <h2 className="text-base font-bold text-orvelle-primary flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-600" /> Active Inventory Alerts ({alertsData.alerts?.length || 0})
            </h2>
            {alertsData.alerts?.length === 0 ? (
              <p className="text-sm text-orvelle-muted">All central and room stock levels are healthy.</p>
            ) : (
              <div className="divide-y divide-orvelle-border/60">
                {alertsData.alerts.map((al, i) => (
                  <div key={i} className="flex items-center justify-between py-2.5 text-sm">
                    <div>
                      <div className="font-semibold text-orvelle-primary">{al.title}</div>
                      <div className="text-xs text-orvelle-muted">{al.detail}</div>
                    </div>
                    <Badge variant={al.severity === 'critical' || al.severity === 'high' ? 'danger' : 'warning'}>
                      {al.type.replace(/_/g, ' ')}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-bold text-orvelle-primary flex items-center gap-2">
                <FileSpreadsheet className="h-4 w-4" /> Inventory Reports
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <Select value={reportType} onChange={(e) => setReportType(e.target.value)} className="w-52">
                  <option value="room_wise">Room-Wise Inventory Report</option>
                  <option value="item_stock">Item-Wise Stock Report</option>
                  <option value="consumption">Consumption Report</option>
                  <option value="damaged_missing">Damaged & Missing Report</option>
                  <option value="replenishment">Replenishment Report</option>
                  <option value="transactions">Transaction History Report</option>
                  <option value="reorder">Reorder Report</option>
                </Select>
                <Input type="date" value={reportStart} onChange={(e) => setReportStart(e.target.value)} className="w-36" />
                <Input type="date" value={reportEnd} onChange={(e) => setReportEnd(e.target.value)} className="w-36" />
                <Button size="sm" variant="outline" onClick={() => fetchReport(reportType)}>Run</Button>
                <Button size="sm" onClick={handleExportCsv}>
                  <Download className="mr-1.5 h-4 w-4" /> Export CSV
                </Button>
              </div>
            </div>

            <div className="overflow-x-auto rounded-lg border border-orvelle-border">
              <table className="w-full text-left text-xs">
                <thead className="bg-orvelle-ivory text-orvelle-muted">
                  <tr>
                    {(reportData.headers || []).map((h, i) => <th key={i} className="px-3 py-2 font-semibold">{h}</th>)}
                  </tr>
                </thead>
                <tbody className="divide-y divide-orvelle-border/50">
                  {(reportData.rows || []).length === 0 ? (
                    <tr>
                      <td colSpan={Math.max(1, reportData.headers?.length || 1)} className="px-3 py-6 text-center text-orvelle-muted">
                        No report records for the selected filters.
                      </td>
                    </tr>
                  ) : (
                    reportData.rows.map((row, idx) => (
                      <tr key={idx}>
                        {Object.values(row).map((val, cIdx) => (
                          <td key={cIdx} className="px-3 py-2 whitespace-nowrap">
                            {val instanceof Date ? dayjs(val).format('DD MMM YY h:mm A') : String(val ?? '-')}
                          </td>
                        ))}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* MODAL: CREATE / EDIT MASTER ITEM */}
      <Modal
        isOpen={isItemModalOpen}
        onClose={() => setIsItemModalOpen(false)}
        title={editingItem ? `Edit Item (${editingItem.itemCode})` : 'Create Room Inventory Master Item'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveItem} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Item Name *"
              required
              value={itemForm.itemName}
              onChange={(e) => setItemForm({ ...itemForm, itemName: e.target.value })}
              placeholder="e.g., Mineral Water Bottle 500ml"
            />
            <Select
              label="Category *"
              required
              value={itemForm.categoryId}
              onChange={(e) => setItemForm({ ...itemForm, categoryId: e.target.value })}
            >
              <option value="">Select Category</option>
              {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </Select>
            <Select
              label="Base Unit *"
              value={itemForm.baseUnit}
              onChange={(e) => setItemForm({ ...itemForm, baseUnit: e.target.value })}
            >
              {STANDARD_UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
            </Select>
            <Select
              label="Purchase Unit *"
              value={itemForm.purchaseUnit}
              onChange={(e) => setItemForm({ ...itemForm, purchaseUnit: e.target.value })}
            >
              {STANDARD_UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
            </Select>
            <Input
              label={`Unit Conversion (1 ${itemForm.purchaseUnit} = ? ${itemForm.baseUnit}) *`}
              type="number"
              min="0.01"
              step="any"
              required
              value={itemForm.unitConversion}
              onChange={(e) => setItemForm({ ...itemForm, unitConversion: e.target.value })}
            />
            {!editingItem && (
              <Input
                label={`Opening Central Stock (${itemForm.baseUnit})`}
                type="number"
                min="0"
                value={itemForm.currentStock}
                onChange={(e) => setItemForm({ ...itemForm, currentStock: e.target.value })}
              />
            )}
            <Input
              label="Minimum Stock Level"
              type="number"
              min="0"
              value={itemForm.minStockLevel}
              onChange={(e) => setItemForm({ ...itemForm, minStockLevel: e.target.value })}
            />
            <Input
              label="Reorder Level"
              type="number"
              min="0"
              value={itemForm.reorderLevel}
              onChange={(e) => setItemForm({ ...itemForm, reorderLevel: e.target.value })}
            />
            <Input
              label="Maximum Stock Level"
              type="number"
              min="0"
              value={itemForm.maxStockLevel}
              onChange={(e) => setItemForm({ ...itemForm, maxStockLevel: e.target.value })}
            />
            <Input
              label={`Unit Purchase Price (${currencySymbol})`}
              type="number"
              min="0"
              step="0.01"
              value={itemForm.unitPurchasePrice}
              onChange={(e) => setItemForm({ ...itemForm, unitPurchasePrice: e.target.value })}
            />
            <Input
              label="Supplier"
              value={itemForm.supplier}
              onChange={(e) => setItemForm({ ...itemForm, supplier: e.target.value })}
              placeholder="Supplier name"
            />
            <Select
              label="Status"
              value={itemForm.isActive ? 'active' : 'inactive'}
              onChange={(e) => setItemForm({ ...itemForm, isActive: e.target.value === 'active' })}
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </Select>
          </div>
          <Input
            label="Description"
            value={itemForm.description}
            onChange={(e) => setItemForm({ ...itemForm, description: e.target.value })}
            placeholder="Optional description or specification"
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setIsItemModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={submitting}>{submitting ? 'Saving...' : 'Save Item'}</Button>
          </div>
        </form>
      </Modal>

      {/* MODAL: ADD CATEGORY */}
      <Modal isOpen={isCategoryModalOpen} onClose={() => setIsCategoryModalOpen(false)} title="Add Inventory Category">
        <form onSubmit={handleCreateCategory} className="space-y-4">
          <Input label="Category Name *" required value={categoryForm.name} onChange={(e) => setCategoryForm({ ...categoryForm, name: e.target.value })} />
          <Input label="Description" value={categoryForm.description} onChange={(e) => setCategoryForm({ ...categoryForm, description: e.target.value })} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setIsCategoryModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={submitting}>Create Category</Button>
          </div>
        </form>
      </Modal>

      {/* MODAL: STOCK IN */}
      <Modal
        isOpen={Boolean(stockInModalItem)}
        onClose={() => setStockInModalItem(null)}
        title={`Receive Stock — ${stockInModalItem?.itemName || ''}`}
      >
        <form onSubmit={handleReceiveStock} className="space-y-4">
          <Select label="Unit Mode" value={stockInForm.unitMode} onChange={(e) => setStockInForm({ ...stockInForm, unitMode: e.target.value })}>
            <option value="purchase">Purchase Unit ({stockInModalItem?.purchaseUnit} = {stockInModalItem?.unitConversion} {stockInModalItem?.baseUnit})</option>
            <option value="base">Base Unit ({stockInModalItem?.baseUnit})</option>
          </Select>
          <Input label="Quantity *" type="number" min="0.01" step="any" required value={stockInForm.quantity} onChange={(e) => setStockInForm({ ...stockInForm, quantity: e.target.value })} />
          <Input label="Reason / Reference" value={stockInForm.reason} onChange={(e) => setStockInForm({ ...stockInForm, reason: e.target.value })} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setStockInModalItem(null)}>Cancel</Button>
            <Button type="submit" disabled={submitting}>Receive Stock</Button>
          </div>
        </form>
      </Modal>

      {/* MODAL: CREATE / EDIT TEMPLATE */}
      <Modal
        isOpen={isTemplateModalOpen}
        onClose={() => setIsTemplateModalOpen(false)}
        title="Room Inventory Template"
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveTemplate} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Room Category *"
              required
              value={templateForm.roomTypeId}
              onChange={(e) => setTemplateForm({ ...templateForm, roomTypeId: e.target.value })}
            >
              <option value="">Select Room Category</option>
              {roomTypes.map((rt) => <option key={rt._id} value={rt._id}>{rt.name} ({rt.code})</option>)}
            </Select>
            <Input
              label="Template Name *"
              required
              value={templateForm.name}
              onChange={(e) => setTemplateForm({ ...templateForm, name: e.target.value })}
              placeholder="e.g., Deluxe Room Standard"
            />
          </div>
          <Input
            label="Version Change Notes"
            value={templateForm.changeNotes}
            onChange={(e) => setTemplateForm({ ...templateForm, changeNotes: e.target.value })}
            placeholder="Optional notes for version history"
          />

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold uppercase text-orvelle-muted">Standard Items</label>
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={() => setTemplateForm({
                  ...templateForm,
                  items: [...templateForm.items, { itemId: items[0]?._id || '', standardQuantity: 1 }]
                })}
              >
                + Add Item Row
              </Button>
            </div>
            {templateForm.items.map((row, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <Select
                  className="flex-1"
                  value={row.itemId}
                  onChange={(e) => {
                    const next = [...templateForm.items];
                    next[idx].itemId = e.target.value;
                    setTemplateForm({ ...templateForm, items: next });
                  }}
                >
                  <option value="">Select Inventory Item</option>
                  {items.filter((i) => i.isActive).map((i) => (
                    <option key={i._id} value={i._id}>{i.itemName} ({i.itemCode} - {i.baseUnit})</option>
                  ))}
                </Select>
                <Input
                  type="number"
                  min="0"
                  className="w-28"
                  value={row.standardQuantity}
                  onChange={(e) => {
                    const next = [...templateForm.items];
                    next[idx].standardQuantity = Number(e.target.value);
                    setTemplateForm({ ...templateForm, items: next });
                  }}
                />
                {templateForm.items.length > 1 && (
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() => setTemplateForm({
                      ...templateForm,
                      items: templateForm.items.filter((_, i) => i !== idx)
                    })}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                  </Button>
                )}
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setIsTemplateModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={submitting}>{submitting ? 'Saving...' : 'Save Template'}</Button>
          </div>
        </form>
      </Modal>

      {/* MODAL: APPLY TEMPLATE TO ROOMS */}
      <Modal
        isOpen={Boolean(applyModalTemplate)}
        onClose={() => { setApplyModalTemplate(null); setOverwriteConflict(null); }}
        title={`Apply Template — ${applyModalTemplate?.name || ''}`}
      >
        <div className="space-y-4">
          <p className="text-xs text-orvelle-muted">
            Select the rooms to apply this template to. Existing room inventory will never be overwritten without explicit confirmation.
          </p>
          <div className="max-h-56 overflow-y-auto rounded-lg border border-orvelle-border p-3 space-y-1.5">
            {rooms.map((r) => {
              const checked = selectedRoomIds.includes(r._id);
              return (
                <label key={r._id} className="flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => {
                      if (e.target.checked) setSelectedRoomIds([...selectedRoomIds, r._id]);
                      else setSelectedRoomIds(selectedRoomIds.filter((id) => id !== r._id));
                    }}
                  />
                  <span>Room {r.roomNumber} (Floor {r.floor} · {r.roomTypeId?.name || 'Standard'})</span>
                </label>
              );
            })}
          </div>

          {overwriteConflict && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 space-y-2">
              <p className="font-semibold">{overwriteConflict.message}</p>
              <div className="flex justify-end gap-2">
                <Button size="xs" variant="outline" onClick={() => setOverwriteConflict(null)}>Cancel</Button>
                <Button size="xs" onClick={() => handleApplyTemplate(true)} disabled={submitting}>
                  Confirm Overwrite & Apply
                </Button>
              </div>
            </div>
          )}

          {!overwriteConflict && (
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setApplyModalTemplate(null)}>Cancel</Button>
              <Button onClick={() => handleApplyTemplate(false)} disabled={submitting || selectedRoomIds.length === 0}>
                Apply to {selectedRoomIds.length} Room(s)
              </Button>
            </div>
          )}
        </div>
      </Modal>

      {/* MODAL: RECORD ROOM INVENTORY TRANSACTION */}
      <Modal isOpen={isTxModalOpen} onClose={() => setIsTxModalOpen(false)} title="Record Room Inventory Transaction">
        <form onSubmit={handleRecordTransaction} className="space-y-4">
          <Select label="Transaction Type *" value={txForm.transactionType} onChange={(e) => setTxForm({ ...txForm, transactionType: e.target.value })}>
            <option value="initial_allocation">Initial Allocation</option>
            <option value="stock_replenishment">Stock Replenishment (from Central Stock)</option>
            <option value="consumption">Guest Consumption</option>
            <option value="damage">Damaged Item</option>
            <option value="missing">Missing Item</option>
            <option value="return">Return to Store</option>
            <option value="transfer">Transfer to Another Room</option>
            {isAdmin && <option value="adjustment">Direct Adjustment (Mandatory Reason)</option>}
          </Select>

          <Select label="Room *" required value={txForm.roomId} onChange={(e) => setTxForm({ ...txForm, roomId: e.target.value })}>
            <option value="">Select Room</option>
            {rooms.map((r) => <option key={r._id} value={r._id}>Room {r.roomNumber} (Floor {r.floor})</option>)}
          </Select>

          {txForm.transactionType === 'transfer' && (
            <Select label="Destination Room *" required value={txForm.targetRoomId} onChange={(e) => setTxForm({ ...txForm, targetRoomId: e.target.value })}>
              <option value="">Select Destination Room</option>
              {rooms.filter((r) => r._id !== txForm.roomId).map((r) => (
                <option key={r._id} value={r._id}>Room {r.roomNumber} (Floor {r.floor})</option>
              ))}
            </Select>
          )}

          <Select label="Inventory Item *" required value={txForm.itemId} onChange={(e) => setTxForm({ ...txForm, itemId: e.target.value })}>
            <option value="">Select Item</option>
            {items.filter((i) => i.isActive).map((i) => (
              <option key={i._id} value={i._id}>{i.itemName} ({i.itemCode}) — Store: {i.currentStock} {i.baseUnit}</option>
            ))}
          </Select>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label={txForm.transactionType === 'adjustment' ? 'New Available Qty *' : 'Quantity *'}
              type="number"
              min={txForm.transactionType === 'adjustment' ? '0' : '1'}
              required
              value={txForm.quantity}
              onChange={(e) => setTxForm({ ...txForm, quantity: e.target.value })}
            />
            {txForm.transactionType === 'initial_allocation' && (
              <Input
                label="Room Standard Qty (Override)"
                type="number"
                min="0"
                value={txForm.standardQuantity}
                onChange={(e) => setTxForm({ ...txForm, standardQuantity: e.target.value })}
                placeholder="Optional override"
              />
            )}
          </div>

          <Input
            label={txForm.transactionType === 'adjustment' ? 'Reason (Mandatory) *' : 'Reason / Remarks'}
            required={txForm.transactionType === 'adjustment'}
            value={txForm.reason}
            onChange={(e) => setTxForm({ ...txForm, reason: e.target.value })}
            placeholder="Enter reason for audit trail"
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setIsTxModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={submitting}>{submitting ? 'Recording...' : 'Submit Transaction'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default RoomInventoryPage;
