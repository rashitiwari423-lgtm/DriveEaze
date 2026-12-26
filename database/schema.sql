-- DriveEaze MySQL Schema
-- Phase 1: Authentication & Role Management
-- Phase 2: Enquiries, Learners, Courses, Enrollments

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
