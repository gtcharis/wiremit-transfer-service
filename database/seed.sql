
-- ============================================================
-- Wiremit Transfer Service
-- Development Seed Data
-- ============================================================

-- ------------------------------------------------------------
-- 1. Customers
-- ------------------------------------------------------------

INSERT INTO customers (id, full_name, email, created_at)
VALUES
    (1, 'Tawanda Moyo', 'tawanda@example.com', NOW() - INTERVAL '90 days'),
    (2, 'Rudo Ndlovu', 'rudo@example.com', NOW() - INTERVAL '60 days'),
    (3, 'Farai Chikowore', 'farai@example.com', NOW() - INTERVAL '30 days'),
    (4, 'Kudzai Dube', 'kudzai@example.com', NOW() - INTERVAL '10 days');


-- ------------------------------------------------------------
-- 2. Recipients
-- Each recipient belongs to one customer.
-- Customer 4 intentionally has no recipients.
-- ------------------------------------------------------------

INSERT INTO recipients
    (id, customer_id, full_name, phone_number, country)
VALUES
    (1, 1, 'Tendai Moyo', '+263771234567', 'Zimbabwe'),
    (2, 1, 'Grace Moyo', '+447700900123', 'United Kingdom'),
    (3, 2, 'Sipho Ndlovu', '+27712345678', 'South Africa'),
    (4, 2, 'Lindiwe Ndlovu', '+263772345678', 'Zimbabwe'),
    (5, 3, 'Nyasha Chikowore', '+263773456789', 'Zimbabwe');


-- ------------------------------------------------------------
-- 3. Transfers
-- Fee = 3% of amount, minimum $2.00
-- Total = amount + fee
-- Valid amount range = $10.00 to $1,000.00
-- ------------------------------------------------------------

INSERT INTO transfers
    (id, customer_id, recipient_id, amount, fee, total, status, created_at)
VALUES
    (1, 1, 1, 100.00, 3.00, 103.00, 'PAID', NOW() - INTERVAL '25 days'),
    (2, 1, 2, 250.00, 7.50, 257.50, 'PAID', NOW() - INTERVAL '20 days'),
    (3, 1, 1, 50.00, 2.00, 52.00, 'PENDING', NOW() - INTERVAL '2 hours'),
    (4, 1, 2, 75.00, 2.25, 77.25, 'FAILED', NOW() - INTERVAL '10 days'),
    (5, 2, 3, 300.00, 9.00, 309.00, 'PAID', NOW() - INTERVAL '15 days'),
    (6, 2, 4, 120.00, 3.60, 123.60, 'PENDING', NOW() - INTERVAL '3 hours'),
    (7, 2, 3, 80.00, 2.40, 82.40, 'CANCELLED', NOW() - INTERVAL '5 days'),
    (8, 3, 5, 500.00, 15.00, 515.00, 'PAID', NOW() - INTERVAL '8 days'),
    (9, 3, 5, 10.00, 2.00, 12.00, 'PENDING', NOW() - INTERVAL '30 minutes'),
    (10, 3, 5, 200.00, 6.00, 206.00, 'FAILED', NOW() - INTERVAL '3 days');


-- ------------------------------------------------------------
-- 4. Synchronise generated ID sequences
-- Required because explicit IDs were inserted above.
-- ------------------------------------------------------------

SELECT setval(
    pg_get_serial_sequence('customers', 'id'),
    (SELECT MAX(id) FROM customers)
);

SELECT setval(
    pg_get_serial_sequence('recipients', 'id'),
    (SELECT MAX(id) FROM recipients)
);

SELECT setval(
    pg_get_serial_sequence('transfers', 'id'),
    (SELECT MAX(id) FROM transfers)
);
