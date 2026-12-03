// Utility to generate and download an official printable payslip document
import {
  extractPayslipBreakdown,
  formatINR,
  numberToWordsINR,
} from './payslipHelpers';

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function downloadPayslip(slip) {
  if (!slip) return;

  const {
    earnings,
    deductions,
    grossPay,
    totalDeductions,
    netPay,
    attendance,
  } = extractPayslipBreakdown(slip);

  const rowCount = Math.max(earnings.length, deductions.length);
  const breakdownRowsHtml = Array.from({ length: rowCount }, (_, idx) => {
    const earning = earnings[idx];
    const deduction = deductions[idx];
    return `
      <tr>
        <td>${earning ? escapeHtml(earning.label) : ''}</td>
        <td class="amount col-divider">${earning ? formatINR(earning.amount) : ''}</td>
        <td>${deduction ? escapeHtml(deduction.label) : ''}</td>
        <td class="amount">${deduction ? formatINR(deduction.amount) : ''}</td>
      </tr>`;
  }).join('');

  const attendanceHtml = attendance
    ? `
    <div class="section-box">
      <div class="section-header">Attendance &amp; Leave Without Pay (LOP) Summary</div>
      <table class="att-table">
        <thead>
          <tr>
            <th>Working Days</th>
            <th>Present Days</th>
            <th>Absent / LOP</th>
            <th>Late Days</th>
            <th>Per-Day Rate</th>
            <th>Payable Days</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>${escapeHtml(attendance.workingDays)}</td>
            <td>${escapeHtml(attendance.presentDays)}</td>
            <td style="color: #be123c;">${escapeHtml(attendance.absentDays)}d</td>
            <td>${escapeHtml(attendance.lateDays)}</td>
            <td class="mono">${formatINR(attendance.perDayRate, false)}</td>
            <td>${escapeHtml(attendance.payableDays)}</td>
          </tr>
        </tbody>
      </table>
    </div>`
    : '';

  const statusText = slip.status || 'Approved';
  const statusClass =
    statusText === 'Approved' || statusText === 'Paid'
      ? 'status-approved'
      : statusText === 'Rejected'
      ? 'status-rejected'
      : 'status-pending';

  const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Payslip - ${escapeHtml(slip.employee_name)} (${escapeHtml(slip.month)} ${escapeHtml(slip.year)})</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif;
      background: #f1f5f9;
      color: #0f172a;
      padding: 32px 16px;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .payslip-sheet {
      max-width: 780px;
      margin: 0 auto;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-top: 4px solid #0f172a;
      padding: 28px;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      padding-bottom: 18px;
      border-bottom: 1px solid #cbd5e1;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .brand-mark {
      width: 44px;
      height: 44px;
      background: #0f172a;
      color: #ffffff;
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 800;
      font-size: 16px;
    }
    .brand-title {
      font-size: 20px;
      font-weight: 800;
      color: #0f172a;
      letter-spacing: -0.3px;
    }
    .brand-sub {
      font-size: 11px;
      color: #64748b;
      margin-top: 2px;
    }
    .doc-meta { text-align: right; }
    .doc-title {
      font-size: 16px;
      font-weight: 800;
      letter-spacing: 2px;
      text-transform: uppercase;
      color: #0f172a;
    }
    .doc-period {
      font-size: 12px;
      font-weight: 600;
      color: #475569;
      margin-top: 2px;
    }
    .status-badge {
      display: inline-block;
      margin-top: 6px;
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.6px;
      padding: 2px 10px;
      border: 1px solid;
    }
    .status-approved { background: #ecfdf5; color: #065f46; border-color: #047857; }
    .status-rejected { background: #fff1f2; color: #9f1239; border-color: #be123c; }
    .status-pending { background: #fffbeb; color: #92400e; border-color: #b45309; }

    .section-box {
      margin-top: 16px;
      border: 1px solid #cbd5e1;
    }
    .section-header {
      background: #f1f5f9;
      padding: 6px 14px;
      border-bottom: 1px solid #cbd5e1;
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.6px;
      color: #334155;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 12px;
    }
    .meta-table td {
      padding: 8px 14px;
      border-bottom: 1px solid #e2e8f0;
    }
    .meta-table tr:last-child td { border-bottom: none; }
    .meta-label { color: #64748b; font-weight: 500; width: 18%; }
    .meta-val { color: #0f172a; font-weight: 700; width: 32%; }
    .col-divider { border-right: 1px solid #cbd5e1; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }

    .att-table th {
      background: #f8fafc;
      padding: 6px 8px;
      font-size: 10px;
      font-weight: 600;
      text-transform: uppercase;
      color: #64748b;
      border-bottom: 1px solid #e2e8f0;
      border-right: 1px solid #e2e8f0;
    }
    .att-table th:last-child, .att-table td:last-child { border-right: none; }
    .att-table td {
      padding: 8px;
      text-align: center;
      font-weight: 600;
      border-right: 1px solid #e2e8f0;
      font-variant-numeric: tabular-nums;
    }

    .pay-table th {
      background: #f1f5f9;
      padding: 9px 14px;
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.6px;
      color: #334155;
      border-bottom: 1px solid #cbd5e1;
      text-align: left;
    }
    .pay-table th.amount-col { text-align: right; }
    .pay-table td {
      padding: 8px 14px;
      border-bottom: 1px solid #e2e8f0;
      color: #334155;
    }
    .pay-table td.amount {
      text-align: right;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-variant-numeric: tabular-nums;
      font-weight: 600;
      color: #0f172a;
    }
    .pay-table tr.totals-row td {
      background: #f8fafc;
      border-top: 2px solid #cbd5e1;
      border-bottom: none;
      font-weight: 700;
      color: #0f172a;
      padding: 10px 14px;
    }

    .net-box {
      margin-top: 16px;
      border: 2px solid #0f172a;
      background: #f8fafc;
      padding: 14px 16px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
    }
    .net-label {
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.6px;
      color: #64748b;
    }
    .net-words {
      font-size: 11px;
      font-weight: 500;
      color: #334155;
      margin-top: 4px;
    }
    .net-amount {
      font-size: 20px;
      font-weight: 800;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-variant-numeric: tabular-nums;
      color: #0f172a;
      white-space: nowrap;
    }

    .footer {
      margin-top: 22px;
      padding-top: 12px;
      border-top: 1px solid #cbd5e1;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 10px;
      color: #64748b;
      gap: 12px;
    }
    .btn-print {
      background: #0f172a;
      color: #ffffff;
      border: none;
      padding: 8px 16px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    @media print {
      body { background: #ffffff; padding: 0; }
      .payslip-sheet { max-width: 100%; border-color: #cbd5e1; }
      .btn-print { display: none; }
    }
  </style>
</head>
<body>
  <div class="payslip-sheet">
    <div class="header">
      <div class="brand">
        <div class="brand-mark">NH</div>
        <div>
          <div class="brand-title">NexusHR Technologies</div>
          <div class="brand-sub">Corporate Payroll &amp; Compensation Division</div>
        </div>
      </div>
      <div class="doc-meta">
        <div class="doc-title">Payslip</div>
        <div class="doc-period">${escapeHtml(slip.month)} ${escapeHtml(slip.year)}</div>
        <span class="status-badge ${statusClass}">${escapeHtml(statusText)}</span>
      </div>
    </div>

    <div class="section-box">
      <div class="section-header">Employee &amp; Disbursement Summary</div>
      <table class="meta-table">
        <tbody>
          <tr>
            <td class="meta-label">Employee Name</td>
            <td class="meta-val col-divider">${escapeHtml(slip.employee_name || '-')}</td>
            <td class="meta-label">Pay Period</td>
            <td class="meta-val">${escapeHtml(slip.month)} ${escapeHtml(slip.year)}</td>
          </tr>
          <tr>
            <td class="meta-label">Employee ID</td>
            <td class="meta-val mono col-divider">${escapeHtml(slip.employee_id || '-')}</td>
            <td class="meta-label">Pay Date</td>
            <td class="meta-val">${escapeHtml(slip.pay_date || 'Month-End')}</td>
          </tr>
          <tr>
            <td class="meta-label">Statement Ref</td>
            <td class="meta-val mono col-divider" style="font-size: 11px;">${escapeHtml(slip.id)}</td>
            <td class="meta-label">Payment Mode</td>
            <td class="meta-val" style="font-weight: 500;">Direct Bank Transfer${slip.reviewed_by ? ` (Approved by ${escapeHtml(slip.reviewed_by)})` : ''}</td>
          </tr>
        </tbody>
      </table>
    </div>

    ${attendanceHtml}

    <div class="section-box">
      <table class="pay-table">
        <thead>
          <tr>
            <th style="width: 32%;">Earnings</th>
            <th class="amount-col col-divider" style="width: 18%;">Amount (INR)</th>
            <th style="width: 32%;">Deductions</th>
            <th class="amount-col" style="width: 18%;">Amount (INR)</th>
          </tr>
        </thead>
        <tbody>
          ${breakdownRowsHtml}
          <tr class="totals-row">
            <td>Gross Earnings (A)</td>
            <td class="amount col-divider">${formatINR(grossPay)}</td>
            <td>Total Deductions (B)</td>
            <td class="amount">${formatINR(totalDeductions)}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="net-box">
      <div>
        <div class="net-label">Net Take-Home Pay (A &minus; B)</div>
        <div class="net-words"><span style="color: #64748b;">In Words:</span> ${escapeHtml(numberToWordsINR(netPay))}</div>
      </div>
      <div class="net-amount">${formatINR(netPay)}</div>
    </div>

    <div class="footer">
      <div>This is a computer-generated salary statement and does not require a physical signature.</div>
      <div style="display: flex; align-items: center; gap: 12px;">
        <span style="font-weight: 600;">NexusHR Payroll &bull; Confidential</span>
        <button class="btn-print" onclick="window.print()">Print Payslip</button>
      </div>
    </div>
  </div>
</body>
</html>`;

  const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const safeName = (slip.employee_name || slip.employee_id || 'Employee').replace(/[^a-zA-Z0-9_-]/g, '_');
  link.download = `Payslip_${safeName}_${slip.month}_${slip.year}.html`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
