import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, CloudUpload, Download, FileSpreadsheet, History, X } from 'lucide-react';
import api, { showApiErrorToast } from '../../api/axios';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';

const MAX_FILE_SIZE_MB = 10;
const ACCEPTED_EXTENSIONS = ['xlsx', 'xls', 'csv'];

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

const summaryTone = (summary) => {
  if (!summary) return '';
  if (summary.successCount === summary.totalRecords && summary.totalRecords > 0) {
    return 'border-emerald-200 bg-emerald-50 text-emerald-900';
  }
  if (summary.successCount > 0) return 'border-amber-200 bg-amber-50 text-amber-950';
  return 'border-rose-200 bg-rose-50 text-rose-900';
};

export const RawMaterialBulkUploadPage = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const fileInputRef = useRef(null);
  const canManage = ['hotel_admin', 'super_admin'].includes(user?.role)
    || user?.permissions?.['raw_materials.create'] === true
    || user?.permissions?.['raw_materials.update'] === true;
  const [selectedFile, setSelectedFile] = useState(null);
  const [isDownloading, setIsDownloading] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [summary, setSummary] = useState(null);

  const extensionOf = (file) => file?.name.split('.').pop()?.toLowerCase() || '';

  const validateFile = (file) => {
    if (!file) {
      showApiErrorToast(new Error('Choose a file before uploading'), 'Choose a file before uploading.');
      return false;
    }
    if (!ACCEPTED_EXTENSIONS.includes(extensionOf(file))) {
      showApiErrorToast(new Error('Unsupported file'), 'Unsupported file format. Please upload .xlsx, .xls, or .csv.');
      return false;
    }
    if (file.size / (1024 * 1024) > MAX_FILE_SIZE_MB) {
      showApiErrorToast(new Error('File too large'), `File size exceeds the ${MAX_FILE_SIZE_MB}MB limit.`);
      return false;
    }
    return true;
  };

  const chooseFile = (file) => {
    if (!validateFile(file)) {
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    setSelectedFile(file);
    setSummary(null);
  };

  const downloadTemplate = async (format) => {
    setIsDownloading(format);
    try {
      const response = await api.get('/inventory/raw-materials/bulk-upload/template', {
        params: format === 'csv' ? { format: 'csv' } : {},
        responseType: 'blob',
        skipToast: true
      });
      downloadBlob(response.data, format === 'csv'
        ? 'Raw_Material_Bulk_Upload_Template.csv'
        : 'Raw_Material_Bulk_Upload_Template.xlsx');
    } catch (error) {
      showApiErrorToast(error, await readBlobMessage(error, 'Could not download the template.'));
    } finally {
      setIsDownloading('');
    }
  };

  const uploadFile = async () => {
    if (!validateFile(selectedFile)) return;
    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      const { data } = await api.post('/inventory/raw-materials/bulk-upload', formData, { skipToast: true });
      setSummary(data);
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      const rowMessages = (data?.rowErrors || [])
        .map((row) => (row.messages || []).filter(Boolean).join(' '))
        .filter(Boolean);
      if (data?.successCount > 0) {
        showToast('success', data?.message || 'Raw materials uploaded successfully.');
      }
      if (data?.failedCount > 0 || data?.duplicateCount > 0 || data?.successCount === 0) {
        showToast('error', [data?.message, ...rowMessages].filter(Boolean).join(' ')
          || 'No raw materials were imported.');
      }
    } catch (error) {
      showApiErrorToast(error, 'Could not upload raw materials.');
    } finally {
      setIsUploading(false);
    }
  };

  const downloadFailed = async () => {
    if (!summary?.logId) return;
    try {
      const response = await api.get(`/inventory/raw-materials/bulk-upload/logs/${summary.logId}/failed-file`, {
        responseType: 'blob',
        skipToast: true
      });
      downloadBlob(response.data, 'Failed_Raw_Materials.xlsx');
    } catch (error) {
      showApiErrorToast(error, await readBlobMessage(error, 'Could not download failed records.'));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <button type="button" onClick={() => navigate('/inventory/raw-materials')} aria-label="Back to raw materials" className="mt-1 rounded-lg p-2 text-slate-500 hover:bg-white hover:text-slate-900">
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-700">Inventory setup</p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">Bulk Upload Raw Materials</h1>
            <p className="mt-1 text-sm text-slate-500">Import raw materials from the template. Invalid rows are skipped and listed with the reason.</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" icon={History} onClick={() => navigate('/inventory/raw-materials/bulk-upload/logs')}>View logs</Button>
          <Button variant="secondary" icon={ArrowLeft} onClick={() => navigate('/inventory/raw-materials')}>Back</Button>
        </div>
      </div>

      <Card>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Source file <span className="text-rose-600">*</span></h2>
              <p className="mt-1 text-sm text-slate-500">Upload the filled template. Choose a file, then click Upload.</p>
            </div>
            <button
              type="button"
              disabled={!canManage || isUploading}
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault();
                if (!canManage || isUploading) return;
                chooseFile(event.dataTransfer.files?.[0]);
              }}
              className="flex w-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-amber-300 bg-amber-50/40 px-6 py-10 text-center transition hover:bg-amber-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <CloudUpload className="mb-3 h-8 w-8 text-amber-700" />
              <span className="text-sm font-medium text-slate-700">{selectedFile ? selectedFile.name : 'Click to choose a file or drag it here'}</span>
              <span className="mt-2 text-xs text-slate-500">Accepted: .xlsx, .xls, .csv (max {MAX_FILE_SIZE_MB}MB)</span>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={(event) => chooseFile(event.target.files?.[0])}
              />
            </button>
            {selectedFile && (
              <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
                <span className="truncate font-medium text-slate-800">{selectedFile.name}</span>
                <button type="button" aria-label="Clear selected file" onClick={() => { setSelectedFile(null); if (fileInputRef.current) fileInputRef.current.value = ''; }} className="rounded p-1 text-slate-500 hover:bg-white">
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <Button onClick={uploadFile} loading={isUploading} disabled={!canManage || !selectedFile} icon={CloudUpload}>Upload</Button>
              <Button variant="secondary" disabled={isUploading} onClick={() => { setSelectedFile(null); if (fileInputRef.current) fileInputRef.current.value = ''; }}>Clear</Button>
            </div>
            {!canManage && <p className="text-sm text-amber-800">You can download the template and review logs. Importing raw materials requires create access.</p>}
          </div>

          <div className="flex flex-col items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 p-5 text-center">
            <div className="flex flex-col items-center gap-3">
              <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white text-amber-700 shadow-sm">
                <FileSpreadsheet className="h-8 w-8" />
              </span>
              <p className="text-sm font-medium text-slate-800">Raw material template with category, unit, and location lists</p>
            </div>
            <div className="flex w-full flex-col gap-2">
              <Button variant="outline" icon={Download} loading={isDownloading === 'xlsx'} disabled={Boolean(isDownloading)} onClick={() => downloadTemplate('xlsx')}>Download Excel</Button>
              <Button variant="ghost" icon={Download} loading={isDownloading === 'csv'} disabled={Boolean(isDownloading)} onClick={() => downloadTemplate('csv')}>Download CSV</Button>
            </div>
          </div>
        </div>
        <div className="mt-6 rounded-lg bg-slate-50 px-4 py-3 text-xs leading-5 text-slate-600">
          <strong>Mandatory (*):</strong> Material Name, Category, Subcategory, Base Unit, Purchase Units, Default Purchase Unit, Storage Location, Minimum Stock, Minimum Stock Unit, Reorder Level, and Reorder Level Unit.
          <br />
          <strong>Units:</strong> Purchase units must match the base unit type. Package units go in Package Units as <span className="font-medium">Name | Unit | Size | Measurement Unit</span>. Conversions are calculated into the base unit.
          <br />
          <strong>Duplicates and errors:</strong> Example rows that start with “ex:” are ignored. Invalid rows and duplicate names are not imported.
        </div>
      </Card>

      {summary && (
        <Card title="Upload summary" subtitle={summary.message}>
          <div className={`rounded-lg border px-4 py-3 text-sm ${summaryTone(summary)}`}>{summary.message}</div>
          <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              ['Total records', summary.totalRecords || 0, 'text-slate-900'],
              ['Successfully imported', summary.successCount || 0, 'text-emerald-700'],
              ['Failed records', summary.failedCount || 0, 'text-rose-700'],
              ['Duplicate records', summary.duplicateCount || 0, 'text-amber-700']
            ].map(([label, value, tone]) => (
              <div key={label} className="rounded-xl border border-slate-200 px-4 py-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
                <p className={`mt-1 text-2xl font-bold ${tone}`}>{value}</p>
              </div>
            ))}
          </div>
          {(summary.failedCount > 0 || summary.duplicateCount > 0) && (
            <div className="mt-4">
              <Button variant="outline" icon={Download} onClick={downloadFailed}>Download failed records</Button>
            </div>
          )}
          {summary.rowErrors?.length > 0 && (
            <div className="mt-4 overflow-x-auto">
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
                  {summary.rowErrors.map((row) => (
                    <tr key={`${row.rowNumber}-${row.materialName}`}>
                      <td className="py-2 pr-3">{row.rowNumber}</td>
                      <td className="py-2 pr-3">{row.materialName || '—'}</td>
                      <td className={`py-2 pr-3 font-semibold ${row.status === 'Duplicate' ? 'text-amber-700' : 'text-rose-700'}`}>{row.status}</td>
                      <td className="py-2 text-slate-600">{(row.messages || []).join(' ')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}
    </div>
  );
};

export default RawMaterialBulkUploadPage;
