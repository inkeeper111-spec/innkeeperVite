import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import { ArrowLeft, Download, History } from 'lucide-react';
import api, { showApiErrorToast } from '../../api/axios';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { Select } from '../../components/ui/Select';
import { DataSkeleton } from '../../components/ui/DataSkeleton';

const STATUS_OPTIONS = [
  { value: 'ALL', label: 'All statuses' },
  { value: 'Success', label: 'Success' },
  { value: 'Partially Success', label: 'Partially Success' },
  { value: 'Failed', label: 'Failed' },
  { value: 'Processing', label: 'Processing' }
];

const statusClass = (status) => {
  if (status === 'Success') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (status === 'Partially Success') return 'bg-amber-50 text-amber-800 border-amber-200';
  if (status === 'Failed') return 'bg-rose-50 text-rose-700 border-rose-200';
  if (status === 'Processing') return 'bg-sky-50 text-sky-700 border-sky-200';
  return 'bg-slate-100 text-slate-700 border-slate-200';
};

const isoDate = (date) => {
  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

const downloadBlob = (blob, filename) => {
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
};

const readBlobMessage = async (error, fallback) => {
  const data = error?.response?.data;
  if (data instanceof Blob) {
    try {
      const parsed = JSON.parse(await data.text());
      if (parsed?.message) return parsed.message;
    } catch {
      return fallback;
    }
  }
  return error?.response?.data?.message || fallback;
};

export const RawMaterialBulkUploadLogsPage = () => {
  const navigate = useNavigate();
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('ALL');
  const [fromDate, setFromDate] = useState(() => {
    const date = new Date();
    date.setDate(date.getDate() - 30);
    return isoDate(date);
  });
  const [toDate, setToDate] = useState(() => isoDate(new Date()));
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [pagination, setPagination] = useState({ totalRecords: 0, totalPages: 1, currentPage: 1 });
  const [downloadingId, setDownloadingId] = useState('');
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [showSuccessful, setShowSuccessful] = useState(false);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/inventory/raw-materials/bulk-upload/logs', {
        params: {
          status,
          fromDate,
          toDate,
          page,
          limit: pageSize
        },
        skipToast: true
      });
      setLogs(data.data || []);
      setPagination(data.pagination || { totalRecords: 0, totalPages: 1, currentPage: 1 });
    } catch (error) {
      setLogs([]);
      showApiErrorToast(error, 'Could not load bulk upload logs.');
    } finally {
      setLoading(false);
    }
  }, [fromDate, page, pageSize, status, toDate]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const openDetail = async (log) => {
    setShowSuccessful(false);
    setDetail({ ...log, rowResults: [] });
    setDetailLoading(true);
    try {
      const { data } = await api.get(`/inventory/raw-materials/bulk-upload/logs/${log._id}`, { skipToast: true });
      setDetail(data.data);
    } catch (error) {
      showApiErrorToast(error, 'Could not load upload details.');
      setDetail(null);
    } finally {
      setDetailLoading(false);
    }
  };

  const downloadFailed = async (log) => {
    setDownloadingId(log._id);
    try {
      const response = await api.get(`/inventory/raw-materials/bulk-upload/logs/${log._id}/failed-file`, {
        responseType: 'blob',
        skipToast: true
      });
      const baseName = String(log.fileName || 'raw-materials').replace(/\.(csv|xlsx|xls)$/i, '');
      downloadBlob(response.data, `Failed_${baseName}.xlsx`);
    } catch (error) {
      showApiErrorToast(error, await readBlobMessage(error, 'Could not download failed records.'));
    } finally {
      setDownloadingId('');
    }
  };

  const visibleRows = (detail?.rowResults || []).filter((row) => showSuccessful || row.status !== 'Success');

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <button type="button" onClick={() => navigate('/inventory/raw-materials/bulk-upload')} aria-label="Back to bulk upload" className="mt-1 rounded-lg p-2 text-slate-500 hover:bg-white hover:text-slate-900">
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-700">Inventory setup</p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">Raw Material Bulk Upload Logs</h1>
            <p className="mt-1 text-sm text-slate-500">Review who uploaded each file and download the rows that were not imported.</p>
          </div>
        </div>
        <Button variant="secondary" icon={ArrowLeft} onClick={() => navigate('/inventory/raw-materials/bulk-upload')}>Back to upload</Button>
      </div>

      <Card>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Select label="Status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }} options={STATUS_OPTIONS} />
          <Input label="From" type="date" value={fromDate} max={toDate} onChange={(event) => { setFromDate(event.target.value); setPage(1); }} />
          <Input label="To" type="date" value={toDate} min={fromDate} onChange={(event) => { setToDate(event.target.value); setPage(1); }} />
          <Select
            label="Rows"
            value={String(pageSize)}
            onChange={(event) => { setPageSize(Number(event.target.value)); setPage(1); }}
            options={[{ value: '10', label: '10' }, { value: '25', label: '25' }, { value: '50', label: '50' }]}
          />
        </div>
      </Card>

      <Card title="Upload history" subtitle={`${pagination.totalRecords || 0} uploads`}>
        {loading ? <DataSkeleton rows={5} columns={6} label="Loading upload logs" /> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs uppercase text-slate-400">
                  <th className="pb-3 pr-3">Upload date</th>
                  <th className="pb-3 pr-3">File name</th>
                  <th className="pb-3 pr-3 text-center">Total</th>
                  <th className="pb-3 pr-3 text-center">Success</th>
                  <th className="pb-3 pr-3 text-center">Failed</th>
                  <th className="pb-3 pr-3 text-center">Duplicate</th>
                  <th className="pb-3 pr-3">Uploaded by</th>
                  <th className="pb-3 pr-3">Status</th>
                  <th className="pb-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((log) => (
                  <tr key={log._id}>
                    <td className="py-3 pr-3 whitespace-nowrap">{log.createdAt ? dayjs(log.createdAt).format('DD MMM YYYY, hh:mm A') : '—'}</td>
                    <td className="max-w-[220px] py-3 pr-3 break-words">{log.fileName || '—'}</td>
                    <td className="py-3 pr-3 text-center">{log.totalRows || 0}</td>
                    <td className="py-3 pr-3 text-center font-semibold text-emerald-700">{log.successCount || 0}</td>
                    <td className="py-3 pr-3 text-center font-semibold text-rose-700">{log.failedCount || 0}</td>
                    <td className="py-3 pr-3 text-center font-semibold text-amber-700">{log.duplicateCount || 0}</td>
                    <td className="py-3 pr-3">{log.uploadedByName || '—'}</td>
                    <td className="py-3 pr-3">
                      <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusClass(log.uploadStatus)}`}>{log.uploadStatus || '—'}</span>
                    </td>
                    <td className="py-3 text-right">
                      <div className="flex justify-end gap-2">
                        <Button size="sm" variant="outline" onClick={() => openDetail(log)}>View errors</Button>
                        <Button size="sm" variant="ghost" icon={Download} loading={downloadingId === log._id} disabled={!log.hasFailedFile} onClick={() => downloadFailed(log)}>Failed file</Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!logs.length && (
              <div className="flex flex-col items-center gap-2 py-10 text-slate-500">
                <History className="h-8 w-8 text-slate-300" />
                <p className="text-sm">{status !== 'ALL' ? `No logs with status "${status}".` : 'No raw material bulk upload logs found.'}</p>
              </div>
            )}
          </div>
        )}
        <div className="mt-4 flex items-center justify-between text-sm text-slate-500">
          <span>Page {pagination.currentPage || page} of {pagination.totalPages || 1}</span>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))}>Previous</Button>
            <Button size="sm" variant="outline" disabled={page >= (pagination.totalPages || 1)} onClick={() => setPage((current) => current + 1)}>Next</Button>
          </div>
        </div>
      </Card>

      <Modal
        isOpen={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail?.fileName || 'Upload details'}
        subtitle={detail ? `${detail.uploadStatus || ''} · ${dayjs(detail.createdAt).format('DD MMM YYYY, hh:mm A')} · ${detail.uploadedByName || 'Unknown user'}` : ''}
        maxWidth="max-w-4xl"
      >
        {detailLoading ? <DataSkeleton rows={4} columns={4} label="Loading row errors" /> : (
          <div className="space-y-3">
            <label className="flex items-center gap-2 text-sm text-slate-600">
              <input type="checkbox" checked={showSuccessful} onChange={(event) => setShowSuccessful(event.target.checked)} />
              Show successfully imported rows
            </label>
            <div className="max-h-[50vh] overflow-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-xs uppercase text-slate-400">
                    <th className="pb-2 pr-3">Row</th>
                    <th className="pb-2 pr-3">Material</th>
                    <th className="pb-2 pr-3">Status</th>
                    <th className="pb-2">Error reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleRows.map((row) => (
                    <tr key={`${row.rowNumber}-${row.status}`}>
                      <td className="py-2 pr-3">{row.rowNumber}</td>
                      <td className="py-2 pr-3">{row.materialName || '—'}</td>
                      <td className="py-2 pr-3">
                        <span className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-semibold ${statusClass(row.status)}`}>{row.status}</span>
                      </td>
                      <td className="py-2 text-slate-600">{(row.messages || []).join(' ')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!visibleRows.length && <p className="py-6 text-center text-sm text-slate-500">No row errors for this upload.</p>}
            </div>
            {detail?.hasFailedFile && (
              <div className="flex justify-end">
                <Button variant="outline" icon={Download} loading={downloadingId === detail._id} onClick={() => downloadFailed(detail)}>Download failed records</Button>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};

export default RawMaterialBulkUploadLogsPage;
