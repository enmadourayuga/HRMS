import React, { useState, useEffect } from 'react';
import { downloadPayslip } from '../../utils/payslipDownload';
import PrintablePayslip from './PrintablePayslip';
import { validateNonNegativeNumber, MAX_MONEY_AMOUNT } from '../../utils/validation';

export default function PayslipModal({
  selectedPayslip,
  isHR = false,
  initialEditMode = false,
  onApprove,
  onReject,
  onSave,
  onClose
}) {
  const [isEditing, setIsEditing] = useState(initialEditMode);
  const [saving, setSaving] = useState(false);
  const [localError, setLocalError] = useState('');
  const [showDeductionBreakdown, setShowDeductionBreakdown] = useState(false);
  const [baseSalary, setBaseSalary] = useState(0);
  const [attendanceDeduction, setAttendanceDeduction] = useState(0);
  const [incomeTax, setIncomeTax] = useState(0);
  const [providentFund, setProvidentFund] = useState(0);
  const [esi, setEsi] = useState(0);
  const [healthInsurance, setHealthInsurance] = useState(0);
  const [advanceSalary, setAdvanceSalary] = useState(0);

  useEffect(() => {
    if (!selectedPayslip) return;
    setIsEditing(Boolean(initialEditMode && isHR));
    setLocalError('');
    setShowDeductionBreakdown(false);
    const ded = selectedPayslip.deductions || {};
    const lop = ded.attendanceDeduction !== undefined
      ? Number(ded.attendanceDeduction)
      : ded.lossOfPay !== undefined
        ? Number(ded.lossOfPay)
        : Number(selectedPayslip.total_deductions || 0);

    setBaseSalary(Number(selectedPayslip.base_salary || 0));
    setAttendanceDeduction(lop);
    setIncomeTax(Number(ded.incomeTax || 0));
    setProvidentFund(Number(ded.providentFund || 0));
    setEsi(Number(ded.esi || 0));
    setHealthInsurance(Number(ded.healthInsurance || 0));
    setAdvanceSalary(Number(ded.advanceSalary || 0));
  }, [selectedPayslip, initialEditMode, isHR]);

  if (!selectedPayslip) return null;

  const allowances = selectedPayslip.allowances || {};
  const allowanceSum =
    Number(allowances.hra || 0) +
    Number(allowances.specialAllowance || 0) +
    Number(allowances.conveyance || 0);

  const computedGross = Math.max(0, Number(baseSalary || 0) + allowanceSum);
  const computedTotalDeductions = Math.max(
    0,
    Number(attendanceDeduction || 0) +
    Number(incomeTax || 0) +
    Number(providentFund || 0) +
    Number(esi || 0) +
    Number(healthInsurance || 0) +
    Number(advanceSalary || 0)
  );
  const computedNet = Math.max(0, computedGross - computedTotalDeductions);

  const attSummary = selectedPayslip.attendance_summary || {};
  const hasAttSummary = Object.keys(attSummary).length > 0;

  const handleSave = async (andApprove) => {
    if (!onSave) return;
    setLocalError('');
    const err =
      validateNonNegativeNumber(baseSalary, 'Base salary', MAX_MONEY_AMOUNT, false) ||
      validateNonNegativeNumber(attendanceDeduction, 'Attendance / LOP deduction', MAX_MONEY_AMOUNT, false) ||
      validateNonNegativeNumber(incomeTax, 'Income Tax / TDS', MAX_MONEY_AMOUNT, false) ||
      validateNonNegativeNumber(providentFund, 'Provident Fund / PF', MAX_MONEY_AMOUNT, false) ||
      validateNonNegativeNumber(esi, 'ESI', MAX_MONEY_AMOUNT, false) ||
      validateNonNegativeNumber(healthInsurance, 'Health Insurance', MAX_MONEY_AMOUNT, false) ||
      validateNonNegativeNumber(advanceSalary, 'Advance Salary Deduction', MAX_MONEY_AMOUNT, false);
    if (err) {
      setLocalError(err);
      return;
    }
    setSaving(true);
    try {
      const payload = {
        base_salary: Number(baseSalary || 0),
        gross_pay: computedGross,
        deductions: {
          ...(selectedPayslip.deductions || {}),
          incomeTax: Number(incomeTax || 0),
          providentFund: Number(providentFund || 0),
          esi: Number(esi || 0),
          healthInsurance: Number(healthInsurance || 0),
          advanceSalary: Number(advanceSalary || 0),
          attendanceDeduction: Number(attendanceDeduction || 0),
          lossOfPay: Number(attendanceDeduction || 0)
        },
        total_deductions: computedTotalDeductions,
        net_pay: computedNet
      };
      await onSave(selectedPayslip.id, payload, andApprove);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 print:hidden">
        <div className="bg-white rounded-3xl max-w-xl w-full p-8 shadow-2xl modal-enter max-h-[90vh] overflow-y-auto no-scrollbar">
          <div className="flex items-center justify-between pb-4 border-b border-slate-200">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center font-bold text-sm">
                <i className="fa-solid fa-people-roof"></i>
              </div>
              <div>
                <h3 className="font-extrabold text-slate-900 text-base leading-tight">NexusHR Technologies</h3>
                <p className="text-[10px] text-slate-400">
                  {isEditing ? 'Edit Payslip & Deductions' : 'Monthly Salary Statement'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span
                className={`px-2.5 py-0.5 rounded-full font-bold text-[10px] ${selectedPayslip.status === 'Approved' || selectedPayslip.status === 'Paid'
                  ? 'bg-emerald-100 text-emerald-700'
                  : selectedPayslip.status === 'Rejected'
                    ? 'bg-rose-100 text-rose-700'
                    : 'bg-amber-100 text-amber-700'
                  }`}
              >
                {selectedPayslip.status}
              </span>
              <button onClick={onClose} className="text-slate-400 hover:text-slate-600 print:hidden">
                <i className="fa-solid fa-xmark text-lg"></i>
              </button>
            </div>
          </div>

          <div className="py-6 space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl">
              <div>
                <div className="text-slate-400 text-[10px] uppercase font-bold">Employee</div>
                <div className="font-bold text-slate-900 text-sm mt-0.5">{selectedPayslip.employee_name}</div>
                <div className="text-slate-500">{selectedPayslip.employee_id}</div>
              </div>
              <div>
                <div className="text-slate-400 text-[10px] uppercase font-bold">Pay Period</div>
                <div className="font-bold text-slate-900 text-sm mt-0.5">
                  {selectedPayslip.month} {selectedPayslip.year}
                </div>
                <div className="text-slate-500">Pay Date: {selectedPayslip.pay_date || 'Month-end'}</div>
              </div>
            </div>

            {hasAttSummary && (
              <div className="bg-indigo-50/60 border border-indigo-100 rounded-xl p-3.5 space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-700">
                  Attendance & LOP Breakdown
                </div>
                <div className="grid grid-cols-3 gap-2 text-[11px] text-slate-700">
                  <div>
                    <span className="text-slate-400">Working Days:</span>{' '}
                    <span className="font-semibold">{attSummary.salaryDivisor ?? attSummary.totalWorkingDays ?? 30}</span>
                  </div>
                  <div>
                    <span className="text-slate-400">Present:</span>{' '}
                    <span className="font-semibold">{attSummary.presentDays ?? '-'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400">Absent / LOP:</span>{' '}
                    <span className="font-semibold text-rose-600">{attSummary.lopDays ?? attSummary.absentDays ?? 0}d</span>
                  </div>
                  <div>
                    <span className="text-slate-400">Late Days:</span>{' '}
                    <span className="font-semibold">{attSummary.lateDays ?? 0}</span>
                  </div>
                  <div>
                    <span className="text-slate-400">Per-Day Rate:</span>{' '}
                    <span className="font-mono font-semibold">₹{Number(attSummary.perDayRate || 0).toLocaleString('en-IN')}</span>
                  </div>
                  <div>
                    <span className="text-slate-400">Payable Days:</span>{' '}
                    <span className="font-semibold">{attSummary.payableDays ?? '-'}</span>
                  </div>
                </div>
              </div>
            )}

            {isEditing ? (
              <div className="border border-amber-200 bg-amber-50/30 rounded-xl p-4 space-y-3">
                <div className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                  <i className="fa-solid fa-pen-to-square text-amber-600"></i>
                  Edit Compensation & Deductions
                </div>

                {localError && (
                  <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                    <i className="fa-solid fa-circle-exclamation shrink-0"></i>
                    <span>{localError}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Base Salary (₹)</label>
                    <input
                      type="number"
                      min="0"
                      max={MAX_MONEY_AMOUNT}
                      step="0.01"
                      value={baseSalary}
                      onChange={(e) => {
                        setLocalError('');
                        setBaseSalary(e.target.value);
                      }}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Attendance / LOP Deduction (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      max={MAX_MONEY_AMOUNT}
                      step="0.01"
                      value={attendanceDeduction}
                      onChange={(e) => {
                        setLocalError('');
                        setAttendanceDeduction(e.target.value);
                      }}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Income Tax / TDS (₹)</label>
                    <input
                      type="number"
                      min="0"
                      max={MAX_MONEY_AMOUNT}
                      step="0.01"
                      value={incomeTax}
                      onChange={(e) => {
                        setLocalError('');
                        setIncomeTax(e.target.value);
                      }}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Provident Fund / PF (₹)</label>
                    <input
                      type="number"
                      min="0"
                      max={MAX_MONEY_AMOUNT}
                      step="0.01"
                      value={providentFund}
                      onChange={(e) => {
                        setLocalError('');
                        setProvidentFund(e.target.value);
                      }}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">ESI (₹)</label>
                    <input
                      type="number"
                      min="0"
                      max={MAX_MONEY_AMOUNT}
                      step="0.01"
                      value={esi}
                      onChange={(e) => {
                        setLocalError('');
                        setEsi(e.target.value);
                      }}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Health Insurance (₹)</label>
                    <input
                      type="number"
                      min="0"
                      max={MAX_MONEY_AMOUNT}
                      step="0.01"
                      value={healthInsurance}
                      onChange={(e) => {
                        setLocalError('');
                        setHealthInsurance(e.target.value);
                      }}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Advance Salary Deduction (₹)</label>
                    <input
                      type="number"
                      min="0"
                      max={MAX_MONEY_AMOUNT}
                      step="0.01"
                      value={advanceSalary}
                      onChange={(e) => {
                        setLocalError('');
                        setAdvanceSalary(e.target.value);
                      }}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>

                <div className="pt-3 border-t border-amber-200/70 space-y-1.5">
                  <div className="flex justify-between text-slate-600">
                    <span>Updated Total Deductions</span>
                    <span className="font-mono font-semibold text-rose-600">
                      -₹{computedTotalDeductions.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="flex justify-between text-emerald-800 font-bold text-sm">
                    <span>Updated Net Take-Home Pay</span>
                    <span className="font-mono">₹{computedNet.toLocaleString('en-IN')}</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="bg-slate-100/70 px-4 py-2 font-bold text-slate-700 flex justify-between">
                  <span>Description</span>
                  <span>Amount</span>
                </div>
                <div className="p-4 space-y-2">
                  <div className="flex justify-between">
                    <span className="text-slate-600">Base Salary</span>
                    <span className="font-mono font-semibold">
                      ₹{Number(selectedPayslip.base_salary).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="pt-1 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setShowDeductionBreakdown((prev) => !prev)}
                      aria-expanded={showDeductionBreakdown}
                      className="w-full flex justify-between items-center text-rose-600 font-semibold py-1 hover:bg-rose-50/50 rounded-lg px-1 -mx-1 transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-1.5">
                        <i
                          className={`fa-solid fa-chevron-right text-[10px] transition-transform duration-200 print:hidden ${showDeductionBreakdown ? 'rotate-90' : ''
                            }`}
                        ></i>
                        <span>Total Deductions</span>
                        <span className="text-[10px] font-normal text-rose-400 print:hidden">
                          ({showDeductionBreakdown ? 'Hide breakdown' : 'Show breakdown'})
                        </span>
                      </span>
                      <span className="font-mono font-semibold">
                        -₹{Number(selectedPayslip.total_deductions).toLocaleString('en-IN')}
                      </span>
                    </button>

                    <div
                      className={`${showDeductionBreakdown ? 'block' : 'hidden print:block'
                        } pl-4 pr-1 pt-1.5 space-y-1.5 border-l-2 border-rose-100 ml-1 mt-1`}
                    >
                      {[
                        {
                          label: 'Income Tax / TDS',
                          amount: Number(selectedPayslip.deductions?.incomeTax || 0),
                        },
                        {
                          label: 'Provident Fund (PF)',
                          amount: Number(selectedPayslip.deductions?.providentFund || 0),
                        },
                        {
                          label: 'ESI (Employee State Insurance)',
                          amount: Number(selectedPayslip.deductions?.esi || 0),
                        },
                        {
                          label: 'Health Insurance',
                          amount: Number(selectedPayslip.deductions?.healthInsurance || 0),
                        },
                        {
                          label: 'Attendance / LOP Deduction',
                          amount: Number(
                            selectedPayslip.deductions?.attendanceDeduction ??
                            selectedPayslip.deductions?.lossOfPay ??
                            0
                          ),
                        },
                        ...(Number(selectedPayslip.deductions?.advanceSalary || 0) > 0
                          ? [
                            {
                              label: 'Advance Salary Deduction',
                              amount: Number(selectedPayslip.deductions.advanceSalary),
                            },
                          ]
                          : []),
                      ].map((item) => (
                        <div key={item.label} className="flex justify-between text-rose-600/80 text-xs">
                          <span>{item.label}</span>
                          <span className="font-mono">
                            -₹{item.amount.toLocaleString('en-IN')}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="bg-emerald-50 px-4 py-3 border-t border-emerald-100 flex justify-between text-emerald-800 font-bold text-sm">
                  <span>Net Take-Home Pay</span>
                  <span className="font-mono">₹{Number(selectedPayslip.net_pay).toLocaleString('en-IN')}</span>
                </div>
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs print:hidden">
            <span className="text-slate-400">Statement ID: {selectedPayslip.id}</span>
            <div className="flex flex-wrap items-center gap-2">
              {isEditing ? (
                <>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setIsEditing(false)}
                    className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSave(false)}
                    className="px-3.5 py-2 bg-amber-500 hover:bg-amber-400 text-white font-bold rounded-xl shadow-sm transition-colors flex items-center gap-1.5"
                  >
                    <i className="fa-solid fa-floppy-disk"></i> Save Changes
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSave(true)}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl shadow-md transition-colors flex items-center gap-1.5"
                  >
                    <i className="fa-solid fa-check"></i> Save & Approve
                  </button>
                </>
              ) : (
                <>
                  {isHR && selectedPayslip.status === 'Pending Approval' && (
                    <>
                      <button
                        type="button"
                        onClick={() => onReject?.(selectedPayslip)}
                        className="px-3.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold rounded-xl transition-colors flex items-center gap-1.5"
                      >
                        <i className="fa-solid fa-xmark"></i> Reject & Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => onApprove?.(selectedPayslip)}
                        className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl shadow-sm transition-colors flex items-center gap-1.5"
                      >
                        <i className="fa-solid fa-check"></i> Approve
                      </button>
                    </>
                  )}
                  {isHR && selectedPayslip.status === 'Rejected' && (
                    <>
                      <button
                        type="button"
                        onClick={() => setIsEditing(true)}
                        className="px-3.5 py-2 bg-amber-50 hover:bg-amber-100 text-amber-700 font-bold rounded-xl transition-colors flex items-center gap-1.5"
                      >
                        <i className="fa-solid fa-pen-to-square"></i> Edit Payslip
                      </button>
                      <button
                        type="button"
                        onClick={() => onApprove?.(selectedPayslip)}
                        className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl shadow-sm transition-colors flex items-center gap-1.5"
                      >
                        <i className="fa-solid fa-check"></i> Approve
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => downloadPayslip(selectedPayslip)}
                    className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl transition-colors flex items-center gap-2"
                  >
                    <i className="fa-solid fa-download text-indigo-600"></i> Download
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl shadow-md flex items-center gap-2"
                  >
                    <i className="fa-solid fa-print"></i> Print Payslip
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
      <PrintablePayslip payslip={selectedPayslip} />
    </>
  );
}
