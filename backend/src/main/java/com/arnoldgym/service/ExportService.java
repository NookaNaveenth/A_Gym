package com.arnoldgym.service;

import com.arnoldgym.dto.*;
import com.arnoldgym.entity.GymSettings;
import com.lowagie.text.*;
import com.lowagie.text.Font;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.stereotype.Service;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.Month;
import java.time.format.DateTimeFormatter;
import java.time.format.TextStyle;
import java.util.List;
import java.util.Locale;

@Service
public class ExportService {

    private static final DateTimeFormatter DATE_FMT = DateTimeFormatter.ofPattern("dd MMM yyyy");
    private final SettingsService settingsService;

    public ExportService(SettingsService settingsService) {
        this.settingsService = settingsService;
    }

    public byte[] exportPaymentHistoryExcel(List<PaymentResponse> payments) {
        GymSettings gym = settingsService.getOrCreateSettingsEntity();
        try (Workbook wb = new XSSFWorkbook(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Sheet sheet = wb.createSheet("Payment History");
            CellStyle headerStyle = createHeaderStyle(wb);
            CellStyle titleStyle = createTitleStyle(wb);

            int rowIdx = writeExcelGymHeader(sheet, titleStyle, gym, "Payment History Report");
            String[] cols = {"Customer ID", "Member Name", "Billing Period", "Amount (INR)", "Payment Date", "Method", "UPI Reference", "Status", "Reversal Reason"};
            Row headerRow = sheet.createRow(rowIdx++);
            for (int i = 0; i < cols.length; i++) {
                Cell cell = headerRow.createCell(i);
                cell.setCellValue(cols[i]);
                cell.setCellStyle(headerStyle);
            }

            for (PaymentResponse p : payments) {
                Row r = sheet.createRow(rowIdx++);
                r.createCell(0).setCellValue(safe(p.memberCode()));
                r.createCell(1).setCellValue(safe(p.memberName()));
                r.createCell(2).setCellValue(p.periodStart().format(DATE_FMT) + " - " + p.periodEnd().format(DATE_FMT));
                r.createCell(3).setCellValue(p.amount().doubleValue());
                r.createCell(4).setCellValue(p.paymentDate().format(DATE_FMT));
                r.createCell(5).setCellValue(p.paymentMethod().name());
                r.createCell(6).setCellValue(safe(p.upiReference()));
                r.createCell(7).setCellValue(p.status().name());
                r.createCell(8).setCellValue(safe(p.reversalReason()));
            }

            autoSize(sheet, cols.length);
            wb.write(out);
            return out.toByteArray();
        } catch (IOException e) {
            throw new IllegalStateException("Failed to generate Excel export", e);
        }
    }

    public byte[] exportPaymentHistoryPdf(List<PaymentResponse> payments) {
        GymSettings gym = settingsService.getOrCreateSettingsEntity();
        try (ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Document doc = new Document(PageSize.A4.rotate(), 24, 24, 24, 24);
            PdfWriter.getInstance(doc, out);
            doc.open();

            addPdfGymHeader(doc, gym, "Payment History Report");

            PdfPTable table = new PdfPTable(new float[]{1.3f, 2f, 2.5f, 1.3f, 1.5f, 1f, 1.8f, 1.2f});
            table.setWidthPercentage(100);
            addPdfHeaders(table, List.of("Customer ID", "Member", "Period", "Amount", "Pay Date", "Method", "UPI Ref", "Status"));

            for (PaymentResponse p : payments) {
                addPdfCell(table, safe(p.memberCode()));
                addPdfCell(table, safe(p.memberName()));
                addPdfCell(table, p.periodStart().format(DATE_FMT) + " - " + p.periodEnd().format(DATE_FMT));
                addPdfCell(table, "Rs. " + p.amount().toPlainString());
                addPdfCell(table, p.paymentDate().format(DATE_FMT));
                addPdfCell(table, p.paymentMethod().name());
                addPdfCell(table, safe(p.upiReference()));
                addPdfCell(table, p.status().name());
            }

            doc.add(table);
            doc.close();
            return out.toByteArray();
        } catch (Exception e) {
            throw new IllegalStateException("Failed to generate PDF export", e);
        }
    }

    public byte[] exportCollectionExcel(ReportCollectionResponse report) {
        GymSettings gym = settingsService.getOrCreateSettingsEntity();
        String periodTitle = "Monthly Collection Report - " + monthName(report.month()) + " " + report.year();
        try (Workbook wb = new XSSFWorkbook(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Sheet sheet = wb.createSheet("Monthly Collection");
            CellStyle headerStyle = createHeaderStyle(wb);
            CellStyle titleStyle = createTitleStyle(wb);

            int rowIdx = writeExcelGymHeader(sheet, titleStyle, gym, periodTitle);

            Row summary = sheet.createRow(rowIdx++);
            summary.createCell(0).setCellValue("Total Collection: Rs. " + report.totalAmount());
            summary.createCell(2).setCellValue("Cash (" + report.cashCount() + "): Rs. " + report.cashAmount());
            summary.createCell(4).setCellValue("UPI (" + report.upiCount() + "): Rs. " + report.upiAmount());
            rowIdx++;

            String[] cols = {"Customer ID", "Member Name", "Billing Period", "Amount (INR)", "Payment Date", "Method", "UPI Reference"};
            Row headerRow = sheet.createRow(rowIdx++);
            for (int i = 0; i < cols.length; i++) {
                Cell cell = headerRow.createCell(i);
                cell.setCellValue(cols[i]);
                cell.setCellStyle(headerStyle);
            }

            for (PaymentResponse p : report.transactions()) {
                Row r = sheet.createRow(rowIdx++);
                r.createCell(0).setCellValue(safe(p.memberCode()));
                r.createCell(1).setCellValue(safe(p.memberName()));
                r.createCell(2).setCellValue(p.periodStart().format(DATE_FMT) + " - " + p.periodEnd().format(DATE_FMT));
                r.createCell(3).setCellValue(p.amount().doubleValue());
                r.createCell(4).setCellValue(p.paymentDate().format(DATE_FMT));
                r.createCell(5).setCellValue(p.paymentMethod().name());
                r.createCell(6).setCellValue(safe(p.upiReference()));
            }

            autoSize(sheet, cols.length);
            wb.write(out);
            return out.toByteArray();
        } catch (IOException e) {
            throw new IllegalStateException("Failed to generate Collection Excel", e);
        }
    }

    public byte[] exportCollectionPdf(ReportCollectionResponse report) {
        GymSettings gym = settingsService.getOrCreateSettingsEntity();
        String periodTitle = "Monthly Collection Report - " + monthName(report.month()) + " " + report.year();
        try (ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Document doc = new Document(PageSize.A4, 24, 24, 24, 24);
            PdfWriter.getInstance(doc, out);
            doc.open();

            addPdfGymHeader(doc, gym, periodTitle);
            doc.add(new Paragraph(String.format(
                    "Total Collection: Rs. %s (%d txns)   |   Cash: Rs. %s (%d)   |   UPI: Rs. %s (%d)",
                    report.totalAmount(), report.transactionCount(),
                    report.cashAmount(), report.cashCount(),
                    report.upiAmount(), report.upiCount()),
                    FontFactory.getFont(FontFactory.HELVETICA_BOLD, 10)));
            doc.add(new Paragraph(" "));

            PdfPTable table = new PdfPTable(new float[]{1.3f, 2f, 2.5f, 1.3f, 1.5f, 1f});
            table.setWidthPercentage(100);
            addPdfHeaders(table, List.of("Customer ID", "Member", "Period", "Amount", "Pay Date", "Method"));

            for (PaymentResponse p : report.transactions()) {
                addPdfCell(table, safe(p.memberCode()));
                addPdfCell(table, safe(p.memberName()));
                addPdfCell(table, p.periodStart().format(DATE_FMT) + " - " + p.periodEnd().format(DATE_FMT));
                addPdfCell(table, "Rs. " + p.amount().toPlainString());
                addPdfCell(table, p.paymentDate().format(DATE_FMT));
                addPdfCell(table, p.paymentMethod().name());
            }

            doc.add(table);
            doc.close();
            return out.toByteArray();
        } catch (Exception e) {
            throw new IllegalStateException("Failed to generate Collection PDF", e);
        }
    }

    public byte[] exportPaidUnpaidExcel(ReportPaidUnpaidResponse report) {
        GymSettings gym = settingsService.getOrCreateSettingsEntity();
        String title = "Paid & Unpaid Report - " + monthName(report.month()) + " " + report.year();
        return exportInstallmentListExcel(gym, title, report.installments(),
                "Paid: " + report.paidCount() + " (Rs. " + report.paidAmount() + ") | Unpaid: " + report.unpaidCount() + " (Rs. " + report.unpaidAmount() + ")");
    }

    public byte[] exportPaidUnpaidPdf(ReportPaidUnpaidResponse report) {
        GymSettings gym = settingsService.getOrCreateSettingsEntity();
        String title = "Paid & Unpaid Report - " + monthName(report.month()) + " " + report.year();
        return exportInstallmentListPdf(gym, title, report.installments(),
                "Paid: " + report.paidCount() + " (Rs. " + report.paidAmount() + ")   |   Unpaid: " + report.unpaidCount() + " (Rs. " + report.unpaidAmount() + ")");
    }

    public byte[] exportPendingExcel(ReportPendingResponse report) {
        GymSettings gym = settingsService.getOrCreateSettingsEntity();
        return exportInstallmentListExcel(gym, "Pending Payments Report", report.unpaidInstallments(),
                "Pending Members: " + report.pendingMemberCount() + " | Pending Installments: " + report.pendingInstallmentCount() + " | Total Pending: Rs. " + report.totalPendingAmount());
    }

    public byte[] exportPendingPdf(ReportPendingResponse report) {
        GymSettings gym = settingsService.getOrCreateSettingsEntity();
        return exportInstallmentListPdf(gym, "Pending Payments Report", report.unpaidInstallments(),
                "Pending Members: " + report.pendingMemberCount() + "   |   Pending Installments: " + report.pendingInstallmentCount() + "   |   Total Pending: Rs. " + report.totalPendingAmount());
    }

    private byte[] exportInstallmentListExcel(GymSettings gym, String title, List<InstallmentResponse> list, String summaryText) {
        try (Workbook wb = new XSSFWorkbook(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Sheet sheet = wb.createSheet("Report");
            CellStyle headerStyle = createHeaderStyle(wb);
            CellStyle titleStyle = createTitleStyle(wb);

            int rowIdx = writeExcelGymHeader(sheet, titleStyle, gym, title);
            Row summary = sheet.createRow(rowIdx++);
            summary.createCell(0).setCellValue(summaryText);
            rowIdx++;

            String[] cols = {"Customer ID", "Member Name", "Mobile", "Billing Period", "Due Date", "Amount (INR)", "Status"};
            Row headerRow = sheet.createRow(rowIdx++);
            for (int i = 0; i < cols.length; i++) {
                Cell cell = headerRow.createCell(i);
                cell.setCellValue(cols[i]);
                cell.setCellStyle(headerStyle);
            }

            for (InstallmentResponse inst : list) {
                Row r = sheet.createRow(rowIdx++);
                r.createCell(0).setCellValue(safe(inst.memberCode()));
                r.createCell(1).setCellValue(safe(inst.memberName()));
                r.createCell(2).setCellValue(safe(inst.mobileNumber()));
                r.createCell(3).setCellValue(inst.periodStart().format(DATE_FMT) + " - " + inst.periodEnd().format(DATE_FMT));
                r.createCell(4).setCellValue(inst.dueDate().format(DATE_FMT));
                r.createCell(5).setCellValue(inst.amount().doubleValue());
                r.createCell(6).setCellValue(inst.status().name());
            }

            autoSize(sheet, cols.length);
            wb.write(out);
            return out.toByteArray();
        } catch (IOException e) {
            throw new IllegalStateException("Failed to generate Excel export", e);
        }
    }

    private byte[] exportInstallmentListPdf(GymSettings gym, String title, List<InstallmentResponse> list, String summaryText) {
        try (ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Document doc = new Document(PageSize.A4, 24, 24, 24, 24);
            PdfWriter.getInstance(doc, out);
            doc.open();

            addPdfGymHeader(doc, gym, title);
            doc.add(new Paragraph(summaryText, FontFactory.getFont(FontFactory.HELVETICA_BOLD, 10)));
            doc.add(new Paragraph(" "));

            PdfPTable table = new PdfPTable(new float[]{1.2f, 2f, 1.5f, 2.5f, 1.4f, 1.3f, 1.1f});
            table.setWidthPercentage(100);
            addPdfHeaders(table, List.of("Customer ID", "Member", "Mobile", "Billing Period", "Due Date", "Amount", "Status"));

            for (InstallmentResponse inst : list) {
                addPdfCell(table, safe(inst.memberCode()));
                addPdfCell(table, safe(inst.memberName()));
                addPdfCell(table, safe(inst.mobileNumber()));
                addPdfCell(table, inst.periodStart().format(DATE_FMT) + " - " + inst.periodEnd().format(DATE_FMT));
                addPdfCell(table, inst.dueDate().format(DATE_FMT));
                addPdfCell(table, "Rs. " + inst.amount().toPlainString());
                addPdfCell(table, inst.status().name());
            }

            doc.add(table);
            doc.close();
            return out.toByteArray();
        } catch (Exception e) {
            throw new IllegalStateException("Failed to generate PDF export", e);
        }
    }

    private int writeExcelGymHeader(Sheet sheet, CellStyle titleStyle, GymSettings gym, String reportTitle) {
        Row r0 = sheet.createRow(0);
        Cell c0 = r0.createCell(0);
        c0.setCellValue(gym.getGymName() + " — " + reportTitle);
        c0.setCellStyle(titleStyle);

        Row r1 = sheet.createRow(1);
        r1.createCell(0).setCellValue("Address: " + safe(gym.getAddress()) + " | Contact: " + safe(gym.getContactNumber()));
        return 3;
    }

    private CellStyle createHeaderStyle(Workbook wb) {
        CellStyle style = wb.createCellStyle();
        org.apache.poi.ss.usermodel.Font font = wb.createFont();
        font.setBold(true);
        font.setColor(IndexedColors.WHITE.getIndex());
        style.setFont(font);
        style.setFillForegroundColor(IndexedColors.BLACK.getIndex());
        style.setFillPattern(FillPatternType.SOLID_FOREGROUND);
        return style;
    }

    private CellStyle createTitleStyle(Workbook wb) {
        CellStyle style = wb.createCellStyle();
        org.apache.poi.ss.usermodel.Font font = wb.createFont();
        font.setBold(true);
        font.setFontHeightInPoints((short) 13);
        style.setFont(font);
        return style;
    }

    private void autoSize(Sheet sheet, int cols) {
        for (int i = 0; i < cols; i++) {
            sheet.autoSizeColumn(i);
        }
    }

    private void addPdfGymHeader(Document doc, GymSettings gym, String reportTitle) throws DocumentException {
        Font gymFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 16, new Color(180, 140, 20));
        Font subFont = FontFactory.getFont(FontFactory.HELVETICA, 9, Color.DARK_GRAY);
        Font titleFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 12, Color.BLACK);

        doc.add(new Paragraph(gym.getGymName(), gymFont));
        doc.add(new Paragraph(safe(gym.getAddress()) + "  |  Contact: " + safe(gym.getContactNumber()), subFont));
        doc.add(new Paragraph(reportTitle, titleFont));
        doc.add(new Paragraph(" "));
    }

    private void addPdfHeaders(PdfPTable table, List<String> headers) {
        Font font = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 9, Color.WHITE);
        for (String h : headers) {
            PdfPCell cell = new PdfPCell(new Phrase(h, font));
            cell.setBackgroundColor(new Color(24, 24, 27));
            cell.setPadding(6);
            table.addCell(cell);
        }
    }

    private void addPdfCell(PdfPTable table, String text) {
        Font font = FontFactory.getFont(FontFactory.HELVETICA, 8, Color.BLACK);
        PdfPCell cell = new PdfPCell(new Phrase(text, font));
        cell.setPadding(5);
        table.addCell(cell);
    }

    private String monthName(int month) {
        return Month.of(month).getDisplayName(TextStyle.FULL, Locale.ENGLISH);
    }

    private String safe(String value) {
        return value == null ? "" : value;
    }
}

