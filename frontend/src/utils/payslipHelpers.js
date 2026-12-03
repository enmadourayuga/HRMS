// Shared helpers for payslip calculations, currency formatting, and Indian numbering words

const ONES = [
  '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
  'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
  'Seventeen', 'Eighteen', 'Nineteen'
];

const TENS = [
  '', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'
];

function twoDigitsToWords(n) {
  if (n < 20) return ONES[n];
  const ten = Math.floor(n / 10);
  const one = n % 10;
  return one ? `${TENS[ten]}-${ONES[one]}` : TENS[ten];
}

function integerToWordsINR(num) {
  if (num === 0) return 'Zero';
  const parts = [];

  const crore = Math.floor(num / 10000000);
  num %= 10000000;
  const lakh = Math.floor(num / 100000);
  num %= 100000;
  const thousand = Math.floor(num / 1000);
  num %= 1000;
  const hundred = Math.floor(num / 100);
  const remainder = num % 100;

  if (crore > 0) parts.push(`${integerToWordsINR(crore)} Crore`);
  if (lakh > 0) parts.push(`${twoDigitsToWords(lakh)} Lakh`);
  if (thousand > 0) parts.push(`${twoDigitsToWords(thousand)} Thousand`);
  if (hundred > 0) parts.push(`${ONES[hundred]} Hundred`);
  if (remainder > 0) parts.push(twoDigitsToWords(remainder));

  return parts.join(' ');
}

export function numberToWordsINR(amount) {
  const numeric = Math.max(0, Number(amount) || 0);
  const rounded = Math.round(numeric * 100) / 100;
  const rupees = Math.floor(rounded);
  const paise = Math.round((rounded - rupees) * 100);

  const rupeeWords = `${integerToWordsINR(rupees)} Rupees`;
  if (paise > 0) {
    return `Indian Rupees ${integerToWordsINR(rupees)} and ${twoDigitsToWords(paise)} Paise Only`;
  }
  return `Indian Rupees ${rupeeWords.replace(/ Rupees$/, '')} Only`;
}

export function formatINR(amount, withDecimals = true) {
  const numeric = Number(amount || 0);
  return `₹${numeric.toLocaleString('en-IN', {
    minimumFractionDigits: withDecimals ? 2 : 0,
    maximumFractionDigits: withDecimals ? 2 : 0,
  })}`;
}

export function extractPayslipBreakdown(slip) {
  if (!slip) {
    return {
      earnings: [],
      deductions: [],
      grossPay: 0,
      totalDeductions: 0,
      netPay: 0,
      attendance: null,
    };
  }

  const baseSalary = Number(slip.base_salary || 0);
  const allowances = slip.allowances || {};

  const earnings = [
    { label: 'Basic Salary', amount: baseSalary },
  ];

  const allowanceLabels = {
    hra: 'House Rent Allowance (HRA)',
    specialAllowance: 'Special Allowance',
    conveyance: 'Conveyance Allowance',
  };

  Object.entries(allowanceLabels).forEach(([key, label]) => {
    const val = Number(allowances[key] || 0);
    if (val > 0) {
      earnings.push({ label, amount: val });
    }
  });

  Object.entries(allowances).forEach(([key, val]) => {
    if (!allowanceLabels[key] && Number(val || 0) > 0) {
      const formattedKey = key.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase());
      earnings.push({ label: formattedKey, amount: Number(val) });
    }
  });

  const ded = slip.deductions || {};
  const lopAmount = Number(ded.attendanceDeduction ?? ded.lossOfPay ?? 0);

  const deductions = [
    { label: 'Income Tax (TDS)', amount: Number(ded.incomeTax || 0) },
    { label: 'Provident Fund (PF)', amount: Number(ded.providentFund || 0) },
    { label: 'Employee State Insurance (ESI)', amount: Number(ded.esi || 0) },
    { label: 'Health Insurance', amount: Number(ded.healthInsurance || 0) },
    { label: 'Attendance / LOP Deduction', amount: lopAmount },
    ...(Number(ded.advanceSalary || 0) > 0
      ? [{ label: 'Advance Salary Deduction', amount: Number(ded.advanceSalary) }]
      : []),
  ];

  const computedGross = earnings.reduce((sum, item) => sum + item.amount, 0);
  const grossPay = Number(slip.gross_pay) > 0 ? Number(slip.gross_pay) : computedGross;

  const computedDeductions = deductions.reduce((sum, item) => sum + item.amount, 0);
  const totalDeductions =
    slip.total_deductions !== undefined && slip.total_deductions !== null
      ? Number(slip.total_deductions)
      : computedDeductions;

  const netPay =
    slip.net_pay !== undefined && slip.net_pay !== null
      ? Number(slip.net_pay)
      : Math.max(0, grossPay - totalDeductions);

  const att = slip.attendance_summary || {};
  const attendance =
    Object.keys(att).length > 0
      ? {
          workingDays: att.salaryDivisor ?? att.totalWorkingDays ?? 30,
          presentDays: att.presentDays ?? '-',
          absentDays: att.lopDays ?? att.absentDays ?? 0,
          lateDays: att.lateDays ?? 0,
          perDayRate: Number(att.perDayRate || 0),
          payableDays: att.payableDays ?? '-',
        }
      : null;

  return {
    earnings,
    deductions,
    grossPay,
    totalDeductions,
    netPay,
    attendance,
  };
}
