import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { MapPin, Pencil, Plus, ToggleLeft, ToggleRight } from 'lucide-react';
import api, { showApiErrorToast } from '../../api/axios';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { DataSkeleton } from '../../components/ui/DataSkeleton';
import { Modal } from '../../components/ui/Modal';
import { Select } from '../../components/ui/Select';
import { useAuth } from '../../contexts/AuthContext';
import { useCurrency } from '../../hooks/useCurrency';

const EMPTY_FORM = { locationName: '', locationTypeId: '', description: '' };

const formatQuantity = (value) => Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 3 });

export const StorageLocationMasterPage = () => {
  const { user } = useAuth();
  const { formatCurrency } = useCurrency();
  const canWrite = ['hotel_admin', 'super_admin'].includes(user?.role)
    || user?.permissions?.['storage_locations.create'] === true
    || user?.permissions?.['storage_locations.update'] === true;
  const [types, setTypes] = useState([]);
  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedLocationId, setSelectedLocationId] = useState('');
  const [stock, setStock] = useState(null);
  const [stockLoading, setStockLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [typeResponse, locationResponse] = await Promise.all([
        api.get('/inventory/storage-location-types'),
        api.get('/inventory/storage-locations', { params: { includeInactive: 'true' } })
      ]);
      setTypes(typeResponse.data.data || []);
      setLocations(locationResponse.data.data || []);
    } catch (error) {
      showApiErrorToast(error, 'Failed to load storage location master');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const visibleLocations = useMemo(() => locations.filter((location) => {
    const matchesType = !typeFilter || String(location.locationTypeId?._id) === typeFilter;
    const searchText = `${location.locationName} ${location.description || ''} ${location.locationTypeId?.name || ''}`.toLowerCase();
    return matchesType && searchText.includes(search.trim().toLowerCase());
  }), [locations, search, typeFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM, locationTypeId: typeFilter || types[0]?._id || '' });
    setModalOpen(true);
  };

  const openEdit = (location) => {
    setEditing(location);
    setForm({
      locationName: location.locationName,
      locationTypeId: String(location.locationTypeId?._id || ''),
      description: location.description || ''
    });
    setModalOpen(true);
  };

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await api.patch(`/inventory/storage-locations/${editing._id}`, form);
      } else {
        await api.post('/inventory/storage-locations', form);
      }
      setModalOpen(false);
      await load();
    } catch (error) {
      showApiErrorToast(error, 'Failed to save storage location');
    } finally {
      setSaving(false);
    }
  };

  const openStock = async (location) => {
    if (!location.isActive) return;
    setSelectedLocationId(location._id);
    setStockLoading(true);
    setStock(null);
    try {
      const response = await api.get(`/inventory/storage-locations/${location._id}/stock`);
      setStock(response.data.data);
    } catch (error) {
      setSelectedLocationId('');
      showApiErrorToast(error, 'Failed to load location stock');
    } finally {
      setStockLoading(false);
    }
  };

  const toggleActive = async (location) => {
    try {
      await api.patch(`/inventory/storage-locations/${location._id}`, { isActive: !location.isActive });
      await load();
    } catch (error) {
      showApiErrorToast(error, 'Failed to update storage location');
    }
  };

  if (loading) return <DataSkeleton variant="page" rows={4} columns={4} label="Loading storage locations" />;

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-orvelle-champagne">
            <MapPin size={16} /> Inventory settings
          </div>
          <h1 className="text-2xl font-bold text-orvelle-primary sm:text-3xl">Storage locations</h1>
          <p className="mt-1 max-w-2xl text-sm text-orvelle-muted">
            Manage hotel storage areas once and select them consistently across stock, purchasing, verification, and production.
          </p>
        </div>
        {canWrite && (
          <Button onClick={openCreate} disabled={!types.length}>
            <Plus size={16} className="mr-2" /> Add location
          </Button>
        )}
      </header>

      <Card className="space-y-4 p-4 sm:p-5">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_260px]">
          <Input
            label="Search locations"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search name, type, or description"
          />
          <Select
            label="Location type"
            value={typeFilter}
            onChange={(event) => setTypeFilter(event.target.value)}
            options={[
              { label: 'All types', value: '' },
              ...types.map((type) => ({ label: type.name, value: String(type._id) }))
            ]}
          />
        </div>
      </Card>

      {visibleLocations.length === 0 ? (
        <Card className="p-10 text-center">
          <MapPin className="mx-auto mb-3 text-orvelle-champagne" size={28} />
          <h2 className="font-semibold text-orvelle-primary">No storage locations found</h2>
          <p className="mt-1 text-sm text-orvelle-muted">Create a location or adjust your search filters.</p>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visibleLocations.map((location) => (
            <div
              key={location._id}
              onClick={() => openStock(location)}
              className={`flex min-w-0 flex-col gap-4 rounded-xl border border-orvelle-border/80 bg-white p-4 shadow-sm sm:p-5 ${location.isActive ? 'cursor-pointer' : ''} ${selectedLocationId === location._id ? 'ring-2 ring-orvelle-champagne' : ''}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="rounded-xl bg-orvelle-champagne/10 p-2.5 text-orvelle-champagne">
                    <MapPin size={18} />
                  </span>
                  <div className="min-w-0">
                    <h2 className="break-words font-semibold text-orvelle-primary">{location.locationName}</h2>
                    <p className="mt-0.5 text-sm text-orvelle-muted">{location.locationTypeId?.name || 'Storage'}</p>
                  </div>
                </div>
                <Badge variant={location.isActive ? 'success' : 'neutral'}>{location.isActive ? 'Active' : 'Inactive'}</Badge>
              </div>
              <p className="min-h-10 break-words text-sm text-orvelle-muted">
                {location.description || 'No description provided.'}
              </p>
              {location.isActive && (
                <p className="text-xs font-semibold text-orvelle-champagne">View items, quantities, and prices</p>
              )}
              {canWrite && <div className="mt-auto flex flex-wrap justify-end gap-2 border-t border-orvelle-border/60 pt-3" onClick={(event) => event.stopPropagation()}>
                <Button variant="outline" size="sm" onClick={() => openEdit(location)}>
                  <Pencil size={14} className="mr-1.5" /> Edit
                </Button>
                <Button variant="outline" size="sm" onClick={() => toggleActive(location)}>
                  {location.isActive ? <ToggleRight size={15} className="mr-1.5" /> : <ToggleLeft size={15} className="mr-1.5" />}
                  {location.isActive ? 'Deactivate' : 'Activate'}
                </Button>
              </div>}
            </div>
          ))}
        </div>
      )}

      {(stockLoading || stock) && (
        <Card className="overflow-hidden p-4 sm:p-5">
          <div className="mb-4 flex flex-col gap-3 min-[480px]:flex-row min-[480px]:items-start min-[480px]:justify-between">
            <div className="min-w-0 flex-1 [overflow-wrap:normal]">
              <h2 className="text-lg font-semibold text-orvelle-primary sm:text-xl">
                {stock?.locationName || 'Location stock'}
              </h2>
              <p className="mt-1 text-sm leading-5 text-orvelle-muted">
                Received quantity is what entered this location. Used is the amount no longer remaining. Current value uses each batch unit cost.
              </p>
            </div>
            <Button variant="outline" size="sm" className="shrink-0 self-start whitespace-nowrap" onClick={() => { setSelectedLocationId(''); setStock(null); }}>Close</Button>
          </div>
          {stockLoading ? (
            <DataSkeleton rows={4} columns={6} label="Loading location stock" />
          ) : stock.items.length === 0 ? (
            <p className="rounded-xl border border-dashed border-orvelle-border px-4 py-8 text-center text-sm text-orvelle-muted">
              No items are recorded at this location.
            </p>
          ) : (
            <div className="table-scroll">
              <table className="w-full min-w-[44rem] text-left text-sm [overflow-wrap:normal]">
                <thead className="border-b border-orvelle-border text-xs uppercase tracking-wide text-orvelle-muted">
                  <tr>
                    <th className="whitespace-nowrap px-3 py-2 font-semibold">Item</th>
                    <th className="whitespace-nowrap px-3 py-2 font-semibold">Received</th>
                    <th className="whitespace-nowrap px-3 py-2 font-semibold">Used</th>
                    <th className="whitespace-nowrap px-3 py-2 font-semibold">Current</th>
                    <th className="whitespace-nowrap px-3 py-2 font-semibold">Unit cost</th>
                    <th className="whitespace-nowrap px-3 py-2 font-semibold">Current value</th>
                    <th className="whitespace-nowrap px-3 py-2 font-semibold">Purchase value</th>
                  </tr>
                </thead>
                <tbody>
                  {stock.items.map((item) => (
                    <tr key={item.itemId} className="border-b border-orvelle-border/60">
                      <td className="px-3 py-3">
                        <p className="whitespace-nowrap font-medium text-orvelle-primary">{item.itemName}</p>
                        <p className="whitespace-nowrap text-xs text-orvelle-muted">{item.itemCode ? `${item.itemCode} · ` : ''}{item.batchCount} batch{item.batchCount === 1 ? '' : 'es'}</p>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3">{formatQuantity(item.receivedQuantity)} {item.unit}</td>
                      <td className="whitespace-nowrap px-3 py-3">{formatQuantity(item.usedQuantity)} {item.unit}</td>
                      <td className="whitespace-nowrap px-3 py-3 font-medium">{formatQuantity(item.currentQuantity)} {item.unit}</td>
                      <td className="whitespace-nowrap px-3 py-3">{formatCurrency(item.averageUnitCost)}</td>
                      <td className="whitespace-nowrap px-3 py-3">{formatCurrency(item.currentValue)}</td>
                      <td className="whitespace-nowrap px-3 py-3">{formatCurrency(item.purchaseValue)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td className="whitespace-nowrap px-3 py-3 font-semibold text-orvelle-primary" colSpan={5}>Total current value</td>
                    <td className="whitespace-nowrap px-3 py-3 font-semibold text-orvelle-primary" colSpan={2}>{formatCurrency(stock.currentValue)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </Card>
      )}

      {canWrite && <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit storage location' : 'Add storage location'}
        subtitle="Location types are predefined and shared across the hotel."
      >
        <form onSubmit={save} className="space-y-4">
          <Select
            label="Location type"
            required
            searchable
            value={form.locationTypeId}
            onChange={(event) => setForm({ ...form, locationTypeId: event.target.value })}
            options={types.map((type) => ({ label: type.name, value: String(type._id) }))}
          />
          <Input
            label="Location name"
            required
            maxLength={120}
            value={form.locationName}
            onChange={(event) => setForm({ ...form, locationName: event.target.value })}
            placeholder="e.g. Kitchen Store - Ground Floor"
          />
          <Input
            label="Description"
            maxLength={500}
            value={form.description}
            onChange={(event) => setForm({ ...form, description: event.target.value })}
            placeholder="Optional notes about this location"
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Saving...' : editing ? 'Save changes' : 'Create location'}</Button>
          </div>
        </form>
      </Modal>}
    </div>
  );
};
