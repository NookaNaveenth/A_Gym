import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatExportDate, monthName } from './dateUtils';

function safe(val) {
  return val == null ? '' : String(val);
}

function formatPeriodRange(start, end) {
  if (!start || !end) return '';
  return `${formatExportDate(start)} - ${formatExportDate(end)}`;
}

function workbookToBlob(wb) {
  const bytes = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  return new Blob([bytes], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

function buildPdfHeader(doc, gym, reportTitle) {
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text(`${safe(gym?.gymName || 'Arnold Strong Gym')} - ${reportTitle}`, 14, 16);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text(
    `Address: ${safe(gym?.address)} | Contact: ${safe(gym?.contactNumber)}`,
    14,
    22
  );
}

function savePdfBlob(doc) {
  return doc.output('blob');
}

export function exportPaymentHistoryExcel(gym, payments) {
  const rows = [
    [`${safe(gym?.gymName || 'Arnold Strong Gym')} — Payment History Report`],
    [`Address: ${safe(gym?.address)} | Contact: ${safe(gym?.contactNumber)}`],
    [],
    ['Customer ID', 'Member Name', 'Billing Period', 'Amount (INR)', 'Payment Date', 'Method', 'UPI Reference', 'Status', 'Reversal Reason'],
    ...payments.map((p) => [
      safe(p.memberCode),
      safe(p.memberName),
      formatPeriodRange(p.periodStart, p.periodEnd),
      Number(p.amount || 0),
      formatExportDate(p.paymentDate),
      safe(p.paymentMethod),
      safe(p.upiReference),
      safe(p.status),
      safe(p.reversalReason),
    ]),
  ];

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [
    { wch: 14 }, { wch: 24 }, { wch: 28 }, { wch: 14 },
    { wch: 15 }, { wch: 10 }, { wch: 20 }, { wch: 12 }, { wch: 26 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Payment History');
  return workbookToBlob(wb);
}

export function exportPaymentHistoryPdf(gym, payments) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  buildPdfHeader(doc, gym, 'Payment History Report');

  autoTable(doc, {
    startY: 28,
    head: [['Customer ID', 'Member', 'Period', 'Amount', 'Pay Date', 'Method', 'UPI Ref', 'Status']],
    body: payments.map((p) => [
      safe(p.memberCode),
      safe(p.memberName),
      formatPeriodRange(p.periodStart, p.periodEnd),
      `Rs. ${Number(p.amount || 0).toFixed(2)}`,
      formatExportDate(p.paymentDate),
      safe(p.paymentMethod),
      safe(p.upiReference),
      safe(p.status),
    ]),
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    headStyles: { fillColor: [31, 41, 55], textColor: [245, 197, 66] },
  });

  return savePdfBlob(doc);
}

export function exportCollectionExcel(gym, report) {
  const periodTitle = `Monthly Collection Report - ${monthName(report.month)} ${report.year}`;
  const rows = [
    [`${safe(gym?.gymName || 'Arnold Strong Gym')} — ${periodTitle}`],
    [`Address: ${safe(gym?.address)} | Contact: ${safe(gym?.contactNumber)}`],
    [],
    [
      `Total Collection: Rs. ${report.totalAmount}`,
      '',
      `Cash (${report.cashCount}): Rs. ${report.cashAmount}`,
      '',
      `UPI (${report.upiCount}): Rs. ${report.upiAmount}`,
    ],
    [],
    ['Customer ID', 'Member Name', 'Billing Period', 'Amount (INR)', 'Payment Date', 'Method', 'UPI Reference'],
    ...(report.transactions || []).map((p) => [
      safe(p.memberCode),
      safe(p.memberName),
      formatPeriodRange(p.periodStart, p.periodEnd),
      Number(p.amount || 0),
      formatExportDate(p.paymentDate),
      safe(p.paymentMethod),
      safe(p.upiReference),
    ]),
  ];

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [
    { wch: 14 }, { wch: 24 }, { wch: 28 }, { wch: 14 },
    { wch: 15 }, { wch: 10 }, { wch: 20 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Monthly Collection');
  return workbookToBlob(wb);
}

export function exportCollectionPdf(gym, report) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const periodTitle = `Monthly Collection Report - ${monthName(report.month)} ${report.year}`;
  buildPdfHeader(doc, gym, periodTitle);

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.text(
    `Total: Rs. ${report.totalAmount} (${report.transactionCount} txns) | Cash: Rs. ${report.cashAmount} (${report.cashCount}) | UPI: Rs. ${report.upiAmount} (${report.upiCount})`,
    14,
    29
  );

  autoTable(doc, {
    startY: 34,
    head: [['Customer ID', 'Member', 'Period', 'Amount', 'Pay Date', 'Method']],
    body: (report.transactions || []).map((p) => [
      safe(p.memberCode),
      safe(p.memberName),
      formatPeriodRange(p.periodStart, p.periodEnd),
      `Rs. ${Number(p.amount || 0).toFixed(2)}`,
      formatExportDate(p.paymentDate),
      safe(p.paymentMethod),
    ]),
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    headStyles: { fillColor: [31, 41, 55], textColor: [245, 197, 66] },
  });

  return savePdfBlob(doc);
}

function exportInstallmentListExcel(gym, title, list, summaryText) {
  const rows = [
    [`${safe(gym?.gymName || 'Arnold Strong Gym')} — ${title}`],
    [`Address: ${safe(gym?.address)} | Contact: ${safe(gym?.contactNumber)}`],
    [],
    [summaryText],
    [],
    ['Customer ID', 'Member Name', 'Phone', 'Billing Period', 'Due Date', 'Amount (INR)', 'Status'],
    ...list.map((inst) => [
      safe(inst.memberCode),
      safe(inst.memberName),
      safe(inst.mobileNumber),
      formatPeriodRange(inst.periodStart, inst.periodEnd),
      formatExportDate(inst.dueDate),
      Number(inst.amount || 0),
      safe(inst.status),
    ]),
  ];

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [
    { wch: 14 }, { wch: 24 }, { wch: 14 }, { wch: 28 },
    { wch: 15 }, { wch: 14 }, { wch: 12 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Report');
  return workbookToBlob(wb);
}

function exportInstallmentListPdf(gym, title, list, summaryText) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  buildPdfHeader(doc, gym, title);

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.text(summaryText, 14, 29);

  autoTable(doc, {
    startY: 34,
    head: [['Customer ID', 'Member', 'Phone', 'Billing Period', 'Due Date', 'Amount', 'Status']],
    body: list.map((inst) => [
      safe(inst.memberCode),
      safe(inst.memberName),
      safe(inst.mobileNumber),
      formatPeriodRange(inst.periodStart, inst.periodEnd),
      formatExportDate(inst.dueDate),
      `Rs. ${Number(inst.amount || 0).toFixed(2)}`,
      safe(inst.status),
    ]),
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    headStyles: { fillColor: [31, 41, 55], textColor: [245, 197, 66] },
  });

  return savePdfBlob(doc);
}

export function exportPaidUnpaidExcel(gym, report) {
  const title = `Paid & Unpaid Report - ${monthName(report.month)} ${report.year}`;
  const summary = `Paid: ${report.paidCount} (Rs. ${report.paidAmount}) | Unpaid: ${report.unpaidCount} (Rs. ${report.unpaidAmount})`;
  return exportInstallmentListExcel(gym, title, report.installments || [], summary);
}

export function exportPaidUnpaidPdf(gym, report) {
  const title = `Paid & Unpaid Report - ${monthName(report.month)} ${report.year}`;
  const summary = `Paid: ${report.paidCount} (Rs. ${report.paidAmount}) | Unpaid: ${report.unpaidCount} (Rs. ${report.unpaidAmount})`;
  return exportInstallmentListPdf(gym, title, report.installments || [], summary);
}

export function exportPendingExcel(gym, report) {
  const summary = `Pending Members: ${report.pendingMemberCount} | Pending Installments: ${report.pendingInstallmentCount} | Total Pending: Rs. ${report.totalPendingAmount}`;
  return exportInstallmentListExcel(gym, 'Pending Payments Report', report.unpaidInstallments || [], summary);
}

export function exportPendingPdf(gym, report) {
  const summary = `Pending Members: ${report.pendingMemberCount} | Pending Installments: ${report.pendingInstallmentCount} | Total Pending: Rs. ${report.totalPendingAmount}`;
  return exportInstallmentListPdf(gym, 'Pending Payments Report', report.unpaidInstallments || [], summary);
}
