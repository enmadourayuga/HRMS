import React, { useState } from 'react';
import { downloadPayslip } from '../utils/payslipDownload';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

export default function PayrollPage({
  isHR,
  payroll,
  employees = [],
  employeeProfile,
  advanceSalaries = [],
  onSelectPayslip,
  onApprovePayslip,
  onRejectPayslip,
  onEditPayslip,
  onGeneratePayslip,
  onRequestAdvanceSalary,
  onApproveAdvanceSalary,
  onRejectAdvanceSalary
}) {
  const displayPayroll = isHR ? payroll : payroll.filter(p => p.employee_id === employeeProfile?.id);
  const displayAdvances = isHR
    ? advanceSalaries
    : advanceSalaries.filter(a => a.employee_id === employeeProfile?.id);

  const [showGenerate, setShowGenerate] = useState(false);
  const [selectedEmpId, setSelectedEmpId] = useState('');
  const [month, setMonth] = useState(MONTHS[new Date().getMonth()]);
  const [year, setYear] = useState(new Date().getFullYear());
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState('');

  const [showAdvanceForm, setShowAdvanceForm] = useState(false);
  const [advanceReason, setAdvanceReason] = useState('');
  const [submittingAdvance, setSubmittingAdvance] = useState(false);
  const [advanceError, setAdvanceError] = useState('');

  const now = new Date();
  const nextMonthIndex = (now.getMonth() + 1) % 12;
  const nextMonthName = MONTHS[nextMonthIndex];
  const nextMonthYear = now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear();

  const myMonthlySalary = employeeProfile ? Number((Number(employeeProfile.salary || 0) / 12).toFixed(2)) : 0;
  const myAdvanceAmount = Number((myMonthlySalary * 0.75).toFixed(2));
  const hasActiveAdvance = Boolean(
    employeeProfile &&
      advanceSalaries.some(
        a =>
          a.employee_id === employeeProfile.id &&
          (a.status === 'Pending' ||
            (a.status === 'Approved' &&
              a.deduction_month === nextMonthName &&
              Number(a.deduction_year) === nextMonthYear))
      )
  );

  const selectedEmp = employees.find(e => e.id === selectedEmpId) || employees[0];
  const previewBase = selectedEmp ? Math.round(Number(selectedEmp.salary || 0) / 12) : 0;
  const previewPf = selectedEmp ? Number(selectedEmp.pf || 0) : 0;
  const previewEsi = selectedEmp ? Number(selectedEmp.esi || 0) : 0;
  const previewAdvance = selectedEmp
    ? advanceSalaries
        .filter(
          a =>
            a.employee_id === selectedEmp.id &&
            a.status === 'Approved' &&
            a.deduction_month === month &&
            Number(a.deduction_year) === Number(year) &&
            !a.applied_payslip
        )
        .reduce((sum, a) => sum + Number(a.amount || 0), 0)
    : 0;
  const previewNet = Math.max(0, previewBase - previewPf - previewEsi - previewAdvance);

  const handleRequestAdvance = async (e) => {
    e.preventDefault();
    if (!onRequestAdvanceSalary || hasActiveAdvance) return;
    setAdvanceError('');
    const trimmedReason = advanceReason.trim();
    if (trimmedReason.length > 1000) {
      setAdvanceError('Reason cannot exceed 1000 characters.');
      return;
    }
    setSubmittingAdvance(true);
    try {
      await onRequestAdvanceSalary({ reason: trimmedReason });
      setAdvanceReason('');
      setShowAdvanceForm(false);
    } finally {
      setSubmittingAdvance(false);
    }
  };

  const handleGenerate = async (e) => {
    e.preventDefault();
    if (!selectedEmp || !onGeneratePayslip) return;
    setGenerateError('');
    const yearNum = Number(year);
    if (year === '' || Number.isNaN(yearNum) || !Number.isInteger(yearNum) || yearNum < 2000 || yearNum > 2100) {
      setGenerateError('Year must be a whole number between 2000 and 2100.');
      return;
    }
    setGenerating(true);
    try {
      await onGeneratePayslip({
        employee_id: selectedEmp.id,
        month,
        year: yearNum,
      });
      setShowGenerate(false);
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">Payroll & Salary Slips</h2>
          <p className="text-xs text-slate-500">Monthly compensation statements, breakdown and deductions</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {employeeProfile && onRequestAdvanceSalary && (
            <button
              type="button"
              onClick={() => setShowAdvanceForm(!showAdvanceForm)}
              className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-xl text-xs sm:text-sm shadow-md transition-all flex items-center gap-2"
            >
              <i className="fa-solid fa-hand-holding-dollar"></i> Request Advance Salary
            </button>
          )}
          {isHR && onGeneratePayslip && employees.length > 0 && (
            <button
              type="button"
              onClick={() => {
                if (!selectedEmpId && employees[0]) setSelectedEmpId(employees[0].id);
                setShowGenerate(!showGenerate);
              }}
              className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-xl text-xs sm:text-sm shadow-md transition-all flex items-center gap-2"
            >
              <i className="fa-solid fa-file-circle-plus"></i> Generate Payslip
            </button>
          )}
        </div>
      </div>

      {showAdvanceForm && employeeProfile && (
        <form onSubmit={handleRequestAdvance} className="bg-white rounded-2xl border border-emerald-200 p-5 shadow-sm space-y-4 text-xs">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">Request Advance Salary</h3>
              <p className="text-[11px] text-slate-500">
                Advance salary is fixed at exactly 75% of your monthly salary and will be deducted from your {nextMonthName} {nextMonthYear} payslip if approved by HR.
              </p>
            </div>
            <button type="button" onClick={() => setShowAdvanceForm(false)} className="text-slate-400 hover:text-slate-600">
              <i className="fa-solid fa-xmark"></i>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200/80">
            <div>
              <div className="text-[10px] text-slate-400 font-bold uppercase">Monthly Salary</div>
              <div className="font-mono font-bold text-slate-800">₹{myMonthlySalary.toLocaleString('en-IN')}</div>
            </div>
            <div>
              <div className="text-[10px] text-slate-400 font-bold uppercase">Advance Amount (75%)</div>
              <div className="font-mono font-bold text-emerald-600">₹{myAdvanceAmount.toLocaleString('en-IN')}</div>
            </div>
            <div>
              <div className="text-[10px] text-slate-400 font-bold uppercase">Deduction Payslip</div>
              <div className="font-semibold text-rose-600">{nextMonthName} {nextMonthYear}</div>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Reason (Optional)</label>
            <textarea
              rows="2"
              maxLength={1000}
              value={advanceReason}
              onChange={e => {
                setAdvanceError('');
                setAdvanceReason(e.target.value);
              }}
              placeholder="Briefly explain the reason for requesting an advance salary..."
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          {advanceError && (
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-medium flex items-center gap-2">
              <i className="fa-solid fa-circle-exclamation shrink-0"></i>
              <span>{advanceError}</span>
            </div>
          )}

          {hasActiveAdvance && (
            <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 font-medium">
              You already have a pending or approved advance salary request for {nextMonthName} {nextMonthYear}.
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAdvanceForm(false)}
              className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submittingAdvance || hasActiveAdvance || myAdvanceAmount <= 0}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-xl shadow-sm disabled:opacity-50"
            >
              {submittingAdvance ? 'Submitting...' : 'Submit Request to HR'}
            </button>
          </div>
        </form>
      )}

      {isHR && showGenerate && (
        <form onSubmit={handleGenerate} className="bg-white rounded-2xl border border-indigo-200 p-5 shadow-sm space-y-4 text-xs">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-900 text-sm">Generate Monthly Payslip</h3>
            <button type="button" onClick={() => setShowGenerate(false)} className="text-slate-400 hover:text-slate-600">
              <i className="fa-solid fa-xmark"></i>
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Employee</label>
              <select
                value={selectedEmp?.id || ''}
                onChange={e => setSelectedEmpId(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {employees.map(emp => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name} ({emp.id})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Month</label>
              <select
                value={month}
                onChange={e => setMonth(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {MONTHS.map(m => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Year</label>
              <input
                type="number"
                required
                min="2000"
                max="2100"
                step="1"
                value={year}
                onChange={e => {
                  setGenerateError('');
                  setYear(e.target.value);
                }}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>
          {generateError && (
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-medium flex items-center gap-2">
              <i className="fa-solid fa-circle-exclamation shrink-0"></i>
              <span>{generateError}</span>
            </div>
          )}
          {selectedEmp && (
            <div className={`grid grid-cols-2 ${previewAdvance > 0 ? 'sm:grid-cols-5' : 'sm:grid-cols-4'} gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200/80`}>
              <div>
                <div className="text-[10px] text-slate-400 font-bold uppercase">Monthly Base</div>
                <div className="font-mono font-bold text-slate-800">₹{previewBase.toLocaleString('en-IN')}</div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400 font-bold uppercase">PF Deduction</div>
                <div className="font-mono font-bold text-rose-600">-₹{previewPf.toLocaleString('en-IN')}</div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400 font-bold uppercase">ESI Deduction</div>
                <div className="font-mono font-bold text-rose-600">-₹{previewEsi.toLocaleString('en-IN')}</div>
              </div>
              {previewAdvance > 0 && (
                <div>
                  <div className="text-[10px] text-slate-400 font-bold uppercase">Advance Deduction</div>
                  <div className="font-mono font-bold text-rose-600">-₹{previewAdvance.toLocaleString('en-IN')}</div>
                </div>
              )}
              <div>
                <div className="text-[10px] text-slate-400 font-bold uppercase">Net Pay</div>
                <div className="font-mono font-bold text-emerald-600">₹{previewNet.toLocaleString('en-IN')}</div>
              </div>
            </div>
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowGenerate(false)}
              className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={generating || !selectedEmp}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-xl shadow-sm disabled:opacity-50"
            >
              {generating ? 'Generating...' : 'Create Payslip'}
            </button>
          </div>
        </form>
      )}

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Advance Salary Requests</h3>
            <p className="text-[11px] text-slate-500">
              75% monthly salary advance requests — accepted requests are deducted in the next month&apos;s payslip
            </p>
          </div>
          {displayAdvances.filter(a => a.status === 'Pending').length > 0 && (
            <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-700 text-[10px] font-bold">
              {displayAdvances.filter(a => a.status === 'Pending').length} Pending
            </span>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-400 font-bold uppercase tracking-wider">
              <tr>
                <th className="py-3 px-4">Employee</th>
                <th className="py-3 px-4">Amount (75%)</th>
                <th className="py-3 px-4">Deduction Month</th>
                <th className="py-3 px-4">Reason</th>
                <th className="py-3 px-4">Status</th>
                {isHR && <th className="py-3 px-4 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {displayAdvances.length === 0 ? (
                <tr>
                  <td colSpan={isHR ? 6 : 5} className="py-6 px-4 text-center text-slate-400">
                    No advance salary requests yet.
                  </td>
                </tr>
              ) : (
                displayAdvances.map(adv => (
                  <tr key={adv.id} className="hover:bg-slate-50/50">
                    <td className="py-3 px-4 font-semibold text-slate-900">{adv.employee_name}</td>
                    <td className="py-3 px-4 font-mono font-bold text-slate-800">
                      ₹{Number(adv.amount).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      {adv.deduction_month} {adv.deduction_year}
                    </td>
                    <td className="py-3 px-4 text-slate-500 max-w-xs truncate">{adv.reason || '-'}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                          adv.status === 'Approved'
                            ? 'bg-emerald-100 text-emerald-700'
                            : adv.status === 'Rejected'
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-amber-100 text-amber-700'
                        }`}
                      >
                        {adv.status}
                      </span>
                    </td>
                    {isHR && (
                      <td className="py-3 px-4 text-right">
                        {adv.status === 'Pending' ? (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => onApproveAdvanceSalary?.(adv)}
                              className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold rounded-lg text-xs transition-colors flex items-center gap-1"
                            >
                              <i className="fa-solid fa-check"></i> Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => onRejectAdvanceSalary?.(adv)}
                              className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold rounded-lg text-xs transition-colors flex items-center gap-1"
                            >
                              <i className="fa-solid fa-xmark"></i> Reject
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400">
                            {adv.reviewed_by ? `By ${adv.reviewed_by}` : 'Reviewed'}
                          </span>
                        )}
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-400 font-bold uppercase tracking-wider">
              <tr>
                <th className="py-3 px-4">Employee</th>
                <th className="py-3 px-4">Period</th>
                <th className="py-3 px-4">Base Salary</th>
                <th className="py-3 px-4">Deductions</th>
                <th className="py-3 px-4">Net Take-Home</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Statement</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {displayPayroll.map(ps => (
                <tr key={ps.id} className="hover:bg-slate-50/50">
                  <td className="py-3 px-4 font-semibold text-slate-900">{ps.employee_name}</td>
                  <td className="py-3 px-4 text-slate-500">
                    {ps.month} {ps.year}
                  </td>
                  <td className="py-3 px-4 font-mono">₹{Number(ps.base_salary).toLocaleString('en-IN')}</td>
                  <td className="py-3 px-4 font-mono text-rose-600">
                    -₹{Number(ps.total_deductions).toLocaleString('en-IN')}
                  </td>
                  <td className="py-3 px-4 font-mono font-bold text-emerald-600">
                    ₹{Number(ps.net_pay).toLocaleString('en-IN')}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                        ps.status === 'Approved' || ps.status === 'Paid'
                          ? 'bg-emerald-100 text-emerald-700'
                          : ps.status === 'Rejected'
                          ? 'bg-rose-100 text-rose-700'
                          : 'bg-amber-100 text-amber-700'
                      }`}
                    >
                      {ps.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      {isHR && ps.status === 'Pending Approval' && (
                        <>
                          <button
                            onClick={() => onApprovePayslip?.(ps)}
                            className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold rounded-lg text-xs transition-colors flex items-center gap-1"
                            title="Approve Payslip"
                          >
                            <i className="fa-solid fa-check"></i> Approve
                          </button>
                          <button
                            onClick={() => onRejectPayslip?.(ps)}
                            className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold rounded-lg text-xs transition-colors flex items-center gap-1"
                            title="Reject & Edit Payslip"
                          >
                            <i className="fa-solid fa-xmark"></i> Reject
                          </button>
                        </>
                      )}
                      {isHR && ps.status === 'Rejected' && (
                        <>
                          <button
                            onClick={() => onEditPayslip?.(ps)}
                            className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-700 font-bold rounded-lg text-xs transition-colors flex items-center gap-1"
                            title="Edit Deductions & Salary"
                          >
                            <i className="fa-solid fa-pen-to-square"></i> Edit
                          </button>
                          <button
                            onClick={() => onApprovePayslip?.(ps)}
                            className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold rounded-lg text-xs transition-colors flex items-center gap-1"
                            title="Approve Payslip"
                          >
                            <i className="fa-solid fa-check"></i> Approve
                          </button>
                        </>
                      )}
                      <button
                        onClick={() => onSelectPayslip(ps)}
                        className="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold rounded-lg text-xs transition-colors flex items-center gap-1.5"
                        title="View Full Payslip"
                      >
                        <i className="fa-solid fa-file-invoice"></i> View
                      </button>
                      <button
                        onClick={() => downloadPayslip(ps)}
                        className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-lg text-xs transition-colors flex items-center gap-1.5"
                        title="Download Payslip HTML"
                      >
                        <i className="fa-solid fa-download text-indigo-600"></i> Download
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
