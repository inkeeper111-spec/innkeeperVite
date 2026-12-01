import React, { useState, useEffect } from 'react';
import api, { showApiErrorToast } from '../../api/axios';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { CheckCircle2, ClipboardCheck } from 'lucide-react';

const CHECKLIST_ITEMS = [
  { key: 'toiletriesVerified', label: 'Toiletries verified' },
  { key: 'linenVerified', label: 'Linen & towels verified' },
  { key: 'minibarChecked', label: 'Minibar consumption checked' },
  { key: 'waterBottlesVerified', label: 'Water bottles verified' },
  { key: 'televisionInspected', label: 'Television inspected' },
  { key: 'acInspected', label: 'Air conditioner inspected' },
  { key: 'furnitureInspected', label: 'Furniture inspected' },
  { key: 'electricalInspected', label: 'Electrical equipment inspected' },
  { key: 'missingDamagedReported', label: 'Missing & damaged items reported' }
];

export const RoomInspectionModal = ({ isOpen, onClose, task, isSupervisor, onCompleted }) => {
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [existingInspection, setExistingInspection] = useState(null);
  const [checklist, setChecklist] = useState({});
  const [invRows, setInvRows] = useState([]);
  const [assetRows, setAssetRows] = useState([]);
  const [remarks, setRemarks] = useState('');
  const [files, setFiles] = useState([]);
  const [supervisorRemarks, setSupervisorRemarks] = useState('');

  useEffect(() => {
    if (!isOpen || !task?._id) return;
    const loadContext = async () => {
      try {
        setLoading(true);
        const res = await api.get(`/housekeeping/tasks/${task._id}/inspection`);
        if (res.data.success) {
          const { inspection, roomInventory, roomAssets } = res.data.data;
          setExistingInspection(inspection || null);
          setChecklist(inspection?.checklist || {});
          setRemarks(inspection?.remarks || '');
          setInvRows(
            (roomInventory || []).map((ri) => ({
              itemId: ri.itemId?._id || ri.itemId,
              itemName: ri.itemId?.itemName || 'Item',
              baseUnit: ri.itemId?.baseUnit || '',
              standardQuantity: ri.standardQuantity,
              availableQuantity: ri.availableQuantity,
              consumedQuantity: 0,
              damagedQuantity: 0,
              missingQuantity: 0,
              replenishedQuantity: 0,
              notes: ''
            }))
          );
          setAssetRows(
            (roomAssets || []).map((a) => ({
              assetId: a._id,
              assetCode: a.assetCode,
              assetName: a.name,
              condition: a.currentCondition || 'good',
              isDamaged: false,
              damageNotes: '',
              createMaintenanceTicket: true
            }))
          );
        }
      } catch (err) {
        showApiErrorToast(err, 'Failed to load room inspection context.');
      } finally {
        setLoading(false);
      }
    };
    loadContext();
  }, [isOpen, task?._id]);

  const handleSubmitInspection = async (e) => {
    e.preventDefault();
    if (submitting || !task) return;
    try {
      setSubmitting(true);
      const fd = new FormData();
      fd.append('housekeepingTaskId', task._id);
      fd.append('roomId', task.roomId?._id || task.roomId);
      fd.append('inspectionType', task.taskType === 'checkout_cleaning' ? 'checkout' : 'routine');
      fd.append('checklist', JSON.stringify(checklist));
      fd.append('inventoryChecks', JSON.stringify(invRows));
      fd.append('assetChecks', JSON.stringify(assetRows));
      fd.append('remarks', remarks);
      fd.append('submitForVerification', 'true');
      for (const f of files) fd.append('attachments', f);

      const res = await api.post('/housekeeping/inspections', fd, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      if (res.data.success) {
        onCompleted?.(res.data.message);
        onClose();
      }
    } catch (err) {
      showApiErrorToast(err, 'Failed to submit room inspection.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerify = async (approved) => {
    if (!existingInspection || submitting) return;
    try {
      setSubmitting(true);
      const res = await api.post(`/housekeeping/inspections/${existingInspection._id}/verify`, {
        approved,
        supervisorRemarks
      });
      if (res.data.success) {
        onCompleted?.(res.data.message);
        onClose();
      }
    } catch (err) {
      showApiErrorToast(err, 'Failed to verify inspection.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Room ${task?.roomId?.roomNumber || ''} — Checkout & Asset Inspection`}
      subtitle="Verify room inventory, inspect assigned assets, and submit for supervisor verification."
      maxWidth="max-w-4xl"
    >
      {loading ? (
        <p className="py-6 text-center text-sm text-orvelle-muted">Loading room inventory and assigned assets...</p>
      ) : existingInspection && existingInspection.status !== 'rejected' ? (
        <div className="space-y-4 text-sm">
          <div className="flex items-center justify-between rounded-xl bg-orvelle-ivory p-4">
            <div className="flex items-center gap-2">
              <ClipboardCheck className="h-5 w-5 text-orvelle-primary" />
              <div>
                <div className="font-bold text-orvelle-primary">Inspection Status: {existingInspection.status.toUpperCase()}</div>
                <div className="text-xs text-orvelle-muted">Inspected by {existingInspection.inspectedBy?.name || 'Staff'}</div>
              </div>
            </div>
            <Badge variant={existingInspection.status === 'verified' ? 'success' : 'warning'}>
              {existingInspection.status}
            </Badge>
          </div>
          {existingInspection.remarks && (
            <p className="rounded-lg border border-orvelle-border p-3 text-xs"><strong>Staff Remarks:</strong> {existingInspection.remarks}</p>
          )}
          {isSupervisor && existingInspection.status === 'submitted' && (
            <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
              <Input
                label="Supervisor Remarks"
                value={supervisorRemarks}
                onChange={(e) => setSupervisorRemarks(e.target.value)}
                placeholder="Optional approval or rejection notes"
              />
              <div className="flex justify-end gap-2">
                <Button variant="outline" size="sm" onClick={() => handleVerify(false)} disabled={submitting}>Reject for Rework</Button>
                <Button size="sm" onClick={() => handleVerify(true)} disabled={submitting}>
                  <CheckCircle2 className="mr-1.5 h-4 w-4" /> Verify & Mark Room Ready
                </Button>
              </div>
            </div>
          )}
          <div className="flex justify-end">
            <Button variant="outline" onClick={onClose}>Close</Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmitInspection} className="space-y-5">
          {/* 1. Inspection Checklist */}
          <div>
            <h4 className="mb-2 text-xs font-bold uppercase text-orvelle-muted">Inspection Checklist</h4>
            <div className="grid grid-cols-1 gap-2 rounded-xl border border-orvelle-border p-3 sm:grid-cols-3">
              {CHECKLIST_ITEMS.map((item) => (
                <label key={item.key} className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(checklist[item.key])}
                    onChange={(e) => setChecklist({ ...checklist, [item.key]: e.target.checked })}
                  />
                  {item.label}
                </label>
              ))}
            </div>
          </div>

          {/* 2. Room Inventory Verification */}
          <div>
            <h4 className="mb-2 text-xs font-bold uppercase text-orvelle-muted">Room-Wise Inventory ({invRows.length})</h4>
            {invRows.length === 0 ? (
              <p className="rounded-lg border border-dashed border-orvelle-border p-3 text-xs text-orvelle-muted">
                No room inventory allocated to this room yet.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-orvelle-border">
                <table className="w-full text-left text-xs">
                  <thead className="bg-orvelle-ivory text-orvelle-muted">
                    <tr>
                      <th className="px-2 py-2">Item</th>
                      <th className="px-2 py-2">Std / Avail</th>
                      <th className="px-2 py-2">Consumed</th>
                      <th className="px-2 py-2">Damaged</th>
                      <th className="px-2 py-2">Missing</th>
                      <th className="px-2 py-2">Replenish</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-orvelle-border/50">
                    {invRows.map((row, idx) => (
                      <tr key={row.itemId}>
                        <td className="px-2 py-1.5 font-medium">{row.itemName}</td>
                        <td className="px-2 py-1.5">{row.standardQuantity} / <strong>{row.availableQuantity}</strong></td>
                        {['consumedQuantity', 'damagedQuantity', 'missingQuantity', 'replenishedQuantity'].map((field) => (
                          <td key={field} className="px-2 py-1.5">
                            <input
                              type="number"
                              min="0"
                              className="w-16 rounded border border-orvelle-border px-1.5 py-1 text-xs"
                              value={row[field]}
                              onChange={(e) => {
                                const next = [...invRows];
                                next[idx][field] = Number(e.target.value || 0);
                                setInvRows(next);
                              }}
                            />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* 3. Assigned Assets Inspection */}
          <div>
            <h4 className="mb-2 text-xs font-bold uppercase text-orvelle-muted">Assigned Room Assets ({assetRows.length})</h4>
            {assetRows.length === 0 ? (
              <p className="rounded-lg border border-dashed border-orvelle-border p-3 text-xs text-orvelle-muted">
                No fixed assets assigned to this room.
              </p>
            ) : (
              <div className="space-y-2">
                {assetRows.map((a, idx) => (
                  <div key={a.assetId} className="grid grid-cols-1 gap-2 rounded-lg border border-orvelle-border p-2.5 text-xs sm:grid-cols-4 sm:items-center">
                    <div>
                      <div className="font-semibold text-orvelle-primary">{a.assetName}</div>
                      <div className="font-mono text-[11px] text-orvelle-muted">{a.assetCode}</div>
                    </div>
                    <Select
                      value={a.condition}
                      onChange={(e) => {
                        const next = [...assetRows];
                        next[idx].condition = e.target.value;
                        next[idx].isDamaged = ['damaged', 'non_functional'].includes(e.target.value);
                        setAssetRows(next);
                      }}
                    >
                      <option value="excellent">Excellent</option>
                      <option value="good">Good</option>
                      <option value="fair">Fair</option>
                      <option value="poor">Poor</option>
                      <option value="damaged">Damaged</option>
                      <option value="non_functional">Non-Functional</option>
                    </Select>
                    <label className="flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={a.isDamaged}
                        onChange={(e) => {
                          const next = [...assetRows];
                          next[idx].isDamaged = e.target.checked;
                          setAssetRows(next);
                        }}
                      />
                      Damaged (Auto-ticket)
                    </label>
                    <Input
                      placeholder="Damage notes..."
                      value={a.damageNotes}
                      onChange={(e) => {
                        const next = [...assetRows];
                        next[idx].damageNotes = e.target.value;
                        setAssetRows(next);
                      }}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input label="Staff Remarks" value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="Notes for supervisor" />
            <div>
              <label className="mb-1 block text-xs font-semibold text-orvelle-muted">Photo Attachments</label>
              <input type="file" multiple accept="image/*" onChange={(e) => setFiles(Array.from(e.target.files || []))} className="text-xs" />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={submitting}>{submitting ? 'Submitting...' : 'Submit Inspection for Verification'}</Button>
          </div>
        </form>
      )}
    </Modal>
  );
};
