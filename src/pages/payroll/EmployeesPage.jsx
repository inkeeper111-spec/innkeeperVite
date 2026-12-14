import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { Select } from '../../components/ui/Select';
import { downloadBlob, payrollApi } from '../../api/payrollApi';
import { DataTable, PageShell } from './components/PayrollShell';

const blank = {
  staffId: '', wages: 'M', salary: 0, basic: 0, allowances: 0,
  earnings: [], deductions: [],
  bank: { accountName: '', accountNo: '', IFSC: '' },
  pfEligible: 'N', pfNo: '', esiEligible: 'N', esiNo: '', UANNo: '', weekOff: '', isActive: true
};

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

  const save = async () => {
    const payload = {
      ...form,
      salary: Number(form.salary) || 0,
      basic: Number(form.basic) || 0,
      allowances: Number(form.allowances) || 0,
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
    const salary = Number(raw) || 0;
    if (basicPercent > 0) {
      const basic = expectedBasic(salary);
      setForm((prev) => ({
        ...prev,
        salary,
        basic,
        allowances: expectedAllowances(salary, basic)
      }));
      return;
    }
    setForm((prev) => ({
      ...prev,
      salary,
      allowances: expectedAllowances(salary, prev.basic)
    }));
  };
  const setBasicSalary = (raw) => {
    const basic = Number(raw) || 0;
    setForm((prev) => ({
      ...prev,
      basic,
      allowances: expectedAllowances(prev.salary, basic)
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
              render: (r) => (r.shiftConfigured
                ? <span className="text-emerald-700 font-semibold">Configured</span>
                : <span className="text-amber-700 font-semibold">Shift not configured</span>)
            },
            {
              key: 'status',
              label: 'Status',
              render: (r) => (!r.shiftConfigured
                ? 'Shift not configured'
                : r.invitePending || r.userId?.mustSetPassword
                  ? 'Invite pending'
                  : (r.userId?.isActive === false || !r.isActive ? 'Inactive' : 'Active'))
            },
            { key: 'a', label: '', render: (r) => <Button size="sm" variant="secondary" onClick={() => openEdit(r)}>Edit</Button> }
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
            value={form.salary}
            onChange={(e) => setGrossSalary(e.target.value)}
          />
          <Input
            label="Basic"
            type="number"
            value={form.basic}
            onChange={(e) => setBasicSalary(e.target.value)}
          />
          <Input
            label="Allowances"
            type="number"
            value={form.allowances}
            onChange={(e) => setForm({ ...form, allowances: Number(e.target.value) })}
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
                <input type="number" className="w-32 rounded-lg border px-3 py-2 text-sm" value={e.amount}
                  onChange={(ev) => {
                    const earnings = [...form.earnings];
                    earnings[idx] = { ...earnings[idx], amount: Number(ev.target.value) };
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
                <input type="number" className="w-32 rounded-lg border px-3 py-2 text-sm" value={d.amount}
                  onChange={(ev) => {
                    const deductions = [...form.deductions];
                    deductions[idx] = { ...deductions[idx], amount: Number(ev.target.value) };
                    setForm({ ...form, deductions });
                  }} />
              </div>
            ))}
          </div>
        </div>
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
