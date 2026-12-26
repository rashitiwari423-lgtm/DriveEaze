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
