
-- ============================================================
-- Wiremit Transfer Service
-- Assessment SQL Queries
-- ============================================================


-- ------------------------------------------------------------
-- QUERY 1:
-- Find pending transfers older than one hour.
-- Include customer and recipient names.
-- Oldest pending transfers appear first.
-- ------------------------------------------------------------

SELECT
    t.id AS transfer_id,
    c.full_name AS customer_name,
    r.full_name AS recipient_name,
    t.amount,
    t.fee,
    t.total,
    t.created_at
FROM transfers AS t
INNER JOIN customers AS c
    ON c.id = t.customer_id
INNER JOIN recipients AS r
    ON r.id = t.recipient_id
    AND r.customer_id = t.customer_id
WHERE t.status = 'PENDING'
    AND t.created_at < NOW() - INTERVAL '1 hour'
ORDER BY t.created_at ASC;


-- ------------------------------------------------------------
-- QUERY 2:
-- Calculate monthly transfer amounts and fees per customer.
-- Includes all transfer statuses.
-- Highest total transfer amount appears first.
-- ------------------------------------------------------------

SELECT
    c.id AS customer_id,
    c.full_name AS customer_name,
    DATE_TRUNC('month', t.created_at) AS transfer_month,
    COUNT(t.id) AS transfer_count,
    SUM(t.amount) AS total_amount,
    SUM(t.fee) AS total_fees
FROM customers AS c
INNER JOIN transfers AS t
    ON t.customer_id = c.id
GROUP BY
    c.id,
    c.full_name,
    DATE_TRUNC('month', t.created_at)
ORDER BY
    total_amount DESC,
    c.full_name ASC;


-- ------------------------------------------------------------
-- QUERY 3:
-- Find customers who have never made a transfer.
-- ------------------------------------------------------------

SELECT
    c.id AS customer_id,
    c.full_name AS customer_name,
    c.email
FROM customers AS c
LEFT JOIN transfers AS t
    ON t.customer_id = c.id
WHERE t.id IS NULL
ORDER BY c.full_name ASC;
