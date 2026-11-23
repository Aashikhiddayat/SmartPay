-- Safe demonstration configuration. This file never creates real users or passwords.
USE smartbank;

INSERT INTO reward_rules (category, points_per_hundred, is_active) VALUES
    ('FOOD', 5, TRUE),
    ('SHOPPING', 3, TRUE),
    ('TRAVEL', 4, TRUE),
    ('FUEL', 2, TRUE),
    ('ENTERTAINMENT', 5, TRUE),
    ('HEALTHCARE', 2, TRUE),
    ('OTHER', 1, TRUE)
ON DUPLICATE KEY UPDATE
    points_per_hundred = VALUES(points_per_hundred),
    is_active = VALUES(is_active);

INSERT INTO system_settings (setting_key, setting_value, description) VALUES
    ('daily_transfer_limit', '50000.00', 'Maximum total amount a customer may transfer in one day in INR.'),
    ('minimum_reward_redemption_points', '1000', 'Minimum points required for a reward redemption.'),
    ('reward_points_per_inr', '100', 'Reward-points conversion: this many points equal one INR.'),
    ('fd_premature_penalty_rate', '1.000', 'Percentage points deducted from the agreed FD annual interest rate on premature closure.'),
    ('fd_interest_basis', 'SIMPLE', 'Interest assumption for the academic project: simple annual interest prorated by duration in months.')
ON DUPLICATE KEY UPDATE
    setting_value = VALUES(setting_value),
    description = VALUES(description);
