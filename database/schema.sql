-- DriveEaze MySQL Schema
-- Phase 1: Authentication & Role Management
-- Phase 2: Enquiries, Learners, Courses, Enrollments
-- Phase 3: Instructors, Skills, Availability, Leaves, Vehicles, Maintenance, Lessons
-- Phase 4: Vehicle Breakdowns, Replacement History, Notifications, Audit Logs

CREATE TABLE IF NOT EXISTS users (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(150) NOT NULL,
    phone VARCHAR(20) NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL,
    active BIT(1) NOT NULL DEFAULT b'1',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT uk_users_email UNIQUE (email),
    CONSTRAINT chk_users_role CHECK (role IN ('OWNER', 'STAFF', 'INSTRUCTOR', 'LEARNER'))
);

CREATE TABLE IF NOT EXISTS learners (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NULL,
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(150) NULL,
    phone VARCHAR(20) NOT NULL,
    date_of_birth DATE NULL,
    address VARCHAR(255) NULL,
    emergency_contact VARCHAR(120) NULL,
    vehicle_preference VARCHAR(40) NULL,
    pickup_location VARCHAR(255) NULL,
    existing_licence VARCHAR(80) NULL,
    active BIT(1) NOT NULL DEFAULT b'1',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT uk_learners_email UNIQUE (email),
    CONSTRAINT uk_learners_user_id UNIQUE (user_id),
    CONSTRAINT fk_learners_user FOREIGN KEY (user_id) REFERENCES users (id)
);

CREATE TABLE IF NOT EXISTS enquiries (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    email VARCHAR(150) NULL,
    phone VARCHAR(20) NOT NULL,
    course_interested VARCHAR(120) NOT NULL,
    vehicle_type VARCHAR(40) NULL,
    preferred_time VARCHAR(80) NULL,
    pickup_required BIT(1) NOT NULL DEFAULT b'0',
    source VARCHAR(30) NOT NULL,
    status VARCHAR(30) NOT NULL,
    notes TEXT NULL,
    follow_up_date DATE NULL,
    converted_learner_id BIGINT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_enquiries_converted_learner FOREIGN KEY (converted_learner_id) REFERENCES learners (id),
    CONSTRAINT chk_enquiries_source CHECK (source IN ('CALL', 'WALK_IN', 'WHATSAPP', 'WEBSITE', 'REFERRAL', 'OTHER')),
    CONSTRAINT chk_enquiries_status CHECK (status IN ('NEW', 'CONTACTED', 'TRIAL_SCHEDULED', 'TRIAL_COMPLETED', 'ENROLLED', 'LOST'))
);

CREATE TABLE IF NOT EXISTS courses (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    description VARCHAR(500) NULL,
    vehicle_type VARCHAR(40) NOT NULL,
    price DECIMAL(10, 2) NOT NULL,
    total_lessons INT NOT NULL,
    lesson_duration_minutes INT NOT NULL,
    theory_classes INT NOT NULL DEFAULT 0,
    simulator_sessions INT NOT NULL DEFAULT 0,
    licence_service_included BIT(1) NOT NULL DEFAULT b'0',
    active BIT(1) NOT NULL DEFAULT b'1',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT uk_courses_name UNIQUE (name)
);

CREATE TABLE IF NOT EXISTS enrollments (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    learner_id BIGINT NOT NULL,
    course_id BIGINT NOT NULL,
    source_enquiry_id BIGINT NULL,
    enrollment_date DATE NOT NULL,
    start_date DATE NULL,
    expected_end_date DATE NULL,
    status VARCHAR(20) NOT NULL,
    total_lessons INT NOT NULL,
    completed_lessons INT NOT NULL DEFAULT 0,
    remaining_lessons INT NOT NULL,
    agreed_fee DECIMAL(10, 2) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_enrollments_learner FOREIGN KEY (learner_id) REFERENCES learners (id),
    CONSTRAINT fk_enrollments_course FOREIGN KEY (course_id) REFERENCES courses (id),
    CONSTRAINT fk_enrollments_enquiry FOREIGN KEY (source_enquiry_id) REFERENCES enquiries (id),
    CONSTRAINT chk_enrollments_status CHECK (status IN ('ACTIVE', 'COMPLETED', 'CANCELLED', 'FROZEN'))
);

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

CREATE TABLE IF NOT EXISTS vehicle_breakdowns (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    vehicle_id BIGINT NOT NULL,
    reported_by_user_id BIGINT NOT NULL,
    reported_at DATETIME(6) NOT NULL,
    reason VARCHAR(255) NOT NULL,
    severity VARCHAR(20) NOT NULL,
    status VARCHAR(20) NOT NULL,
    resolved_at DATETIME(6) NULL,
    resolved_by_user_id BIGINT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_vehicle_breakdowns_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles (id),
    CONSTRAINT fk_vehicle_breakdowns_reported_by FOREIGN KEY (reported_by_user_id) REFERENCES users (id),
    CONSTRAINT fk_vehicle_breakdowns_resolved_by FOREIGN KEY (resolved_by_user_id) REFERENCES users (id),
    CONSTRAINT chk_vehicle_breakdowns_severity CHECK (severity IN ('LOW', 'MEDIUM', 'HIGH')),
    CONSTRAINT chk_vehicle_breakdowns_status CHECK (status IN ('OPEN', 'RESOLVED')),
    INDEX idx_vehicle_breakdowns_vehicle_status (vehicle_id, status)
);

CREATE TABLE IF NOT EXISTS lesson_vehicle_changes (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    lesson_id BIGINT NOT NULL,
    old_vehicle_id BIGINT NOT NULL,
    new_vehicle_id BIGINT NOT NULL,
    reason VARCHAR(255) NOT NULL,
    changed_by_user_id BIGINT NOT NULL,
    changed_at DATETIME(6) NOT NULL,
    CONSTRAINT fk_lvc_lesson FOREIGN KEY (lesson_id) REFERENCES lessons (id),
    CONSTRAINT fk_lvc_old_vehicle FOREIGN KEY (old_vehicle_id) REFERENCES vehicles (id),
    CONSTRAINT fk_lvc_new_vehicle FOREIGN KEY (new_vehicle_id) REFERENCES vehicles (id),
    CONSTRAINT fk_lvc_changed_by FOREIGN KEY (changed_by_user_id) REFERENCES users (id),
    INDEX idx_lvc_lesson_changed_at (lesson_id, changed_at)
);

CREATE TABLE IF NOT EXISTS notifications (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    recipient_user_id BIGINT NULL,
    lesson_id BIGINT NULL,
    notification_type VARCHAR(50) NOT NULL,
    message VARCHAR(500) NOT NULL,
    is_read BIT(1) NOT NULL DEFAULT b'0',
    created_at DATETIME(6) NOT NULL,
    CONSTRAINT fk_notifications_recipient FOREIGN KEY (recipient_user_id) REFERENCES users (id),
    CONSTRAINT fk_notifications_lesson FOREIGN KEY (lesson_id) REFERENCES lessons (id),
    INDEX idx_notifications_recipient_read (recipient_user_id, is_read, created_at),
    INDEX idx_notifications_lesson (lesson_id)
);

CREATE TABLE IF NOT EXISTS audit_logs (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    actor_user_id BIGINT NULL,
    actor_label VARCHAR(120) NOT NULL,
    action VARCHAR(60) NOT NULL,
    entity_type VARCHAR(50) NOT NULL,
    entity_id BIGINT NOT NULL,
    lesson_id BIGINT NULL,
    old_vehicle_id BIGINT NULL,
    new_vehicle_id BIGINT NULL,
    reason VARCHAR(255) NULL,
    details VARCHAR(500) NULL,
    created_at DATETIME(6) NOT NULL,
    CONSTRAINT fk_audit_logs_actor FOREIGN KEY (actor_user_id) REFERENCES users (id),
    CONSTRAINT fk_audit_logs_lesson FOREIGN KEY (lesson_id) REFERENCES lessons (id),
    CONSTRAINT fk_audit_logs_old_vehicle FOREIGN KEY (old_vehicle_id) REFERENCES vehicles (id),
    CONSTRAINT fk_audit_logs_new_vehicle FOREIGN KEY (new_vehicle_id) REFERENCES vehicles (id),
    INDEX idx_audit_logs_entity (entity_type, entity_id),
    INDEX idx_audit_logs_lesson (lesson_id),
    INDEX idx_audit_logs_created_at (created_at)
);

CREATE TABLE IF NOT EXISTS lesson_progress (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    lesson_id BIGINT NOT NULL,
    learner_id BIGINT NOT NULL,
    instructor_id BIGINT NOT NULL,
    performance_rating INT NOT NULL,
    attendance_status VARCHAR(20) NOT NULL,
    instructor_comment VARCHAR(1000) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT uk_lesson_progress_lesson UNIQUE (lesson_id),
    CONSTRAINT fk_lp_lesson FOREIGN KEY (lesson_id) REFERENCES lessons (id),
    CONSTRAINT fk_lp_learner FOREIGN KEY (learner_id) REFERENCES learners (id),
    CONSTRAINT fk_lp_instructor FOREIGN KEY (instructor_id) REFERENCES instructors (id),
    CONSTRAINT chk_lp_rating CHECK (performance_rating BETWEEN 1 AND 5),
    CONSTRAINT chk_lp_attendance CHECK (attendance_status IN ('PRESENT', 'ABSENT', 'LATE')),
    INDEX idx_lp_learner_created (learner_id, created_at)
);

CREATE TABLE IF NOT EXISTS lesson_progress_topics (
    lesson_progress_id BIGINT NOT NULL,
    topic VARCHAR(120) NOT NULL,
    CONSTRAINT fk_lpt_progress FOREIGN KEY (lesson_progress_id) REFERENCES lesson_progress (id) ON DELETE CASCADE,
    INDEX idx_lpt_progress (lesson_progress_id)
);

CREATE TABLE IF NOT EXISTS lesson_progress_improvements (
    lesson_progress_id BIGINT NOT NULL,
    area VARCHAR(120) NOT NULL,
    CONSTRAINT fk_lpi_progress FOREIGN KEY (lesson_progress_id) REFERENCES lesson_progress (id) ON DELETE CASCADE,
    INDEX idx_lpi_progress (lesson_progress_id)
);

CREATE TABLE IF NOT EXISTS skills (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    vehicle_type VARCHAR(30) NOT NULL,
    description VARCHAR(255) NULL,
    active BIT(1) NOT NULL DEFAULT b'1',
    CONSTRAINT uk_skills_name_vehicle UNIQUE (name, vehicle_type),
    CONSTRAINT chk_skills_vehicle_type CHECK (vehicle_type IN ('CAR', 'TWO_WHEELER'))
);

CREATE TABLE IF NOT EXISTS learner_skill_progress (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    learner_id BIGINT NOT NULL,
    skill_id BIGINT NOT NULL,
    status VARCHAR(20) NOT NULL,
    score INT NOT NULL,
    instructor_comment VARCHAR(500) NULL,
    last_updated_at DATETIME(6) NOT NULL,
    CONSTRAINT uk_learner_skill UNIQUE (learner_id, skill_id),
    CONSTRAINT fk_lsp_learner FOREIGN KEY (learner_id) REFERENCES learners (id),
    CONSTRAINT fk_lsp_skill FOREIGN KEY (skill_id) REFERENCES skills (id),
    CONSTRAINT chk_lsp_status CHECK (status IN ('NOT_STARTED', 'LEARNING', 'IMPROVING', 'CONFIDENT')),
    CONSTRAINT chk_lsp_score CHECK (score BETWEEN 0 AND 100),
    INDEX idx_lsp_learner (learner_id)
);

CREATE TABLE IF NOT EXISTS practice_tests (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    learner_id BIGINT NOT NULL,
    test_type VARCHAR(30) NOT NULL,
    total_questions INT NOT NULL,
    correct_answers INT NOT NULL,
    score DECIMAL(5, 2) NOT NULL,
    passed BIT(1) NOT NULL,
    attempted_at DATETIME(6) NOT NULL,
    CONSTRAINT fk_pt_learner FOREIGN KEY (learner_id) REFERENCES learners (id),
    CONSTRAINT chk_pt_type CHECK (test_type IN ('ROAD_SIGNS', 'TRAFFIC_RULES', 'GENERAL_THEORY')),
    INDEX idx_pt_learner_attempted (learner_id, attempted_at)
);

CREATE TABLE IF NOT EXISTS learner_licences (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    learner_id BIGINT NOT NULL,
    licence_number VARCHAR(60) NOT NULL,
    issue_date DATE NOT NULL,
    expiry_date DATE NOT NULL,
    eligibility_date DATE NOT NULL,
    licence_type VARCHAR(30) NOT NULL,
    status VARCHAR(20) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT uk_learner_licences_number UNIQUE (licence_number),
    CONSTRAINT fk_ll_learner FOREIGN KEY (learner_id) REFERENCES learners (id),
    CONSTRAINT chk_ll_type CHECK (licence_type IN ('LEARNER_CAR', 'LEARNER_TWO_WHEELER', 'BOTH')),
    CONSTRAINT chk_ll_status CHECK (status IN ('ACTIVE', 'EXPIRING', 'EXPIRED', 'CANCELLED')),
    INDEX idx_ll_learner (learner_id),
    INDEX idx_ll_expiry (expiry_date),
    INDEX idx_ll_status (status)
);

CREATE TABLE IF NOT EXISTS rto_tests (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    learner_id BIGINT NOT NULL,
    licence_id BIGINT NOT NULL,
    test_date DATE NOT NULL,
    test_time TIME NULL,
    test_type VARCHAR(30) NOT NULL,
    test_center VARCHAR(150) NOT NULL,
    booking_reference VARCHAR(80) NULL,
    status VARCHAR(20) NOT NULL,
    result VARCHAR(20) NOT NULL,
    attempt_number INT NOT NULL,
    recommended_additional_lessons INT NULL,
    notes VARCHAR(500) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_rto_learner FOREIGN KEY (learner_id) REFERENCES learners (id),
    CONSTRAINT fk_rto_licence FOREIGN KEY (licence_id) REFERENCES learner_licences (id),
    CONSTRAINT chk_rto_type CHECK (test_type IN ('CAR_DRIVING_TEST', 'TWO_WHEELER_TEST', 'COMBINED')),
    CONSTRAINT chk_rto_status CHECK (status IN ('PLANNED', 'BOOKED', 'COMPLETED', 'CANCELLED')),
    CONSTRAINT chk_rto_result CHECK (result IN ('PENDING', 'PASSED', 'FAILED')),
    INDEX idx_rto_learner_attempt (learner_id, attempt_number),
    INDEX idx_rto_test_date (test_date),
    INDEX idx_rto_status (status)
);

CREATE TABLE IF NOT EXISTS payments (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    learner_id BIGINT NOT NULL,
    enrollment_id BIGINT NOT NULL,
    amount DECIMAL(10, 2) NOT NULL,
    payment_method VARCHAR(20) NOT NULL,
    payment_type VARCHAR(30) NOT NULL,
    transaction_reference VARCHAR(120) NULL,
    payment_date DATE NOT NULL,
    notes VARCHAR(500) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_payments_tx_ref UNIQUE (transaction_reference),
    CONSTRAINT fk_payments_learner FOREIGN KEY (learner_id) REFERENCES learners (id),
    CONSTRAINT fk_payments_enrollment FOREIGN KEY (enrollment_id) REFERENCES enrollments (id),
    CONSTRAINT chk_payments_amount CHECK (amount > 0),
    CONSTRAINT chk_payments_method CHECK (payment_method IN ('CASH', 'CARD', 'UPI')),
    CONSTRAINT chk_payments_type CHECK (payment_type IN ('COURSE_FEE', 'EXTRA_LESSON', 'LICENCE_SERVICE', 'REFRESHER', 'OTHER')),
    INDEX idx_payments_learner (learner_id),
    INDEX idx_payments_enrollment (enrollment_id),
    INDEX idx_payments_date (payment_date)
);

CREATE TABLE IF NOT EXISTS course_freezes (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    enrollment_id BIGINT NOT NULL,
    reason VARCHAR(255) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NULL,
    status VARCHAR(20) NOT NULL,
    requested_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    approved_at TIMESTAMP NULL,
    resumed_at TIMESTAMP NULL,
    CONSTRAINT fk_cf_enrollment FOREIGN KEY (enrollment_id) REFERENCES enrollments (id),
    CONSTRAINT chk_cf_status CHECK (status IN ('REQUESTED', 'APPROVED', 'REJECTED', 'COMPLETED')),
    INDEX idx_cf_enrollment_status (enrollment_id, status)
);

CREATE TABLE IF NOT EXISTS progress_share_links (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    learner_id BIGINT NOT NULL,
    token VARCHAR(120) NOT NULL,
    active BIT(1) NOT NULL DEFAULT b'1',
    expires_at TIMESTAMP NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    revoked_at TIMESTAMP NULL,
    view_count INT NOT NULL DEFAULT 0,
    CONSTRAINT uk_psl_token UNIQUE (token),
    CONSTRAINT fk_psl_learner FOREIGN KEY (learner_id) REFERENCES learners (id),
    INDEX idx_psl_learner_active (learner_id, active)
);

CREATE TABLE IF NOT EXISTS fraud_alerts (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    learner_id BIGINT NULL,
    lesson_id BIGINT NULL,
    alert_date DATE NULL,
    type VARCHAR(40) NOT NULL,
    message VARCHAR(500) NOT NULL,
    severity VARCHAR(20) NOT NULL,
    status VARCHAR(20) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    resolved_at TIMESTAMP NULL,
    resolved_by_user_id BIGINT NULL,
    CONSTRAINT fk_fa_learner FOREIGN KEY (learner_id) REFERENCES learners (id),
    CONSTRAINT fk_fa_lesson FOREIGN KEY (lesson_id) REFERENCES lessons (id),
    CONSTRAINT fk_fa_resolved_by FOREIGN KEY (resolved_by_user_id) REFERENCES users (id),
    CONSTRAINT chk_fa_type CHECK (type IN ('TOO_MANY_LESSONS', 'OVERLAPPING_LESSONS', 'MISSING_PROGRESS', 'SUSPICIOUS_MODIFICATION')),
    CONSTRAINT chk_fa_severity CHECK (severity IN ('LOW', 'MEDIUM', 'HIGH')),
    CONSTRAINT chk_fa_status CHECK (status IN ('OPEN', 'REVIEWED', 'RESOLVED', 'DISMISSED')),
    INDEX idx_fa_status (status),
    INDEX idx_fa_learner_type_date (learner_id, type, alert_date, status),
    INDEX idx_fa_lesson_type (lesson_id, type, status)
);

CREATE TABLE IF NOT EXISTS expenses (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    category VARCHAR(20) NOT NULL,
    amount DECIMAL(10, 2) NOT NULL,
    description VARCHAR(255) NOT NULL,
    expense_date DATE NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_expenses_category CHECK (category IN ('FUEL', 'MAINTENANCE', 'INSTRUCTOR', 'OTHER')),
    CONSTRAINT chk_expenses_amount CHECK (amount > 0),
    INDEX idx_expenses_date (expense_date),
    INDEX idx_expenses_category (category)
);

