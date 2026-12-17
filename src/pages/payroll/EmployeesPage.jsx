import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { MoreVertical } from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { Select } from '../../components/ui/Select';
import { downloadBlob, payrollApi } from '../../api/payrollApi';
import { formatTimeRange12h } from '../../utils/timeFormat';
import { DataTable, PageShell } from './components/PayrollShell';

const shiftColumnLabel = (row) => {
  const times = Array.isArray(row?.shiftTimes) ? row.shiftTimes : [];
  if (!times.length) return '';
  return times
    .map((t) => formatTimeRange12h(t.startTime, t.endTime))
    .filter(Boolean)
    .join(' / ');
};

const blank = {
  staffId: '', wages: 'M', salary: 0, basic: 0, allowances: 0,
  earnings: [], deductions: [],
  bank: { accountName: '', accountNo: '', IFSC: '' },
  pfEligible: 'N', pfNo: '', esiEligible: 'N', esiNo: '', UANNo: '', weekOff: '', isActive: true
};

const amountFieldValue = (value) => (value === '' || value == null ? '' : value);
const toAmount = (value) => Number(value) || 0;
const mapAmountRows = (rows = []) => rows.map((row) => ({
  ...row,
  amount: toAmount(row.amount)
}));
const money = (value) => `₹${Number(value || 0).toLocaleString('en-IN')}`;
const WEEK_DAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];

const weekOffLabel = (weekOff) => {
  if (!weekOff) return '—';
  const name = weekOff.categoryName || '—';
  const days = WEEK_DAYS.filter((day) => (
    Object.values(weekOff.weekOff || {}).some((list) => (list || []).includes(day))
  ));
  return days.length ? `${name} · ${days.map((day) => day.slice(0, 3)).join(', ')}` : name;
};

const salaryStatus = (row) => {
  if (!row.shiftConfigured) return 'Shift not configured';
  if (row.invitePending || row.userId?.mustSetPassword) return 'Invite pending';
  if (row.userId?.isActive === false || !row.isActive) return 'Inactive';
  return 'Active';
};

const DetailItem = ({ label, value }) => (
  <div className="min-w-0">
    <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{label}</p>
    <p className="mt-0.5 break-words text-sm font-medium text-slate-800">{value || '—'}</p>
  </div>
);

function SalaryRowActions({ onView, onEdit }) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef(null);
  const [position, setPosition] = useState({ top: 0, left: 0 });

  useEffect(() => {
    if (!open) return undefined;
    const place = () => {
      const rect = buttonRef.current?.getBoundingClientRect();
      if (!rect) return;
      setPosition({
        top: rect.bottom + 6,
        left: Math.max(8, rect.right - 148)
      });
    };
    place();
    const close = (event) => {
      if (buttonRef.current?.contains(event.target)) return;
      if (event.target.closest?.('[data-salary-menu]')) return;
      setOpen(false);
    };
    window.addEventListener('mousedown', close);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      window.removeEventListener('mousedown', close);
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open]);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label="Actions"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 text-slate-600 transition hover:border-slate-300 hover:bg-slate-50"
      >
        <MoreVertical className="h-4 w-4" />
      </button>
      {open && createPortal(
        <div
          data-salary-menu
          className="fixed z-[80] min-w-[148px] rounded-lg border border-slate-200 bg-white py-1 shadow-lg"
          style={{ top: position.top, left: position.left }}
        >
          <button
            type="button"
            className="block w-full px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50"
            onClick={() => { setOpen(false); onView(); }}
          >
            View
          </button>
          <button
            type="button"
            className="block w-full px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50"
            onClick={() => { setOpen(false); onEdit(); }}
          >
            Edit
          </button>
        </div>,
        document.body
      )}
    </>
  );
}

const EligibilitySwitch = ({ label, checked, onChange }) => (
  <div className="flex items-center justify-between gap-2 rounded-lg border border-[#e8ddd0] bg-white px-2.5 py-2">
    <div>
      <p className="text-[10px] font-semibold uppercase tracking-wide text-[#6b4f3a]">{label}</p>
      <p className="text-[10px] text-slate-500">{checked ? 'On' : 'Off'}</p>
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-4 w-7 shrink-0 rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#c4a484]/60 ${
        checked ? 'bg-[#6b4f3a]' : 'bg-slate-300'
      }`}
    >
      <span
        className={`absolute top-0.5 left-0.5 h-3 w-3 rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-3' : 'translate-x-0'
        }`}
      />
    </button>
  </div>
);

export default function EmployeesPage() {
  const [rows, setRows] = useState([]);
  const [profiles, setProfiles] = useState([]);
  const [weekoffs, setWeekoffs] = useState([]);
  const [tax, setTax] = useState(null);
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState(null);
  const [form, setForm] = useState(blank);
  const [viewRow, setViewRow] = useState(null);
  const [viewAdvances, setViewAdvances] = useState([]);
  const [viewAdvancesLoading, setViewAdvancesLoading] = useState(false);

  const load = async () => {
    const [sal, staff, wo, taxRes] = await Promise.all([
      payrollApi.listStaffSalary(),
      payrollApi.staffData(),
      payrollApi.listWeekoff(),
      payrollApi.getTaxConfig()
    ]);
    setRows(sal.data.data || []);
    setProfiles(staff.data.data || []);
    setWeekoffs(wo.data.data || []);
    setTax(taxRes.data.data);
  };
  useEffect(() => { load(); }, []);

  const openNew = () => {
    const earnings = (tax?.earnings || []).filter((e) => e.isActive !== false).map((e) => ({ type: e.type, amount: 0 }));
    const deductions = (tax?.deductions || []).filter((d) => d.isActive !== false).map((d) => ({ type: d.type, amount: 0 }));
    setEdit(null);
    setForm({ ...blank, earnings, deductions });
    setOpen(true);
  };

  const openEdit = (row) => {
    const pct = Number(tax?.basicPercent) || 0;
    const salary = Number(row.salary) || 0;
    const basic = pct > 0 ? Math.round(salary * pct / 100) : (Number(row.basic) || 0);
    setEdit(row);
    setForm({
      staffId: row.staffId?._id || row.staffId,
      wages: row.wages,
      salary,
      basic,
      allowances: pct > 0 ? Math.max(0, salary - basic) : (Number(row.allowances) || 0),
      earnings: row.earnings || [],
      deductions: row.deductions || [],
      bank: row.bank || blank.bank,
      pfEligible: row.pfEligible,
      pfNo: row.pfNo,
      esiEligible: row.esiEligible,
      esiNo: row.esiNo,
      UANNo: row.UANNo,
      weekOff: row.weekOff?._id || row.weekOff || '',
      isActive: row.isActive
    });
    setOpen(true);
  };

  const openView = async (row) => {
    setViewRow(row);
    setViewAdvances([]);
    const staffId = row.staffId?._id || row.staffId;
    if (!staffId) return;
    setViewAdvancesLoading(true);
    try {
      const res = await payrollApi.listAdvances(staffId);
      setViewAdvances(res.data?.data || []);
    } catch {
      setViewAdvances([]);
    } finally {
      setViewAdvancesLoading(false);
    }
  };

  const save = async () => {
    const payload = {
      ...form,
      salary: Number(form.salary) || 0,
      basic: Number(form.basic) || 0,
      allowances: Number(form.allowances) || 0,
      earnings: mapAmountRows(form.earnings),
      deductions: mapAmountRows(form.deductions),
      weekOff: form.weekOff || null
    };
    if (edit) await payrollApi.updateStaffSalary(edit._id, payload);
    else await payrollApi.addStaffSalary(payload);
    setOpen(false);
    load();
  };

  const onUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await payrollApi.uploadStaffSalary(file);
    e.target.value = '';
    load();
  };

  const withoutSalary = profiles.filter((p) => !rows.some((r) => String(r.staffId?._id || r.staffId) === String(p._id)));
  const basicPercent = Number(tax?.basicPercent) || 0;
  const expectedBasic = (gross) => (
    basicPercent > 0 ? Math.round((Number(gross) || 0) * basicPercent / 100) : Number(gross) || 0
  );
  const expectedAllowances = (gross, basic) => Math.max(0, Math.round((Number(gross) || 0) - (Number(basic) || 0)));
  const setGrossSalary = (raw) => {
    const salary = raw === '' ? '' : raw;
    const salaryNum = Number(salary) || 0;
    if (basicPercent > 0) {
      const basic = expectedBasic(salaryNum);
      setForm((prev) => ({
        ...prev,
        salary,
        basic,
        allowances: expectedAllowances(salaryNum, basic)
      }));
      return;
    }
    setForm((prev) => ({
      ...prev,
      salary,
      allowances: expectedAllowances(salaryNum, prev.basic)
    }));
  };
  const setBasicSalary = (raw) => {
    const basic = raw === '' ? '' : raw;
    setForm((prev) => ({
      ...prev,
      basic,
      allowances: expectedAllowances(prev.salary, Number(basic) || 0)
    }));
  };

  return (
    <PageShell title="Employees / Staff Salary" subtitle="Bank, PF/ESI/UAN, dynamic earnings/deductions, week-off, bulk Excel"
      actions={
        <>
          <Button variant="secondary" onClick={async () => downloadBlob((await payrollApi.staffTemplate()).data, 'staff-salary-template.xlsx')}>Template</Button>
          <label className="inline-flex cursor-pointer items-center rounded-lg bg-slate-100 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200">
            Upload
            <input type="file" accept=".xlsx,.xls" className="hidden" onChange={onUpload} />
          </label>
          <Link to="/payroll/employees/upload-logs"><Button variant="outline">Upload Logs</Button></Link>
          <Button onClick={openNew} disabled={!withoutSalary.length} title={!withoutSalary.length ? 'All staff already have a salary setup — use Edit' : undefined}>
            Add Salary Setup
          </Button>
        </>
      }>
      <Card>
        {rows.length > 0 && withoutSalary.length === 0 && (
          <p className="mb-3 text-xs text-slate-500">
            All directory employees already have a salary setup. Use <span className="font-semibold">Edit</span> to set PF / ESI / UAN / bank.
          </p>
        )}
        <DataTable
          columns={[
            { key: 'emp', label: 'Employee', render: (r) => r.userId?.name || r.staffId?.employeeId },
            { key: 'wages', label: 'Wages' },
            { key: 'salary', label: 'Salary' },
            { key: 'basic', label: 'Basic' },
            { key: 'pfEligible', label: 'PF' },
            { key: 'esiEligible', label: 'ESI' },
            { key: 'weekOff', label: 'Week-off', render: (r) => r.weekOff?.categoryName || '—' },
            {
              key: 'shift',
              label: 'Shift',
              render: (r) => {
                const label = shiftColumnLabel(r);
                if (r.shiftConfigured || label) {
                  return (
                    <span className="whitespace-nowrap font-semibold text-emerald-700">
                      {label || 'Configured'}
                    </span>
                  );
                }
                return <span className="font-semibold text-amber-700">Shift not configured</span>;
              }
            },
            {
              key: 'status',
              label: 'Status',
              render: (r) => salaryStatus(r)
            },
            {
              key: 'actions',
              label: 'Action',
              render: (r) => (
                <div className="flex justify-end">
                  <SalaryRowActions onView={() => openView(r)} onEdit={() => openEdit(r)} />
                </div>
              )
            }
          ]}
          rows={rows}
        />
      </Card>

      <Modal isOpen={open} onClose={() => setOpen(false)} title={edit ? 'Update Staff Salary' : 'Add Staff Salary'} maxWidth="max-w-3xl"
        footer={<><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={save}>Save</Button></>}>
        <div className="grid gap-3 sm:grid-cols-2">
          {!edit && (
            <div className="sm:col-span-2 space-y-2">
              <Select
                label="Staff"
                required
                searchable
                placeholder="Select"
                value={form.staffId}
                onChange={(e) => setForm({ ...form, staffId: e.target.value })}
                options={withoutSalary.map((p) => ({
                  value: p._id,
                  label: [
                    p.userId?.name || 'Staff',
                    p.designation ? `(${p.designation})` : null,
                    p.employeeId ? `(${p.employeeId})` : null
                  ].filter(Boolean).join(' ')
                }))}
              />
              {!withoutSalary.length && (
                <p className="text-xs text-amber-700">
                  No staff left to add — salary rows are created automatically when you add employees. Open a row with Edit instead.
                </p>
              )}
            </div>
          )}
          <Select
            label="Wages"
            value={form.wages}
            onChange={(e) => setForm({ ...form, wages: e.target.value })}
            options={[
              { value: 'M', label: 'Monthly (M)' },
              { value: 'D', label: 'Daily (D)' }
            ]}
          />
          <Input
            label="Gross salary"
            type="number"
            value={amountFieldValue(form.salary)}
            onChange={(e) => setGrossSalary(e.target.value)}
          />
          <Input
            label="Basic"
            type="number"
            value={amountFieldValue(form.basic)}
            onChange={(e) => setBasicSalary(e.target.value)}
          />
          <Input
            label="Allowances"
            type="number"
            value={amountFieldValue(form.allowances)}
            onChange={(e) => setForm({ ...form, allowances: e.target.value })}
          />
          <p className="sm:col-span-2 text-xs text-slate-500">
            {basicPercent > 0
              ? `Basic = ${basicPercent}% of gross (${expectedBasic(form.salary)}). Allowances = gross − basic (${expectedAllowances(form.salary, form.basic)}).`
              : `Allowances auto-fill as gross − basic (${expectedAllowances(form.salary, form.basic)}).`}
          </p>
          <Select
            label="Week-off category"
            placeholder="None"
            value={form.weekOff}
            onChange={(e) => setForm({ ...form, weekOff: e.target.value })}
            options={[
              { value: '', label: 'None' },
              ...weekoffs.map((w) => ({ value: w._id, label: w.categoryName }))
            ]}
          />
          <Input label="UAN" value={form.UANNo} onChange={(e) => setForm({ ...form, UANNo: e.target.value })} />
          <div className="flex flex-col gap-2">
            <EligibilitySwitch
              label="PF Eligible"
              checked={form.pfEligible === 'Y'}
              onChange={(on) => setForm({
                ...form,
                pfEligible: on ? 'Y' : 'N',
                pfNo: on ? form.pfNo : ''
              })}
            />
            {form.pfEligible === 'Y' && (
              <Input label="PF No" value={form.pfNo} onChange={(e) => setForm({ ...form, pfNo: e.target.value })} />
            )}
          </div>
          <div className="flex flex-col gap-2">
            <EligibilitySwitch
              label="ESI Eligible"
              checked={form.esiEligible === 'Y'}
              onChange={(on) => setForm({
                ...form,
                esiEligible: on ? 'Y' : 'N',
                esiNo: on ? form.esiNo : ''
              })}
            />
            {form.esiEligible === 'Y' && (
              <Input label="ESI No" value={form.esiNo} onChange={(e) => setForm({ ...form, esiNo: e.target.value })} />
            )}
          </div>
          <Input label="Account name" value={form.bank.accountName} onChange={(e) => setForm({ ...form, bank: { ...form.bank, accountName: e.target.value } })} />
          <Input label="Account no" value={form.bank.accountNo} onChange={(e) => setForm({ ...form, bank: { ...form.bank, accountNo: e.target.value } })} />
          <Input label="IFSC" value={form.bank.IFSC} onChange={(e) => setForm({ ...form, bank: { ...form.bank, IFSC: e.target.value } })} />

          <div className="sm:col-span-2">
            <p className="text-xs font-semibold uppercase text-slate-500 mb-2">Earnings (prorated)</p>
            {(form.earnings || []).map((e, idx) => (
              <div key={idx} className="flex gap-2 mb-2">
                <input className="flex-1 rounded-lg border px-3 py-2 text-sm" value={e.type} readOnly />
                <input type="number" className="w-32 rounded-lg border px-3 py-2 text-sm" value={amountFieldValue(e.amount)}
                  onChange={(ev) => {
                    const earnings = [...form.earnings];
                    earnings[idx] = { ...earnings[idx], amount: ev.target.value };
                    setForm({ ...form, earnings });
                  }} />
              </div>
            ))}
          </div>
          <div className="sm:col-span-2">
            <p className="text-xs font-semibold uppercase text-slate-500 mb-2">Deductions (fixed monthly)</p>
            {(form.deductions || []).map((d, idx) => (
              <div key={idx} className="flex gap-2 mb-2">
                <input className="flex-1 rounded-lg border px-3 py-2 text-sm" value={d.type} readOnly />
                <input type="number" className="w-32 rounded-lg border px-3 py-2 text-sm" value={amountFieldValue(d.amount)}
                  onChange={(ev) => {
                    const deductions = [...form.deductions];
                    deductions[idx] = { ...deductions[idx], amount: ev.target.value };
                    setForm({ ...form, deductions });
                  }} />
              </div>
            ))}
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={Boolean(viewRow)}
        onClose={() => setViewRow(null)}
        title={viewRow?.userId?.name || viewRow?.staffId?.employeeId || 'Employee'}
        subtitle="Salary, statutory, bank, earnings, deductions and advances"
        maxWidth="max-w-3xl"
      >
        {viewRow && (
          <div className="space-y-5">
            <section className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2 lg:grid-cols-3">
              <DetailItem label="Employee" value={viewRow.userId?.name} />
              <DetailItem label="Employee ID" value={viewRow.staffId?.employeeId} />
              <DetailItem label="Email" value={viewRow.userId?.email} />
              <DetailItem label="Phone" value={viewRow.userId?.phone || viewRow.staffId?.userId?.phone} />
              <DetailItem label="Department" value={viewRow.staffId?.department?.replace(/_/g, ' ')} />
              <DetailItem label="Designation" value={viewRow.staffId?.designation} />
              <DetailItem label="Status" value={salaryStatus(viewRow)} />
              <DetailItem label="Shift" value={shiftColumnLabel(viewRow) || (viewRow.shiftConfigured ? 'Configured' : 'Shift not configured')} />
              <DetailItem label="Week-off" value={weekOffLabel(viewRow.weekOff)} />
            </section>

            <section>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Salary structure</h3>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <DetailItem label="Wages" value={viewRow.wages === 'D' ? 'Daily' : 'Monthly'} />
                <DetailItem label="Gross salary" value={money(viewRow.salary)} />
                <DetailItem label="Basic" value={money(viewRow.basic)} />
                <DetailItem label="Allowances" value={money(viewRow.allowances)} />
                <DetailItem label="Overtime rate" value={money(viewRow.overtimeRate)} />
              </div>
            </section>

            <section>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Statutory</h3>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <DetailItem label="PF eligible" value={viewRow.pfEligible === 'Y' ? 'Yes' : 'No'} />
                <DetailItem label="PF no" value={viewRow.pfNo} />
                <DetailItem label="ESI eligible" value={viewRow.esiEligible === 'Y' ? 'Yes' : 'No'} />
                <DetailItem label="ESI no" value={viewRow.esiNo} />
                <DetailItem label="UAN" value={viewRow.UANNo} />
              </div>
            </section>

            <section>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Bank</h3>
              <div className="grid gap-3 sm:grid-cols-3">
                <DetailItem label="Account name" value={viewRow.bank?.accountName} />
                <DetailItem label="Account no" value={viewRow.bank?.accountNo} />
                <DetailItem label="IFSC" value={viewRow.bank?.IFSC} />
              </div>
            </section>

            <section>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Earnings (prorated)</h3>
              {(viewRow.earnings || []).length ? (
                <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                  {viewRow.earnings.map((item, index) => (
                    <div key={`${item.type}-${index}`} className="flex items-center justify-between px-3 py-2 text-sm">
                      <span className="text-slate-700">{item.type}</span>
                      <span className="font-semibold text-slate-900">{money(item.amount)}</span>
                    </div>
                  ))}
                </div>
              ) : <p className="text-sm text-slate-400">No earnings</p>}
            </section>

            <section>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Deductions (fixed monthly)</h3>
              {(viewRow.deductions || []).length ? (
                <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                  {viewRow.deductions.map((item, index) => (
                    <div key={`${item.type}-${index}`} className="flex items-center justify-between px-3 py-2 text-sm">
                      <span className="text-slate-700">{item.type}</span>
                      <span className="font-semibold text-slate-900">{money(item.amount)}</span>
                    </div>
                  ))}
                </div>
              ) : <p className="text-sm text-slate-400">No deductions</p>}
            </section>

            <section>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Advances</h3>
              {viewAdvancesLoading ? (
                <p className="text-sm text-slate-400">Loading advances…</p>
              ) : viewAdvances.length ? (
                <div className="space-y-2">
                  {viewAdvances.map((advance) => (
                    <div key={advance._id} className="rounded-lg border border-slate-200 px-3 py-2 text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-semibold text-slate-900">{money(advance.advanceAmount)}</p>
                        <p className="text-xs uppercase text-slate-500">{String(advance.paymentMode || '').replace(/_/g, ' ')}</p>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        Disbursed {advance.disbursedDate ? new Date(advance.disbursedDate).toLocaleDateString() : '—'}
                        {' · '}Recovery from {advance.effectiveMonth || '—'}
                        {' · '}{money(advance.payAmount)} / month
                      </p>
                      {advance.notes ? <p className="mt-1 text-xs text-slate-600">{advance.notes}</p> : null}
                      {(advance.breakups || []).length > 0 && (
                        <div className="mt-2 space-y-1">
                          {advance.breakups.map((part) => (
                            <p key={part._id || `${part.payMonth}-${part.payAmount}`} className="text-xs text-slate-500">
                              {part.payMonth || '—'} · {money(part.payAmount)} · {part.isPaid === 'Y' ? 'Paid' : part.isPaid === 'P' ? 'Partial' : 'Pending'}
                            </p>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : <p className="text-sm text-slate-400">No advances</p>}
            </section>
          </div>
        )}
      </Modal>
    </PageShell>
  );
}

export function StaffUploadLogsPage() {
  const [rows, setRows] = useState([]);
  useEffect(() => { payrollApi.staffUploadLogs().then((r) => setRows(r.data.data || [])); }, []);
  return (
    <PageShell title="Staff Salary Upload Logs">
      <Card>
        <DataTable columns={[
          { key: 'fileName', label: 'File' },
          { key: 'uploadStatus', label: 'Status' },
          { key: 'successCount', label: 'OK' },
          { key: 'failCount', label: 'Fail' },
          { key: 'createdAt', label: 'When', render: (r) => new Date(r.createdAt).toLocaleString() }
        ]} rows={rows} />
      </Card>
    </PageShell>
  );
}
