package com.arnoldgym.dto;

import java.math.BigDecimal;
import java.util.List;

public record ReportPendingResponse(
        long pendingInstallmentCount,
        long pendingMemberCount,
        BigDecimal totalPendingAmount,
        List<InstallmentResponse> unpaidInstallments
) {}

