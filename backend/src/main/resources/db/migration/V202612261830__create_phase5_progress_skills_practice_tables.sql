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
