package com.arnoldgym.controller;

import com.arnoldgym.dto.*;
import com.arnoldgym.entity.InstallmentStatus;
import com.arnoldgym.entity.PaymentMethod;
import com.arnoldgym.service.ExportService;
import com.arnoldgym.service.PaymentService;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/payments")
public class PaymentController {

    private final PaymentService paymentService;
    private final ExportService exportService;

    public PaymentController(PaymentService paymentService, ExportService exportService) {
        this.paymentService = paymentService;
        this.exportService = exportService;
    }

    @GetMapping("/installments")
    public ResponseEntity<List<InstallmentResponse>> listInstallments(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) InstallmentStatus status,
            @RequestParam(required = false) Integer month,
            @RequestParam(required = false) Integer year) {
        return ResponseEntity.ok(paymentService.listInstallments(search, status, month, year));
    }

    @PostMapping("/record")
    public ResponseEntity<PaymentResponse> recordPayment(@Valid @RequestBody PaymentRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(paymentService.recordPayment(request));
    }

    @GetMapping("/history")
    public ResponseEntity<List<PaymentResponse>> getPaymentHistory(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) PaymentMethod method,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate,
            @RequestParam(required = false) Integer billingMonth,
            @RequestParam(required = false) Integer billingYear) {
        return ResponseEntity.ok(paymentService.getPaymentHistory(search, method, fromDate, toDate, billingMonth, billingYear));
    }

    @PostMapping("/{id}/reverse")
    public ResponseEntity<PaymentResponse> reversePayment(
            @PathVariable Long id,
            @Valid @RequestBody ReversePaymentRequest request) {
        return ResponseEntity.ok(paymentService.reversePayment(id, request));
    }

    @GetMapping("/export/excel")
    public ResponseEntity<byte[]> exportHistoryExcel(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) PaymentMethod method,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate,
            @RequestParam(required = false) Integer billingMonth,
            @RequestParam(required = false) Integer billingYear) {
        List<PaymentResponse> data = paymentService.getPaymentHistory(search, method, fromDate, toDate, billingMonth, billingYear);
        byte[] bytes = exportService.exportPaymentHistoryExcel(data);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"arnold-strong-gym-payment-history.xlsx\"")
                .contentType(MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                .body(bytes);
    }

    @GetMapping("/export/pdf")
    public ResponseEntity<byte[]> exportHistoryPdf(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) PaymentMethod method,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate,
            @RequestParam(required = false) Integer billingMonth,
            @RequestParam(required = false) Integer billingYear) {
        List<PaymentResponse> data = paymentService.getPaymentHistory(search, method, fromDate, toDate, billingMonth, billingYear);
        byte[] bytes = exportService.exportPaymentHistoryPdf(data);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"arnold-strong-gym-payment-history.pdf\"")
                .contentType(MediaType.APPLICATION_PDF)
                .body(bytes);
    }
}

