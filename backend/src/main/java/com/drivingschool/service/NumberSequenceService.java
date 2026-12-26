package com.drivingschool.service;

import com.drivingschool.entity.NumberSequence;
import com.drivingschool.repository.NumberSequenceRepository;
import com.drivingschool.util.SchedulingRules;
import java.time.LocalDate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Generates unique, concurrency-safe business identifiers (e.g., LSN-2026-0001)
 * using a row-locked MySQL sequence table instead of count()+1.
 */
@Service
public class NumberSequenceService {

    public static final String PREFIX_ENQUIRY = "ENQ";
    public static final String PREFIX_LEARNER = "LRN";
    public static final String PREFIX_ENROLLMENT = "ENR";
    public static final String PREFIX_LESSON = "LSN";
    public static final String PREFIX_BREAKDOWN = "BRK";

    private final NumberSequenceRepository sequenceRepository;

    public NumberSequenceService(NumberSequenceRepository sequenceRepository) {
        this.sequenceRepository = sequenceRepository;
    }

    @Transactional
    public String nextNumber(String prefix) {
        String normalizedKey = prefix.trim().toUpperCase();
        int year = LocalDate.now(SchedulingRules.SCHOOL_ZONE).getYear();

        sequenceRepository.ensureSequenceExists(normalizedKey, year);
        NumberSequence sequence = sequenceRepository.findForUpdate(normalizedKey, year)
                .orElseThrow(() -> new IllegalStateException(
                        "Failed to lock sequence row for key: " + normalizedKey + ", year: " + year
                ));

        long nextValue = sequence.getCurrentValue() + 1L;
        sequence.setCurrentValue(nextValue);
        sequenceRepository.save(sequence);

        return String.format("%s-%d-%04d", normalizedKey, year, nextValue);
    }
}
