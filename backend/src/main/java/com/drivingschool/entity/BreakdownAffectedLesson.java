package com.drivingschool.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.time.Instant;

/**
 * Tracks each lesson affected by a vehicle breakdown and its recovery resolution status.
 */
@Entity
@Table(
        name = "breakdown_affected_lessons",
        uniqueConstraints = @UniqueConstraint(
                name = "uk_bal_breakdown_lesson",
                columnNames = {"breakdown_id", "lesson_id"}
        )
)
public class BreakdownAffectedLesson {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "breakdown_id", nullable = false)
    private VehicleBreakdown breakdown;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "lesson_id", nullable = false)
    private Lesson lesson;

    @Enumerated(EnumType.STRING)
    @Column(name = "recovery_status", nullable = false, length = 20)
    private BreakdownRecoveryStatus recoveryStatus = BreakdownRecoveryStatus.PENDING;

    @Column(name = "interrupted_by_clock", nullable = false)
    private boolean interruptedByClock = false;

    @Column(name = "learner_informed", nullable = false)
    private boolean learnerInformed = false;

    @Column(name = "informed_at")
    private Instant informedAt;

    @Column(name = "informed_by_user_id")
    private Long informedByUserId;

    @Column(name = "resolved_by_user_id")
    private Long resolvedByUserId;

    @Column(name = "resolved_at")
    private Instant resolvedAt;

    @Column(name = "notes", length = 500)
    private String notes;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    void onCreate() {
        Instant now = Instant.now();
        this.createdAt = now;
        this.updatedAt = now;
    }

    @PreUpdate
    void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public Long getId() {
        return id;
    }

    public VehicleBreakdown getBreakdown() {
        return breakdown;
    }

    public void setBreakdown(VehicleBreakdown breakdown) {
        this.breakdown = breakdown;
    }

    public Lesson getLesson() {
        return lesson;
    }

    public void setLesson(Lesson lesson) {
        this.lesson = lesson;
    }

    public BreakdownRecoveryStatus getRecoveryStatus() {
        return recoveryStatus;
    }

    public void setRecoveryStatus(BreakdownRecoveryStatus recoveryStatus) {
        this.recoveryStatus = recoveryStatus;
    }

    public boolean isInterruptedByClock() {
        return interruptedByClock;
    }

    public void setInterruptedByClock(boolean interruptedByClock) {
        this.interruptedByClock = interruptedByClock;
    }

    public boolean isLearnerInformed() {
        return learnerInformed;
    }

    public void setLearnerInformed(boolean learnerInformed) {
        this.learnerInformed = learnerInformed;
    }

    public Instant getInformedAt() {
        return informedAt;
    }

    public void setInformedAt(Instant informedAt) {
        this.informedAt = informedAt;
    }

    public Long getInformedByUserId() {
        return informedByUserId;
    }

    public void setInformedByUserId(Long informedByUserId) {
        this.informedByUserId = informedByUserId;
    }

    public Long getResolvedByUserId() {
        return resolvedByUserId;
    }

    public void setResolvedByUserId(Long resolvedByUserId) {
        this.resolvedByUserId = resolvedByUserId;
    }

    public Instant getResolvedAt() {
        return resolvedAt;
    }

    public void setResolvedAt(Instant resolvedAt) {
        this.resolvedAt = resolvedAt;
    }

    public String getNotes() {
        return notes;
    }

    public void setNotes(String notes) {
        this.notes = notes;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
