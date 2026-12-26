CREATE TABLE IF NOT EXISTS instructors (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NULL,
    employee_code VARCHAR(40) NOT NULL,
    full_name VARCHAR(120) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    experience_years INT NOT NULL DEFAULT 0,
    status VARCHAR(20) NOT NULL,
    active BIT(1) NOT NULL DEFAULT b'1',
    preferred_shift VARCHAR(60) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT uk_instructors_employee_code UNIQUE (employee_code),
    CONSTRAINT uk_instructors_user_id UNIQUE (user_id),
    CONSTRAINT fk_instructors_user FOREIGN KEY (user_id) REFERENCES users (id),
    CONSTRAINT chk_instructors_status CHECK (status IN ('ACTIVE', 'INACTIVE'))
);

CREATE TABLE IF NOT EXISTS instructor_skills (
    instructor_id BIGINT NOT NULL,
    skill VARCHAR(30) NOT NULL,
    PRIMARY KEY (instructor_id, skill),
    CONSTRAINT fk_instructor_skills_instructor FOREIGN KEY (instructor_id) REFERENCES instructors (id) ON DELETE CASCADE,
    CONSTRAINT chk_instructor_skills_value CHECK (skill IN ('TWO_WHEELER', 'CAR'))
);

CREATE TABLE IF NOT EXISTS instructor_availabilities (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    instructor_id BIGINT NOT NULL,
    day_of_week VARCHAR(20) NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    active BIT(1) NOT NULL DEFAULT b'1',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_instructor_availabilities_instructor FOREIGN KEY (instructor_id) REFERENCES instructors (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS instructor_leaves (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    instructor_id BIGINT NOT NULL,
    leave_date DATE NOT NULL,
    reason VARCHAR(255) NULL,
    active BIT(1) NOT NULL DEFAULT b'1',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_instructor_leaves_instructor FOREIGN KEY (instructor_id) REFERENCES instructors (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS vehicles (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    vehicle_number VARCHAR(30) NOT NULL,
    model VARCHAR(120) NOT NULL,
    vehicle_type VARCHAR(20) NOT NULL,
    fuel_type VARCHAR(30) NOT NULL,
    status VARCHAR(20) NOT NULL,
    active BIT(1) NOT NULL DEFAULT b'1',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT uk_vehicles_number UNIQUE (vehicle_number),
    CONSTRAINT chk_vehicles_type CHECK (vehicle_type IN ('CAR', 'SCOOTER')),
    CONSTRAINT chk_vehicles_status CHECK (status IN ('AVAILABLE', 'BOOKED', 'MAINTENANCE', 'BREAKDOWN', 'INACTIVE'))
);

CREATE TABLE IF NOT EXISTS vehicle_maintenances (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    vehicle_id BIGINT NOT NULL,
    start_date_time DATETIME NOT NULL,
    end_date_time DATETIME NOT NULL,
    reason VARCHAR(255) NULL,
    status VARCHAR(20) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_vehicle_maintenances_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles (id) ON DELETE CASCADE,
    CONSTRAINT chk_vehicle_maintenances_status CHECK (status IN ('SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'))
);

CREATE TABLE IF NOT EXISTS lessons (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    learner_id BIGINT NOT NULL,
    enrollment_id BIGINT NOT NULL,
    instructor_id BIGINT NOT NULL,
    vehicle_id BIGINT NOT NULL,
    lesson_date DATE NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    duration_minutes INT NOT NULL,
    status VARCHAR(20) NOT NULL,
    pickup_required BIT(1) NOT NULL DEFAULT b'0',
    pickup_location VARCHAR(255) NULL,
    notes VARCHAR(500) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_lessons_learner FOREIGN KEY (learner_id) REFERENCES learners (id),
    CONSTRAINT fk_lessons_enrollment FOREIGN KEY (enrollment_id) REFERENCES enrollments (id),
    CONSTRAINT fk_lessons_instructor FOREIGN KEY (instructor_id) REFERENCES instructors (id),
    CONSTRAINT fk_lessons_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles (id),
    CONSTRAINT chk_lessons_status CHECK (status IN ('SCHEDULED', 'COMPLETED', 'CANCELLED', 'RESCHEDULED')),
    INDEX idx_lessons_instructor_date (instructor_id, lesson_date, status),
    INDEX idx_lessons_vehicle_date (vehicle_id, lesson_date, status),
    INDEX idx_lessons_learner_date (learner_id, lesson_date, status)
);
