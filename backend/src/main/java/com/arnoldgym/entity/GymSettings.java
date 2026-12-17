package com.arnoldgym.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "gym_settings")
public class GymSettings {

    @Id
    private Long id = 1L;

    @Column(name = "gym_name", nullable = false, length = 150)
    private String gymName = "Arnold Strong Gym";

    @Column(name = "address", columnDefinition = "TEXT")
    private String address;

    @Column(name = "contact_number", length = 50)
    private String contactNumber;

    @Column(name = "default_monthly_fee", nullable = false, precision = 10, scale = 2)
    private BigDecimal defaultMonthlyFee = new BigDecimal("1000.00");

    @Column(name = "default_theme", length = 30)
    private String defaultTheme = "DARK";

    @Column(name = "default_dashboard_filter", length = 50)
    private String defaultDashboardFilter = "CURRENT_MONTH";

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getGymName() { return gymName; }
    public void setGymName(String gymName) { this.gymName = gymName; }

    public String getAddress() { return address; }
    public void setAddress(String address) { this.address = address; }

    public String getContactNumber() { return contactNumber; }
    public void setContactNumber(String contactNumber) { this.contactNumber = contactNumber; }

    public BigDecimal getDefaultMonthlyFee() { return defaultMonthlyFee; }
    public void setDefaultMonthlyFee(BigDecimal defaultMonthlyFee) { this.defaultMonthlyFee = defaultMonthlyFee; }

    public String getDefaultTheme() { return defaultTheme; }
    public void setDefaultTheme(String defaultTheme) { this.defaultTheme = defaultTheme; }

    public String getDefaultDashboardFilter() { return defaultDashboardFilter; }
    public void setDefaultDashboardFilter(String defaultDashboardFilter) { this.defaultDashboardFilter = defaultDashboardFilter; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}

