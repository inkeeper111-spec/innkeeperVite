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
  Laptop,
  LayoutDashboard,
  BedDouble,
  Tags,
  FileSpreadsheet,
  PlusCircle,
  ArrowLeftRight,
  Eye,
  Edit3,
  Download,
  RefreshCw,
  CheckCircle2,
  ShieldAlert,
  Wrench
} from 'lucide-react';
import dayjs from 'dayjs';

const TABS = [
  { id: 'dashboard', label: 'Asset Dashboard', icon: LayoutDashboard },
  { id: 'register', label: 'Asset Register', icon: Laptop },
  { id: 'rooms', label: 'Room-Wise Assets', icon: BedDouble },
  { id: 'categories', label: 'Categories', icon: Tags },
  { id: 'reports', label: 'Asset Reports', icon: FileSpreadsheet }
];

const STATUS_BADGE = {
  active: 'success',
  under_maintenance: 'warning',
  damaged: 'danger',
  transferred: 'info',
  retired: 'secondary',
  disposed: 'secondary'
};

export const AssetsPage = () => {
  const { user } = useAuth();
  const { currencySymbol } = useCurrency();
  const isAdmin = ['super_admin', 'hotel_admin'].includes(user?.role);

  const [activeTab, setActiveTab] = useState('dashboard');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState('');

  const [dashboard, setDashboard] = useState({ summary: {}, roomDistribution: [], categoryDistribution: [] });
  const [categories, setCategories] = useState([]);
  const [assets, setAssets] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [selectedRoomId, setSelectedRoomId] = useState('');

  // Filters
  const [search, setSearch] = useState('');
  const [filterCategory, setFilterCategory] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterCondition, setFilterCondition] = useState('all');

  // Reports
  const [reportType, setReportType] = useState('register');
  const [reportData, setReportData] = useState({ headers: [], rows: [] });

  // Modals
  const [isAssetModalOpen, setIsAssetModalOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState(null);
  const [assetFiles, setAssetFiles] = useState([]);
  const [assetForm, setAssetForm] = useState({
    name: '',
    categoryId: '',
    brand: '',
    modelNumber: '',
    serialNumber: '',
    purchaseDate: '',
    purchaseCost: 0,
    supplier: '',
    warrantyStartDate: '',
    warrantyExpiryDate: '',
    expectedUsefulLifeMonths: 60,
    currentCondition: 'good',
    assetLocation: 'Main Store',
    assignedFloor: '',
    assignedRoomId: '',
    status: 'active',
    notes: ''
  });

  const [detailData, setDetailData] = useState(null);
  const [actionModal, setActionModal] = useState({ type: null, asset: null });
  const [actionForm, setActionForm] = useState({ roomId: '', targetRoomId: '', reason: '', condition: 'good', location: 'Main Store' });

  const [isCatModalOpen, setIsCatModalOpen] = useState(false);
  const [catForm, setCatForm] = useState({ name: '', description: '' });

  const showSuccess = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 4000);
  };

  const fetchAll = async () => {
    try {
      setLoading(true);
      const [dashRes, catRes, assetRes, roomRes] = await Promise.all([
        api.get('/assets/dashboard'),
        api.get('/assets/categories?includeInactive=true'),
        api.get('/assets?limit=200'),
        api.get('/rooms')
      ]);
      if (dashRes.data.success) setDashboard(dashRes.data.data);
      if (catRes.data.success) setCategories(catRes.data.data);
      if (assetRes.data.success) setAssets(assetRes.data.data);
      if (roomRes.data.success) {
        setRooms(roomRes.data.data || []);
        if (!selectedRoomId && roomRes.data.data?.length) {
          setSelectedRoomId(roomRes.data.data[0]._id);
        }
      }
    } catch (err) {
      showApiErrorToast(err, 'Failed to load asset management data.');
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
      if (filterCategory !== 'all') params.set('categoryId', filterCategory);
      const res = await api.get(`/assets/reports?${params.toString()}`);
      if (res.data.success) setReportData(res.data.data);
    } catch (err) {
      showApiErrorToast(err, 'Failed to load asset report.');
    }
  };

  useEffect(() => {
    if (activeTab === 'reports') fetchReport(reportType);
  }, [activeTab, reportType]);

  const handleExportCsv = async () => {
    try {
      const params = new URLSearchParams({ type: reportType, format: 'csv' });
      if (filterCategory !== 'all') params.set('categoryId', filterCategory);
      const res = await api.get(`/assets/reports?${params.toString()}`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `asset-${reportType}-report.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      showApiErrorToast(err, 'Failed to export report.');
    }
  };

  const filteredAssets = useMemo(() => {
    return assets.filter((a) => {
      if (filterCategory !== 'all' && String(a.categoryId?._id || a.categoryId) !== filterCategory) return false;
      if (filterStatus !== 'all' && a.status !== filterStatus) return false;
      if (filterCondition !== 'all' && a.currentCondition !== filterCondition) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${a.assetCode} ${a.name} ${a.brand} ${a.modelNumber} ${a.serialNumber} ${a.assignedRoomId?.roomNumber || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [assets, filterCategory, filterStatus, filterCondition, search]);

  const roomAssets = useMemo(() => {
    return assets.filter((a) => String(a.assignedRoomId?._id || a.assignedRoomId) === String(selectedRoomId));
  }, [assets, selectedRoomId]);

  const openRegisterModal = () => {
    setEditingAsset(null);
    setAssetFiles([]);
    setAssetForm({
      name: '',
      categoryId: categories[0]?._id || '',
      brand: '',
      modelNumber: '',
      serialNumber: '',
      purchaseDate: '',
      purchaseCost: 0,
      supplier: '',
      warrantyStartDate: '',
      warrantyExpiryDate: '',
      expectedUsefulLifeMonths: 60,
      currentCondition: 'good',
      assetLocation: 'Main Store',
      assignedFloor: '',
      assignedRoomId: '',
      status: 'active',
      notes: ''
    });
    setIsAssetModalOpen(true);
  };

  const openEditModal = (asset) => {
    setEditingAsset(asset);
    setAssetFiles([]);
    setAssetForm({
      name: asset.name,
      categoryId: asset.categoryId?._id || asset.categoryId || '',
      brand: asset.brand || '',
      modelNumber: asset.modelNumber || '',
      serialNumber: asset.serialNumber || '',
      purchaseDate: asset.purchaseDate ? dayjs(asset.purchaseDate).format('YYYY-MM-DD') : '',
      purchaseCost: asset.purchaseCost || 0,
      supplier: asset.supplier || '',
      warrantyStartDate: asset.warrantyStartDate ? dayjs(asset.warrantyStartDate).format('YYYY-MM-DD') : '',
      warrantyExpiryDate: asset.warrantyExpiryDate ? dayjs(asset.warrantyExpiryDate).format('YYYY-MM-DD') : '',
      expectedUsefulLifeMonths: asset.expectedUsefulLifeMonths ?? '',
      currentCondition: asset.currentCondition || 'good',
      assetLocation: asset.assetLocation || 'Main Store',
      assignedFloor: asset.assignedFloor || '',
      assignedRoomId: asset.assignedRoomId?._id || '',
      status: asset.status || 'active',
      notes: asset.notes || ''
    });
    setIsAssetModalOpen(true);
  };

  const handleSaveAsset = async (e) => {
    e.preventDefault();
    if (submitting) return;
    try {
      setSubmitting(true);
      const fd = new FormData();
      Object.entries(assetForm).forEach(([k, v]) => {
        if (v !== '' && v !== null && v !== undefined) fd.append(k, v);
      });
      for (const f of assetFiles) fd.append('attachments', f);

      if (editingAsset) {
        await api.patch(`/assets/${editingAsset._id}`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
        showSuccess('Asset updated.');
      } else {
        await api.post('/assets', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
        showSuccess('Asset registered.');
      }
      setIsAssetModalOpen(false);
      await fetchAll();
    } catch (err) {
      showApiErrorToast(err, 'Failed to save asset.');
    } finally {
      setSubmitting(false);
    }
  };

  const openDetail = async (assetId) => {
    try {
      const res = await api.get(`/assets/${assetId}`);
      if (res.data.success) setDetailData(res.data.data);
    } catch (err) {
      showApiErrorToast(err, 'Failed to load asset details.');
    }
  };

  const handleAssetAction = async (e) => {
    e.preventDefault();
    if (!actionModal.asset || submitting) return;
    try {
      setSubmitting(true);
      const { type, asset } = actionModal;
      if (type === 'assign') {
        await api.post(`/assets/${asset._id}/assign`, {
          roomId: actionForm.roomId,
          condition: actionForm.condition,
          reason: actionForm.reason
        });
        showSuccess(`Asset ${asset.assetCode} assigned.`);
      } else if (type === 'transfer') {
        await api.post(`/assets/${asset._id}/transfer`, {
          targetRoomId: actionForm.targetRoomId,
          condition: actionForm.condition,
          reason: actionForm.reason
        });
        showSuccess(`Asset ${asset.assetCode} transferred.`);
      } else if (type === 'unassign') {
        await api.post(`/assets/${asset._id}/unassign`, {
          location: actionForm.location,
          condition: actionForm.condition,
          reason: actionForm.reason
        });
        showSuccess(`Asset ${asset.assetCode} unassigned.`);
      }
      setActionModal({ type: null, asset: null });
      await fetchAll();
    } catch (err) {
      showApiErrorToast(err, 'Asset action failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    if (submitting) return;
    try {
      setSubmitting(true);
      await api.post('/assets/categories', catForm);
      setCatForm({ name: '', description: '' });
      setIsCatModalOpen(false);
      showSuccess('Asset category created.');
      await fetchAll();
    } catch (err) {
      showApiErrorToast(err, 'Failed to create asset category.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <DataSkeleton rows={6} />;

  const sum = dashboard.summary || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-orvelle-primary">Asset Management</h1>
          <p className="text-sm text-orvelle-muted">
            Track hotel fixed assets, room-wise assignments, transfer history, warranties, lifecycle, and repair expenditure.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={fetchAll}>
            <RefreshCw className="mr-1.5 h-4 w-4" /> Refresh
          </Button>
          {isAdmin && (
            <Button size="sm" onClick={openRegisterModal}>
              <PlusCircle className="mr-1.5 h-4 w-4" /> Register Asset
            </Button>
          )}
        </div>
      </div>

      {feedback && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" /> {feedback}
        </div>
      )}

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

      {/* TAB 1: DASHBOARD */}
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <Card className="p-4">
              <p className="text-xs font-semibold uppercase text-orvelle-muted">Total Assets</p>
              <p className="mt-1 text-2xl font-bold text-orvelle-primary">{sum.totalAssets || 0}</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs font-semibold uppercase text-orvelle-muted">Active Assets</p>
              <p className="mt-1 text-2xl font-bold text-emerald-700">{sum.activeAssets || 0}</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs font-semibold uppercase text-orvelle-muted">Under Maintenance</p>
              <p className="mt-1 text-2xl font-bold text-amber-600">{sum.underMaintenance || 0}</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs font-semibold uppercase text-orvelle-muted">Damaged Assets</p>
              <p className="mt-1 text-2xl font-bold text-rose-600">{sum.damagedAssets || 0}</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs font-semibold uppercase text-orvelle-muted">Warranty Expiring (60d)</p>
              <p className="mt-1 text-2xl font-bold text-amber-700">{sum.warrantyExpiringSoon || 0}</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs font-semibold uppercase text-orvelle-muted">Retired / Disposed</p>
              <p className="mt-1 text-2xl font-bold text-slate-600">{sum.retiredAssets || 0}</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs font-semibold uppercase text-orvelle-muted">Total Purchase Cost</p>
              <p className="mt-1 text-2xl font-bold text-orvelle-primary">{currencySymbol}{Number(sum.totalPurchaseCost || 0).toLocaleString()}</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs font-semibold uppercase text-orvelle-muted">Maintenance Expenditure</p>
              <p className="mt-1 text-2xl font-bold text-rose-700">{currencySymbol}{Number(sum.totalMaintenanceExpenditure || 0).toLocaleString()}</p>
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card className="p-4 space-y-3">
              <h3 className="text-sm font-bold text-orvelle-primary">Room-Wise Asset Distribution</h3>
              {(dashboard.roomDistribution || []).length === 0 ? (
                <p className="text-xs text-orvelle-muted">No assets registered yet.</p>
              ) : (
                <div className="divide-y divide-orvelle-border/50 text-xs">
                  {dashboard.roomDistribution.slice(0, 12).map((r, i) => (
                    <div key={i} className="flex items-center justify-between py-2">
                      <div>
                        <span className="font-semibold text-orvelle-primary">{r.room}</span>
                        <span className="ml-2 text-orvelle-muted">Floor {r.floor}</span>
                      </div>
                      <div className="text-right">
                        <Badge variant="info">{r.count} asset(s)</Badge>
                        <span className="ml-2 font-semibold">{currencySymbol}{Number(r.value || 0).toLocaleString()}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card className="p-4 space-y-3">
              <h3 className="text-sm font-bold text-orvelle-primary">Assets by Category</h3>
              {(dashboard.categoryDistribution || []).length === 0 ? (
                <p className="text-xs text-orvelle-muted">No assets registered yet.</p>
              ) : (
                <div className="divide-y divide-orvelle-border/50 text-xs">
                  {dashboard.categoryDistribution.map((c, i) => (
                    <div key={i} className="flex items-center justify-between py-2">
                      <span className="font-medium text-orvelle-primary">{c.name}</span>
                      <Badge variant="secondary">{c.count}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      )}

      {/* TAB 2: ASSET REGISTER */}
      {activeTab === 'register' && (
        <Card className="p-4 space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Input placeholder="Search code, name, brand, serial..." value={search} onChange={(e) => setSearch(e.target.value)} />
            <Select value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)}>
              <option value="all">All Categories</option>
              {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </Select>
            <Select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
              <option value="all">All Statuses</option>
              <option value="active">Active</option>
              <option value="under_maintenance">Under Maintenance</option>
              <option value="damaged">Damaged</option>
              <option value="transferred">Transferred</option>
              <option value="retired">Retired</option>
              <option value="disposed">Disposed</option>
            </Select>
            <Select value={filterCondition} onChange={(e) => setFilterCondition(e.target.value)}>
              <option value="all">All Conditions</option>
              <option value="excellent">Excellent</option>
              <option value="good">Good</option>
              <option value="fair">Fair</option>
              <option value="poor">Poor</option>
              <option value="damaged">Damaged</option>
              <option value="non_functional">Non-Functional</option>
            </Select>
          </div>

          <PaginatedTable
            data={filteredAssets}
            emptyMessage="No assets found. Click 'Register Asset' to add fixed hotel assets."
            columns={[
              { header: 'Asset ID', render: (a) => <span className="font-mono text-xs font-bold">{a.assetCode}</span> },
              {
                header: 'Asset',
                render: (a) => (
                  <div>
                    <div className="font-semibold text-orvelle-primary">{a.name}</div>
                    <div className="text-xs text-orvelle-muted">
                      {a.categoryId?.name || a.categoryName} · {[a.brand, a.modelNumber].filter(Boolean).join(' ')}
                    </div>
                  </div>
                )
              },
              {
                header: 'Location / Room',
                render: (a) => a.assignedRoomId
                  ? <span><strong>Room {a.assignedRoomId.roomNumber}</strong> (Fl {a.assignedRoomId.floor})</span>
                  : <span className="text-orvelle-muted">{a.assetLocation || 'Unassigned'}</span>
              },
              {
                header: 'Condition',
                render: (a) => (
                  <Badge variant={['damaged', 'non_functional'].includes(a.currentCondition) ? 'danger' : a.currentCondition === 'poor' ? 'warning' : 'success'}>
                    {a.currentCondition.replace(/_/g, ' ')}
                  </Badge>
                )
              },
              {
                header: 'Status',
                render: (a) => <Badge variant={STATUS_BADGE[a.status] || 'secondary'}>{a.status.replace(/_/g, ' ')}</Badge>
              },
              { header: 'Cost / Repair', render: (a) => `${currencySymbol}${a.purchaseCost || 0} / ${currencySymbol}${a.totalRepairExpenditure || 0}` },
              {
                header: 'Warranty',
                render: (a) => a.warrantyExpiryDate ? dayjs(a.warrantyExpiryDate).format('DD MMM YY') : '-'
              },
              {
                header: 'Actions',
                render: (a) => (
                  <div className="flex flex-wrap gap-1">
                    <Button size="xs" variant="outline" onClick={() => openDetail(a._id)} title="View Lifecycle & History">
                      <Eye className="h-3.5 w-3.5" />
                    </Button>
                    {isAdmin && (
                      <>
                        <Button size="xs" variant="outline" onClick={() => openEditModal(a)} title="Edit">
                          <Edit3 className="h-3.5 w-3.5" />
                        </Button>
                        {!a.assignedRoomId && !['retired', 'disposed'].includes(a.status) && (
                          <Button
                            size="xs"
                            variant="outline"
                            onClick={() => {
                              setActionForm({ roomId: rooms[0]?._id || '', condition: a.currentCondition, reason: '' });
                              setActionModal({ type: 'assign', asset: a });
                            }}
                          >
                            Assign
                          </Button>
                        )}
                        {a.assignedRoomId && !['retired', 'disposed'].includes(a.status) && (
                          <>
                            <Button
                              size="xs"
                              variant="outline"
                              onClick={() => {
                                setActionForm({ targetRoomId: '', condition: a.currentCondition, reason: '' });
                                setActionModal({ type: 'transfer', asset: a });
                              }}
                            >
                              <ArrowLeftRight className="mr-1 h-3 w-3" /> Transfer
                            </Button>
                            <Button
                              size="xs"
                              variant="outline"
                              onClick={() => {
                                setActionForm({ location: 'Main Store', condition: a.currentCondition, reason: '' });
                                setActionModal({ type: 'unassign', asset: a });
                              }}
                            >
                              Unassign
                            </Button>
                          </>
                        )}
                      </>
                    )}
                  </div>
                )
              }
            ]}
          />
        </Card>
      )}

      {/* TAB 3: ROOM-WISE ASSETS */}
      {activeTab === 'rooms' && (
        <Card className="p-4 space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <Select label="Select Room" value={selectedRoomId} onChange={(e) => setSelectedRoomId(e.target.value)} className="w-64">
              {rooms.map((r) => (
                <option key={r._id} value={r._id}>Room {r.roomNumber} (Floor {r.floor})</option>
              ))}
            </Select>
          </div>
          {roomAssets.length === 0 ? (
            <p className="py-6 text-center text-sm text-orvelle-muted">No assets currently assigned to this room.</p>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {roomAssets.map((a) => (
                <div key={a._id} className="rounded-xl border border-orvelle-border p-4 space-y-2">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="font-bold text-orvelle-primary">{a.name}</p>
                      <p className="font-mono text-xs text-orvelle-muted">{a.assetCode} · {a.categoryId?.name || a.categoryName}</p>
                    </div>
                    <Badge variant={STATUS_BADGE[a.status] || 'secondary'}>{a.status.replace(/_/g, ' ')}</Badge>
                  </div>
                  <div className="text-xs text-orvelle-muted">
                    Condition: <strong className="capitalize text-orvelle-primary">{a.currentCondition.replace(/_/g, ' ')}</strong>
                    {a.brand && <> · {a.brand} {a.modelNumber}</>}
                  </div>
                  <div className="flex gap-2 pt-1">
                    <Button size="xs" variant="outline" onClick={() => openDetail(a._id)}>History</Button>
                    {isAdmin && (
                      <Button
                        size="xs"
                        variant="outline"
                        onClick={() => {
                          setActionForm({ targetRoomId: '', condition: a.currentCondition, reason: '' });
                          setActionModal({ type: 'transfer', asset: a });
                        }}
                      >
                        Transfer
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* TAB 4: CATEGORIES */}
      {activeTab === 'categories' && (
        <Card className="p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-orvelle-primary">Asset Category Master</h3>
            {isAdmin && (
              <Button size="sm" onClick={() => setIsCatModalOpen(true)}>
                <PlusCircle className="mr-1.5 h-4 w-4" /> Add Category
              </Button>
            )}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((c) => (
              <div key={c._id} className="rounded-xl border border-orvelle-border p-4">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-orvelle-primary">{c.name}</h4>
                  <Badge variant={c.isActive ? 'success' : 'secondary'}>{c.isActive ? 'Active' : 'Inactive'}</Badge>
                </div>
                <p className="mt-1 text-xs text-orvelle-muted">{c.description || 'No description'}</p>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* TAB 5: ASSET REPORTS */}
      {activeTab === 'reports' && (
        <Card className="p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              <Select value={reportType} onChange={(e) => setReportType(e.target.value)} className="w-56">
                <option value="register">Asset Register</option>
                <option value="room_wise">Room-Wise Asset Report</option>
                <option value="condition">Asset Condition Report</option>
                <option value="transfers">Asset Transfer Report</option>
                <option value="warranty_expiry">Warranty Expiry Report (90d)</option>
                <option value="lifecycle">Asset Lifecycle Report</option>
              </Select>
              <Select value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)} className="w-48">
                <option value="all">All Categories</option>
                {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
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
                <tr>
                  {(reportData.headers || []).map((h, i) => <th key={i} className="px-3 py-2 font-semibold">{h}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-orvelle-border/50">
                {(reportData.rows || []).length === 0 ? (
                  <tr>
                    <td colSpan={Math.max(1, reportData.headers?.length || 1)} className="px-3 py-6 text-center text-orvelle-muted">
                      No report rows found.
                    </td>
                  </tr>
                ) : (
                  reportData.rows.map((row, idx) => (
                    <tr key={idx}>
                      {Object.values(row).map((v, cIdx) => (
                        <td key={cIdx} className="px-3 py-2 whitespace-nowrap">{String(v ?? '-')}</td>
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* MODAL: REGISTER / EDIT ASSET */}
      <Modal
        isOpen={isAssetModalOpen}
        onClose={() => setIsAssetModalOpen(false)}
        title={editingAsset ? `Edit Asset (${editingAsset.assetCode})` : 'Register New Hotel Asset'}
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleSaveAsset} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Input label="Asset Name *" required value={assetForm.name} onChange={(e) => setAssetForm({ ...assetForm, name: e.target.value })} placeholder="e.g., Samsung 55-inch TV" />
            <Select label="Category *" required value={assetForm.categoryId} onChange={(e) => setAssetForm({ ...assetForm, categoryId: e.target.value })}>
              <option value="">Select Category</option>
              {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </Select>
            <Input label="Brand" value={assetForm.brand} onChange={(e) => setAssetForm({ ...assetForm, brand: e.target.value })} />
            <Input label="Model Number" value={assetForm.modelNumber} onChange={(e) => setAssetForm({ ...assetForm, modelNumber: e.target.value })} />
            <Input label="Serial Number" value={assetForm.serialNumber} onChange={(e) => setAssetForm({ ...assetForm, serialNumber: e.target.value })} />
            <Input label="Supplier" value={assetForm.supplier} onChange={(e) => setAssetForm({ ...assetForm, supplier: e.target.value })} />
            <Input label="Purchase Date" type="date" value={assetForm.purchaseDate} onChange={(e) => setAssetForm({ ...assetForm, purchaseDate: e.target.value })} />
            <Input label={`Purchase Cost (${currencySymbol})`} type="number" min="0" step="0.01" value={assetForm.purchaseCost} onChange={(e) => setAssetForm({ ...assetForm, purchaseCost: e.target.value })} />
            <Input label="Useful Life (Months)" type="number" min="0" value={assetForm.expectedUsefulLifeMonths} onChange={(e) => setAssetForm({ ...assetForm, expectedUsefulLifeMonths: e.target.value })} />
            <Input label="Warranty Start" type="date" value={assetForm.warrantyStartDate} onChange={(e) => setAssetForm({ ...assetForm, warrantyStartDate: e.target.value })} />
            <Input label="Warranty Expiry" type="date" value={assetForm.warrantyExpiryDate} onChange={(e) => setAssetForm({ ...assetForm, warrantyExpiryDate: e.target.value })} />
            <Select label="Condition" value={assetForm.currentCondition} onChange={(e) => setAssetForm({ ...assetForm, currentCondition: e.target.value })}>
              <option value="excellent">Excellent</option>
              <option value="good">Good</option>
              <option value="fair">Fair</option>
              <option value="poor">Poor</option>
              <option value="damaged">Damaged</option>
              <option value="non_functional">Non-Functional</option>
            </Select>
            <Select label="Status" value={assetForm.status} onChange={(e) => setAssetForm({ ...assetForm, status: e.target.value })}>
              <option value="active">Active</option>
              <option value="under_maintenance">Under Maintenance</option>
              <option value="damaged">Damaged</option>
              <option value="transferred">Transferred</option>
              <option value="retired">Retired</option>
              <option value="disposed">Disposed</option>
            </Select>
            {!editingAsset && (
              <Select label="Assign Room (Optional)" value={assetForm.assignedRoomId} onChange={(e) => setAssetForm({ ...assetForm, assignedRoomId: e.target.value })}>
                <option value="">Unassigned / Store</option>
                {rooms.map((r) => <option key={r._id} value={r._id}>Room {r.roomNumber} (Floor {r.floor})</option>)}
              </Select>
            )}
            <Input label="Location" value={assetForm.assetLocation} onChange={(e) => setAssetForm({ ...assetForm, assetLocation: e.target.value })} />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-orvelle-muted">Images / Warranty Documents (Images or PDF)</label>
            <input
              type="file"
              multiple
              accept="image/*,application/pdf"
              onChange={(e) => setAssetFiles(Array.from(e.target.files || []))}
              className="block w-full text-xs text-orvelle-muted file:mr-3 file:rounded-lg file:border-0 file:bg-orvelle-cream file:px-3 file:py-1.5 file:font-semibold"
            />
          </div>

          <Input label="Notes" value={assetForm.notes} onChange={(e) => setAssetForm({ ...assetForm, notes: e.target.value })} />

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setIsAssetModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={submitting}>{submitting ? 'Saving...' : 'Save Asset'}</Button>
          </div>
        </form>
      </Modal>

      {/* MODAL: ASSIGN / TRANSFER / UNASSIGN */}
      <Modal
        isOpen={Boolean(actionModal.type)}
        onClose={() => setActionModal({ type: null, asset: null })}
        title={`${actionModal.type === 'assign' ? 'Assign' : actionModal.type === 'transfer' ? 'Transfer' : 'Unassign'} — ${actionModal.asset?.assetCode || ''}`}
      >
        <form onSubmit={handleAssetAction} className="space-y-4">
          {actionModal.type === 'assign' && (
            <Select label="Target Room *" required value={actionForm.roomId} onChange={(e) => setActionForm({ ...actionForm, roomId: e.target.value })}>
              <option value="">Select Room</option>
              {rooms.map((r) => <option key={r._id} value={r._id}>Room {r.roomNumber} (Floor {r.floor})</option>)}
            </Select>
          )}
          {actionModal.type === 'transfer' && (
            <Select label="Destination Room *" required value={actionForm.targetRoomId} onChange={(e) => setActionForm({ ...actionForm, targetRoomId: e.target.value })}>
              <option value="">Select Destination Room</option>
              {rooms.filter((r) => String(r._id) !== String(actionModal.asset?.assignedRoomId?._id || actionModal.asset?.assignedRoomId)).map((r) => (
                <option key={r._id} value={r._id}>Room {r.roomNumber} (Floor {r.floor})</option>
              ))}
            </Select>
          )}
          {actionModal.type === 'unassign' && (
            <Input label="Return Location" value={actionForm.location} onChange={(e) => setActionForm({ ...actionForm, location: e.target.value })} />
          )}
          <Select label="Current Condition" value={actionForm.condition} onChange={(e) => setActionForm({ ...actionForm, condition: e.target.value })}>
            <option value="excellent">Excellent</option>
            <option value="good">Good</option>
            <option value="fair">Fair</option>
            <option value="poor">Poor</option>
            <option value="damaged">Damaged</option>
          </Select>
          <Input label="Reason / Notes" value={actionForm.reason} onChange={(e) => setActionForm({ ...actionForm, reason: e.target.value })} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setActionModal({ type: null, asset: null })}>Cancel</Button>
            <Button type="submit" disabled={submitting}>Confirm</Button>
          </div>
        </form>
      </Modal>

      {/* MODAL: ASSET LIFECYCLE DETAIL */}
      <Modal
        isOpen={Boolean(detailData)}
        onClose={() => setDetailData(null)}
        title={detailData ? `${detailData.asset.assetCode} — ${detailData.asset.name}` : ''}
        maxWidth="max-w-3xl"
      >
        {detailData && (
          <div className="space-y-5 text-sm">
            <div className="grid grid-cols-2 gap-3 rounded-xl bg-orvelle-ivory p-4 text-xs sm:grid-cols-3">
              <div><span className="text-orvelle-muted">Category:</span> <strong>{detailData.asset.categoryId?.name || detailData.asset.categoryName}</strong></div>
              <div><span className="text-orvelle-muted">Status:</span> <strong className="capitalize">{detailData.asset.status.replace(/_/g, ' ')}</strong></div>
              <div><span className="text-orvelle-muted">Condition:</span> <strong className="capitalize">{detailData.asset.currentCondition.replace(/_/g, ' ')}</strong></div>
              <div><span className="text-orvelle-muted">Purchase Cost:</span> <strong>{currencySymbol}{detailData.asset.purchaseCost || 0}</strong></div>
              <div><span className="text-orvelle-muted">Repair Spend:</span> <strong>{currencySymbol}{detailData.asset.totalRepairExpenditure || 0}</strong></div>
              <div><span className="text-orvelle-muted">Warranty Expiry:</span> <strong>{detailData.asset.warrantyExpiryDate ? dayjs(detailData.asset.warrantyExpiryDate).format('DD MMM YYYY') : 'N/A'}</strong></div>
            </div>

            <div>
              <h4 className="mb-2 text-xs font-bold uppercase text-orvelle-muted">Room Assignment History ({detailData.assignments.length})</h4>
              <div className="divide-y divide-orvelle-border/50 rounded-lg border border-orvelle-border text-xs">
                {detailData.assignments.length === 0 ? (
                  <p className="p-3 text-orvelle-muted">No room assignments recorded.</p>
                ) : detailData.assignments.map((a) => (
                  <div key={a._id} className="flex items-center justify-between px-3 py-2">
                    <div>
                      <strong>Room {a.roomId?.roomNumber || a.roomNumberSnapshot}</strong>
                      <span className="ml-2 text-orvelle-muted">{dayjs(a.assignedAt).format('DD MMM YY')} {a.unassignedAt ? `-> ${dayjs(a.unassignedAt).format('DD MMM YY')}` : '(Current)'}</span>
                      {a.reason && <div className="text-[11px] text-orvelle-muted">{a.reason}</div>}
                    </div>
                    <Badge variant={a.isActive ? 'success' : 'secondary'}>{a.isActive ? 'Active' : 'Historical'}</Badge>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h4 className="mb-2 text-xs font-bold uppercase text-orvelle-muted">Lifecycle Timeline ({detailData.history.length})</h4>
              <div className="max-h-56 overflow-y-auto divide-y divide-orvelle-border/50 rounded-lg border border-orvelle-border text-xs">
                {detailData.history.map((h) => (
                  <div key={h._id} className="px-3 py-2">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold capitalize text-orvelle-primary">{h.eventType.replace(/_/g, ' ')}</span>
                      <span className="text-orvelle-muted">{dayjs(h.eventDate).format('DD MMM YY h:mm A')}</span>
                    </div>
                    <p className="text-orvelle-muted">{h.notes} {h.performedBy?.name ? `— by ${h.performedBy.name}` : ''}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* MODAL: ADD ASSET CATEGORY */}
      <Modal isOpen={isCatModalOpen} onClose={() => setIsCatModalOpen(false)} title="Add Asset Category">
        <form onSubmit={handleCreateCategory} className="space-y-4">
          <Input label="Category Name *" required value={catForm.name} onChange={(e) => setCatForm({ ...catForm, name: e.target.value })} />
          <Input label="Description" value={catForm.description} onChange={(e) => setCatForm({ ...catForm, description: e.target.value })} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setIsCatModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={submitting}>Create Category</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default AssetsPage;
