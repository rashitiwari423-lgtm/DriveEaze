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
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;

/**
 * Minimal append-only history row tracking lesson scheduling, reschedules, and cancellations.
 */
@Entity
@Table(name = "lesson_status_history")
public class LessonStatusHistory {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "lesson_id", nullable = false)
    private Lesson lesson;

    @Enumerated(EnumType.STRING)
    @Column(name = "event_type", nullable = false, length = 30)
    private LessonHistoryEventType eventType;

    @Column(name = "old_lesson_date")
    private LocalDate oldLessonDate;

    @Column(name = "old_start_time")
    private LocalTime oldStartTime;

    @Column(name = "old_end_time")
    private LocalTime oldEndTime;

    @Column(name = "old_instructor_id")
    private Long oldInstructorId;

    @Column(name = "old_vehicle_id")
    private Long oldVehicleId;

    @Column(name = "new_lesson_date")
    private LocalDate newLessonDate;

    @Column(name = "new_start_time")
    private LocalTime newStartTime;

    @Column(name = "new_end_time")
    private LocalTime newEndTime;

    @Column(name = "new_instructor_id")
    private Long newInstructorId;

    @Column(name = "new_vehicle_id")
    private Long newVehicleId;

    @Column(name = "reason", length = 500)
    private String reason;

    @Column(name = "changed_by_user_id")
    private Long changedByUserId;

    @Column(name = "changed_at", nullable = false, updatable = false)
    private Instant changedAt;

    @PrePersist
    void onCreate() {
        if (this.changedAt == null) {
            this.changedAt = Instant.now();
        }
    }

    public Long getId() {
        return id;
    }

    public Lesson getLesson() {
        return lesson;
    }

    public void setLesson(Lesson lesson) {
        this.lesson = lesson;
    }

    public LessonHistoryEventType getEventType() {
        return eventType;
    }

    public void setEventType(LessonHistoryEventType eventType) {
        this.eventType = eventType;
    }

    public LocalDate getOldLessonDate() {
        return oldLessonDate;
    }

    public void setOldLessonDate(LocalDate oldLessonDate) {
        this.oldLessonDate = oldLessonDate;
    }

    public LocalTime getOldStartTime() {
        return oldStartTime;
    }

    public void setOldStartTime(LocalTime oldStartTime) {
        this.oldStartTime = oldStartTime;
    }

    public LocalTime getOldEndTime() {
        return oldEndTime;
    }

    public void setOldEndTime(LocalTime oldEndTime) {
        this.oldEndTime = oldEndTime;
    }

    public Long getOldInstructorId() {
        return oldInstructorId;
    }

    public void setOldInstructorId(Long oldInstructorId) {
        this.oldInstructorId = oldInstructorId;
    }

    public Long getOldVehicleId() {
        return oldVehicleId;
    }

    public void setOldVehicleId(Long oldVehicleId) {
        this.oldVehicleId = oldVehicleId;
    }

    public LocalDate getNewLessonDate() {
        return newLessonDate;
    }

    public void setNewLessonDate(LocalDate newLessonDate) {
        this.newLessonDate = newLessonDate;
    }

    public LocalTime getNewStartTime() {
        return newStartTime;
    }

    public void setNewStartTime(LocalTime newStartTime) {
        this.newStartTime = newStartTime;
    }

    public LocalTime getNewEndTime() {
        return newEndTime;
    }

    public void setNewEndTime(LocalTime newEndTime) {
        this.newEndTime = newEndTime;
    }

    public Long getNewInstructorId() {
        return newInstructorId;
    }

    public void setNewInstructorId(Long newInstructorId) {
        this.newInstructorId = newInstructorId;
    }

    public Long getNewVehicleId() {
        return newVehicleId;
    }

    public void setNewVehicleId(Long newVehicleId) {
        this.newVehicleId = newVehicleId;
    }

    public String getReason() {
        return reason;
    }

    public void setReason(String reason) {
        this.reason = reason;
    }

    public Long getChangedByUserId() {
        return changedByUserId;
    }

    public void setChangedByUserId(Long changedByUserId) {
        this.changedByUserId = changedByUserId;
    }

    public Instant getChangedAt() {
        return changedAt;
    }
}
