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
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;

/**
 * RTO driving test booking and attempt record linked to a learner and learner's licence.
 */
@Entity
@Table(name = "rto_tests")
public class RtoTest {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "learner_id", nullable = false)
    private Learner learner;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "licence_id", nullable = false)
    private LearnerLicence licence;

    @Column(name = "test_date", nullable = false)
    private LocalDate testDate;

    @Column(name = "test_time")
    private LocalTime testTime;

    @Enumerated(EnumType.STRING)
    @Column(name = "test_type", nullable = false, length = 30)
    private RtoTestType testType;

    @Column(name = "test_center", nullable = false, length = 150)
    private String testCenter;

    @Column(name = "booking_reference", length = 80)
    private String bookingReference;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private RtoTestStatus status;

    @Enumerated(EnumType.STRING)
    @Column(name = "result", nullable = false, length = 20)
    private RtoTestResult result;

    @Column(name = "attempt_number", nullable = false)
    private int attemptNumber;

    @Column(name = "recommended_additional_lessons")
    private Integer recommendedAdditionalLessons;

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

    public void setId(Long id) {
        this.id = id;
    }

    public Learner getLearner() {
        return learner;
    }

    public void setLearner(Learner learner) {
        this.learner = learner;
    }

    public LearnerLicence getLicence() {
        return licence;
    }

    public void setLicence(LearnerLicence licence) {
        this.licence = licence;
    }

    public LocalDate getTestDate() {
        return testDate;
    }

    public void setTestDate(LocalDate testDate) {
        this.testDate = testDate;
    }

    public LocalTime getTestTime() {
        return testTime;
    }

    public void setTestTime(LocalTime testTime) {
        this.testTime = testTime;
    }

    public RtoTestType getTestType() {
        return testType;
    }

    public void setTestType(RtoTestType testType) {
        this.testType = testType;
    }

    public String getTestCenter() {
        return testCenter;
    }

    public void setTestCenter(String testCenter) {
        this.testCenter = testCenter;
    }

    public String getBookingReference() {
        return bookingReference;
    }

    public void setBookingReference(String bookingReference) {
        this.bookingReference = bookingReference;
    }

    public RtoTestStatus getStatus() {
        return status;
    }

    public void setStatus(RtoTestStatus status) {
        this.status = status;
    }

    public RtoTestResult getResult() {
        return result;
    }

    public void setResult(RtoTestResult result) {
        this.result = result;
    }

    public int getAttemptNumber() {
        return attemptNumber;
    }

    public void setAttemptNumber(int attemptNumber) {
        this.attemptNumber = attemptNumber;
    }

    public Integer getRecommendedAdditionalLessons() {
        return recommendedAdditionalLessons;
    }

    public void setRecommendedAdditionalLessons(Integer recommendedAdditionalLessons) {
        this.recommendedAdditionalLessons = recommendedAdditionalLessons;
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
