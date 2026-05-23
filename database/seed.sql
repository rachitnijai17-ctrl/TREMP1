USE expense_tracker;

-- Password for the sample user is: demo123
INSERT INTO users (id, name, email, password)
VALUES
    (1, 'Demo User', 'demo@example.com', '$2b$12$Tp92HvEo/VEzeb7BVkdkJOyI2uMpp17hovrEblcUq0eBKcE3NlqQG')
ON DUPLICATE KEY UPDATE
    name = VALUES(name),
    email = VALUES(email),
    password = VALUES(password);

INSERT INTO budgets (user_id, category, monthly_limit)
VALUES
    (1, 'Food', 0.00),
    (1, 'Shopping', 0.00),
    (1, 'Entertainment', 0.00),
    (1, 'Transport', 0.00),
    (1, 'Bills', 0.00),
    (1, 'Other', 0.00)
ON DUPLICATE KEY UPDATE monthly_limit = VALUES(monthly_limit);
