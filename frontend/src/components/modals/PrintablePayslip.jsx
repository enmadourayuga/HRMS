import React from 'react';
import { createPortal } from 'react-dom';
import {
  extractPayslipBreakdown,
  formatINR,
  numberToWordsINR,
} from '../../utils/payslipHelpers';

export default function PrintablePayslip({ payslip }) {
  if (!payslip || typeof document === 'undefined') return null;

  const {
    earnings,
    deductions,
    grossPay,
    totalDeductions,
    netPay,
    attendance,
  } = extractPayslipBreakdown(payslip);

  const rowCount = Math.max(earnings.length, deductions.length);
  const rows = Array.from({ length: rowCount }, (_, idx) => ({
    earning: earnings[idx] || null,
    deduction: deductions[idx] || null,
  }));

  const statusText = payslip.status || 'Approved';
  const statusClasses =
    statusText === 'Approved' || statusText === 'Paid'
      ? 'border-emerald-700 text-emerald-800 bg-emerald-50'
      : statusText === 'Rejected'
      ? 'border-rose-700 text-rose-800 bg-rose-50'
      : 'border-amber-700 text-amber-800 bg-amber-50';

  return createPortal(
    <div id="payslip-print-portal" className="hidden print:block">
      <div className="border border-slate-300 border-t-4 border-t-slate-900 bg-white text-slate-900 p-7">
        {/* Corporate Header */}
        <div className="flex items-start justify-between pb-5 border-b border-slate-300">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 bg-slate-900 text-white flex items-center justify-center font-extrabold text-base tracking-tight">
              NH
            </div>
            <div>
              <h1 className="text-xl font-extrabold tracking-tight text-slate-900 leading-tight">
                NexusHR Technologies
              </h1>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Corporate Payroll &amp; Compensation Division
              </p>
            </div>
          </div>

          <div className="text-right">
            <div className="text-base font-extrabold tracking-widest uppercase text-slate-900">
              Payslip
            </div>
            <div className="text-xs font-semibold text-slate-600 mt-0.5">
              {payslip.month} {payslip.year}
            </div>
            <span
              className={`inline-block mt-1.5 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider border ${statusClasses}`}
            >
              {statusText}
            </span>
          </div>
        </div>

        {/* Employee & Pay Period Details */}
        <div className="mt-5 border border-slate-300">
          <div className="bg-slate-100 px-3.5 py-1.5 border-b border-slate-300 text-[10px] font-bold uppercase tracking-wider text-slate-700">
            Employee &amp; Disbursement Summary
          </div>
          <table className="w-full text-xs border-collapse">
            <tbody>
              <tr className="border-b border-slate-200">
                <td className="px-3.5 py-2 text-slate-500 font-medium w-[18%]">Employee Name</td>
                <td className="px-3.5 py-2 font-bold text-slate-900 w-[32%] border-r border-slate-200">
                  {payslip.employee_name || '-'}
                </td>
                <td className="px-3.5 py-2 text-slate-500 font-medium w-[18%]">Pay Period</td>
                <td className="px-3.5 py-2 font-bold text-slate-900 w-[32%]">
                  {payslip.month} {payslip.year}
                </td>
              </tr>
              <tr className="border-b border-slate-200">
                <td className="px-3.5 py-2 text-slate-500 font-medium">Employee ID</td>
                <td className="px-3.5 py-2 font-mono font-semibold text-slate-800 border-r border-slate-200">
                  {payslip.employee_id || '-'}
                </td>
                <td className="px-3.5 py-2 text-slate-500 font-medium">Pay Date</td>
                <td className="px-3.5 py-2 font-semibold text-slate-800">
                  {payslip.pay_date || 'Month-End'}
                </td>
              </tr>
              <tr>
                <td className="px-3.5 py-2 text-slate-500 font-medium">Statement Ref</td>
                <td className="px-3.5 py-2 font-mono text-[11px] text-slate-700 border-r border-slate-200">
                  {payslip.id}
                </td>
                <td className="px-3.5 py-2 text-slate-500 font-medium">Payment Mode</td>
                <td className="px-3.5 py-2 text-slate-800 font-medium">
                  Direct Bank Transfer
                  {payslip.reviewed_by ? ` (Approved by ${payslip.reviewed_by})` : ''}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Attendance & LOP Summary */}
        {attendance && (
          <div className="mt-4 border border-slate-300">
            <div className="bg-slate-100 px-3.5 py-1.5 border-b border-slate-300 text-[10px] font-bold uppercase tracking-wider text-slate-700">
              Attendance &amp; Leave Without Pay (LOP) Summary
            </div>
            <table className="w-full text-xs border-collapse text-center">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                  <th className="py-1.5 px-2 border-r border-slate-200">Working Days</th>
                  <th className="py-1.5 px-2 border-r border-slate-200">Present Days</th>
                  <th className="py-1.5 px-2 border-r border-slate-200">Absent / LOP</th>
                  <th className="py-1.5 px-2 border-r border-slate-200">Late Days</th>
                  <th className="py-1.5 px-2 border-r border-slate-200">Per-Day Rate</th>
                  <th className="py-1.5 px-2">Payable Days</th>
                </tr>
              </thead>
              <tbody>
                <tr className="font-semibold text-slate-900 tabular-nums">
                  <td className="py-2 px-2 border-r border-slate-200">{attendance.workingDays}</td>
                  <td className="py-2 px-2 border-r border-slate-200">{attendance.presentDays}</td>
                  <td className="py-2 px-2 border-r border-slate-200 text-rose-700">
                    {attendance.absentDays}d
                  </td>
                  <td className="py-2 px-2 border-r border-slate-200">{attendance.lateDays}</td>
                  <td className="py-2 px-2 border-r border-slate-200 font-mono">
                    {formatINR(attendance.perDayRate, false)}
                  </td>
                  <td className="py-2 px-2">{attendance.payableDays}</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}

        {/* Earnings & Deductions Side-by-Side Table */}
        <div className="mt-4 border border-slate-300">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-300 text-[10px] font-bold uppercase tracking-wider text-slate-700">
                <th className="text-left px-3.5 py-2.5 w-[32%]">Earnings</th>
                <th className="text-right px-3.5 py-2.5 w-[18%] border-r border-slate-300">
                  Amount (INR)
                </th>
                <th className="text-left px-3.5 py-2.5 w-[32%]">Deductions</th>
                <th className="text-right px-3.5 py-2.5 w-[18%]">Amount (INR)</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, idx) => (
                <tr key={idx} className="border-b border-slate-200">
                  <td className="px-3.5 py-2 text-slate-700">
                    {row.earning ? row.earning.label : ''}
                  </td>
                  <td className="px-3.5 py-2 text-right font-mono tabular-nums font-medium text-slate-900 border-r border-slate-300">
                    {row.earning ? formatINR(row.earning.amount) : ''}
                  </td>
                  <td className="px-3.5 py-2 text-slate-700">
                    {row.deduction ? row.deduction.label : ''}
                  </td>
                  <td className="px-3.5 py-2 text-right font-mono tabular-nums font-medium text-slate-900">
                    {row.deduction ? formatINR(row.deduction.amount) : ''}
                  </td>
                </tr>
              ))}
              <tr className="bg-slate-50 border-t-2 border-slate-300 font-bold text-slate-900">
                <td className="px-3.5 py-2.5">Gross Earnings (A)</td>
                <td className="px-3.5 py-2.5 text-right font-mono tabular-nums border-r border-slate-300">
                  {formatINR(grossPay)}
                </td>
                <td className="px-3.5 py-2.5">Total Deductions (B)</td>
                <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">
                  {formatINR(totalDeductions)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Net Take-Home Pay Callout */}
        <div className="mt-4 border-2 border-slate-900 bg-slate-50 px-4 py-3.5 flex items-center justify-between gap-4">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Net Take-Home Pay (A &minus; B)
            </div>
            <div className="text-[11px] font-medium text-slate-700 mt-1">
              <span className="text-slate-500">In Words:</span> {numberToWordsINR(netPay)}
            </div>
          </div>
          <div className="text-right shrink-0">
            <div className="text-xl font-extrabold font-mono tabular-nums text-slate-900">
              {formatINR(netPay)}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="mt-6 pt-3 border-t border-slate-300 flex items-center justify-between text-[10px] text-slate-500">
          <span>
            This is a computer-generated salary statement and does not require a physical signature.
          </span>
          <span className="font-semibold text-slate-600">
            NexusHR Payroll &bull; Confidential
          </span>
        </div>
      </div>
    </div>,
    document.body
  );
}
