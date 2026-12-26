package com.drivingschool.config;

import com.drivingschool.util.SchedulingRules;
import java.time.Clock;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Provides an injectable school-timezone Clock (Asia/Kolkata) for deterministic time checks and tests.
 */
@Configuration
public class SchoolClockConfig {

    @Bean
    public Clock schoolClock() {
        return Clock.system(SchedulingRules.SCHOOL_ZONE);
    }
}
