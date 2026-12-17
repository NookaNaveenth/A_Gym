package com.arnoldgym.controller;

import com.arnoldgym.dto.ReportCollectionResponse;
import com.arnoldgym.dto.ReportPaidUnpaidResponse;
import com.arnoldgym.dto.ReportPendingResponse;
import com.arnoldgym.exception.BusinessRuleException;
import com.arnoldgym.service.ExportService;
import com.arnoldgym.service.ReportService;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/reports")
public class ReportController {

    private final ReportService reportService;
    private final ExportService exportService;

    public ReportController(ReportService reportService, ExportService exportService) {
        this.reportService = reportService;
        this.exportService = exportService;
    }

    @GetMapping("/collection")
    public ResponseEntity<ReportCollectionResponse> getCollectionReport(
            @RequestParam(required = false) Integer month,
            @RequestParam(required = false) Integer year) {
        LocalDate now = LocalDate.now();
        int m = month != null ? month : now.getMonthValue();
        int y = year != null ? year : now.getYear();
        return ResponseEntity.ok(reportService.getMonthlyCollectionReport(m, y));
    }

    @GetMapping("/paid-unpaid")
    public ResponseEntity<ReportPaidUnpaidResponse> getPaidUnpaidReport(
            @RequestParam(required = false) Integer month,
            @RequestParam(required = false) Integer year) {
        LocalDate now = LocalDate.now();
        int m = month != null ? month : now.getMonthValue();
        int y = year != null ? year : now.getYear();
        return ResponseEntity.ok(reportService.getPaidUnpaidReport(m, y));
    }

    @GetMapping("/pending")
    public ResponseEntity<ReportPendingResponse> getPendingReport() {
        return ResponseEntity.ok(reportService.getPendingPaymentsReport());
    }

    @GetMapping("/export/excel")
    public ResponseEntity<byte[]> exportReportExcel(
            @RequestParam String type,
            @RequestParam(required = false) Integer month,
            @RequestParam(required = false) Integer year) {
        LocalDate now = LocalDate.now();
        int m = month != null ? month : now.getMonthValue();
        int y = year != null ? year : now.getYear();

        byte[] bytes;
        String filename;
        switch (type.toUpperCase()) {
            case "COLLECTION" -> {
                bytes = exportService.exportCollectionExcel(reportService.getMonthlyCollectionReport(m, y));
                filename = String.format("arnold-strong-gym-collection-%d-%02d.xlsx", y, m);
            }
            case "PAID_UNPAID" -> {
                bytes = exportService.exportPaidUnpaidExcel(reportService.getPaidUnpaidReport(m, y));
                filename = String.format("arnold-strong-gym-paid-unpaid-%d-%02d.xlsx", y, m);
            }
            case "PENDING" -> {
                bytes = exportService.exportPendingExcel(reportService.getPendingPaymentsReport());
                filename = "arnold-strong-gym-pending-payments.xlsx";
            }
            default -> throw new BusinessRuleException("Unsupported report type: " + type);
        }

        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                .contentType(MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                .body(bytes);
    }

    @GetMapping("/export/pdf")
    public ResponseEntity<byte[]> exportReportPdf(
            @RequestParam String type,
            @RequestParam(required = false) Integer month,
            @RequestParam(required = false) Integer year) {
        LocalDate now = LocalDate.now();
        int m = month != null ? month : now.getMonthValue();
        int y = year != null ? year : now.getYear();

        byte[] bytes;
        String filename;
        switch (type.toUpperCase()) {
            case "COLLECTION" -> {
                bytes = exportService.exportCollectionPdf(reportService.getMonthlyCollectionReport(m, y));
                filename = String.format("arnold-strong-gym-collection-%d-%02d.pdf", y, m);
            }
            case "PAID_UNPAID" -> {
                bytes = exportService.exportPaidUnpaidPdf(reportService.getPaidUnpaidReport(m, y));
                filename = String.format("arnold-strong-gym-paid-unpaid-%d-%02d.pdf", y, m);
            }
            case "PENDING" -> {
                bytes = exportService.exportPendingPdf(reportService.getPendingPaymentsReport());
                filename = "arnold-strong-gym-pending-payments.pdf";
            }
            default -> throw new BusinessRuleException("Unsupported report type: " + type);
        }

        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                .contentType(MediaType.APPLICATION_PDF)
                .body(bytes);
    }
}

