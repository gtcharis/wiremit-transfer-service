# Wiremit Transfer Management Service

A RESTful transfer management service built with **FastAPI, Python, PostgreSQL and Docker**. The application manages customers, their saved recipients and money transfer instructions, including transfer fee calculation, validation, status management and reporting.

## 1. Project Overview

The Wiremit Transfer Management Service provides the backend foundation for managing customer transfers.

The service supports:
- Customer and recipient management through relational database records.
- Transfer creation and retrieval.
- Automatic transfer fee calculation.
- Customer-specific transfer history.
- Transfer status filtering.
- Cancellation of pending transfers.
- SQL reporting and operational queries.

## 2. Technology Stack

| Component | Technology |
|---|---|
| Programming language | Python 3.12 |
| API framework | FastAPI |
| Database | PostgreSQL 16 |
| ORM | SQLAlchemy 2.0 |
| Database migrations | Alembic |
| Validation | Pydantic |
| Database driver | Psycopg |
| Testing | Pytest |
| Containerisation | Docker and Docker Compose |
| CI/CD | GitHub Actions |

## 3. System Architecture

The application follows a layered backend architecture.

- **API layer:** Exposes REST endpoints through FastAPI.
- **Schema layer:** Validates incoming requests and structures API responses using Pydantic.
- **Service layer:** Contains business logic, including transfer fee calculation.
- **Data access layer:** Uses SQLAlchemy to interact with PostgreSQL.
- **Database layer:** Stores customers, recipients and transfers.
- **Migration layer:** Uses Alembic to manage database schema changes.

## 4. Database Design

The system uses three primary business entities.

### Customers

Stores customer information, including:
- Unique customer ID.
- Full name.
- Email address.
- Creation timestamp.

A customer can have multiple saved recipients and transfers.

### Recipients

Stores beneficiary information:
- Recipient ID.
- Owning customer ID.
- Full name.
- Phone number.
- Country.
- Creation timestamp.

Recipients are associated with individual customers. A customer can only initiate transfers to recipients belonging to their account.

### Transfers

Stores transfer instructions:
- Transfer ID.
- Customer ID.
- Recipient ID.
- Transfer amount.
- Calculated fee.
- Total payable amount.
- Transfer status.
- Creation timestamp.

The database enforces customer-recipient ownership through a composite foreign key constraint.

### Transfer Statuses

| Status | Description |
|---|---|
| PENDING | Transfer has been created and is awaiting further processing. |
| PAID | Sender-side payment has been received successfully. |
| FAILED | Transfer payment processing has failed. |
| CANCELLED | Transfer has been cancelled before payment. |

## 5. Business Rules

### Transfer Amount

- Minimum transfer amount: USD 10.00
- Maximum transfer amount: USD 1,000.00

### Transfer Fee

The service charges 3% of the transfer amount, subject to a minimum fee of USD 2.00.

**Formula:**

Fee = Maximum of (3% × Transfer Amount, USD 2.00)

Total Payable = Transfer Amount + Fee

Examples:

| Transfer Amount | Fee | Total |
|---:|---:|---:|
| $10.00 | $2.00 | $12.00 |
| $50.00 | $2.00 | $52.00 |
| $100.00 | $3.00 | $103.00 |
| $500.00 | $15.00 | $515.00 |

Financial calculations use Python Decimal to avoid floating-point precision issues.

### Ownership Validation

A transfer can only be created when:
- The customer exists.
- The recipient exists.
- The recipient belongs to the specified customer.

### Cancellation

Only transfers with a PENDING status can be cancelled. Attempts to cancel a transfer in another status return HTTP 409 Conflict.

## 6. API Reference

Interactive API documentation is available through Swagger UI at `/docs` when the application is running.

| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | Service information |
| GET | `/health` | Application and database health check |
| POST | `/transfers` | Create a transfer |
| GET | `/transfers/{transfer_id}` | Retrieve a transfer |
| PATCH | `/transfers/{transfer_id}/cancel` | Cancel a pending transfer |
| GET | `/customers/{customer_id}/transfers` | Retrieve customer transfer history |

### Create a Transfer

**POST** `/transfers`

Example request:

```json
{
  "customer_id": 1,
  "recipient_id": 1,
  "amount": "100.00"
}
```

The service validates the customer, recipient ownership and amount, calculates the applicable fee and creates a transfer with PENDING status.

### Retrieve a Transfer

**GET** `/transfers/1`

Returns the transfer details when the transfer exists.

### Cancel a Transfer

**PATCH** `/transfers/1/cancel`

Cancels a transfer if its current status is PENDING.

### Customer Transfer History

**GET** `/customers/1/transfers`

Returns the customer's transfers in newest-first order.

Optional status filtering:

`GET /customers/1/transfers?status_filter=PAID`

Supported statuses: PENDING, PAID, FAILED and CANCELLED.

## 7. Getting Started

### Prerequisites

Install:
- Docker Desktop
- Git

### Clone the Repository

```bash
git clone https://github.com/gtcharis/wiremit-transfer-service.git

cd wiremit-transfer-service
```

### Configure Environment Variables

Create a local environment file from the example:

**Windows PowerShell:**

```powershell
Copy-Item .env.example .env
```

Update `.env` with your own database credentials.

Ensure the PostgreSQL credentials in the environment file match the database configuration.

### Start the Application

```bash
docker compose up -d --build
```

The startup process:
1. Starts PostgreSQL.
2. Waits for the database health check.
3. Applies Alembic migrations.
4. Loads development seed data if the database is empty.
5. Starts the FastAPI application.

### Access the Application

- API: http://localhost:8000
- Swagger documentation: http://localhost:8000/docs
- Health check: http://localhost:8000/health

### View Application Logs

```bash
docker compose logs -f api
```

### Stop the Application

```bash
docker compose down
```

To remove the development database volume as well:

```bash
docker compose down -v
```

**Warning:** Removing the volume permanently deletes the PostgreSQL data stored in it.

## 8. Database Migrations and Seed Data

Alembic manages database schema changes.

Apply migrations manually:

```bash
docker compose exec api alembic upgrade head
```

Development seed data is maintained in:

`database/seed.sql`

The seed process loads sample records when the database is empty.

The sample dataset contains:
- 4 customers.
- 5 recipients.
- 10 transfers.

## 9. SQL Reporting Queries

Additional SQL queries are available in:

`database/queries.sql`

The queries demonstrate:

1. Identification of pending transfers older than one hour, including customer and recipient information.
2. Monthly transfer amounts and fees aggregated per customer, ordered by transfer amount.
3. Identification of customers who have never initiated a transfer.

## 10. Automated Testing

The project uses Pytest for automated testing.

Run tests inside the API container:

```bash
docker compose exec api pytest -v
```

The test suite covers:
- Minimum and percentage fee calculations.
- Valid transfer creation.
- Transfer amount validation.
- Recipient ownership validation.
- Transfer retrieval.
- Customer transfer history.
- Status filtering.
- Cancellation of pending transfers.
- Prevention of repeated cancellation.

The test suite uses a separate test database configured through `TEST_DATABASE_URL`.

**Current test result:** 13 tests passing.

## 11. Continuous Integration

GitHub Actions runs automated tests when code is pushed to the configured branches or when pull requests are opened.

The CI workflow:
1. Checks out the repository.
2. Sets up Python 3.12.
3. Starts a PostgreSQL service.
4. Installs application dependencies.
5. Applies database migrations.
6. Runs the automated test suite.

Repository: https://github.com/gtcharis/wiremit-transfer-service

## 12. Assumptions and Scope

- Customers and recipients are represented by pre-existing database records.
- Authentication and customer registration are outside the current assessment scope.
- A recipient record belongs to one customer.
- The PAID status represents successful receipt of the sender-side payment.
- Actual recipient payout and cash collection are outside the current implementation.
- No live banking, mobile money or payment gateway integration is included.
- Development seed data is provided for demonstration and testing.

## 13. Future Improvements

Potential extensions include:
- Authentication and role-based access control.
- Customer and recipient management endpoints.
- Payment gateway integrations.
- Recipient payout tracking.
- Transaction reconciliation.
- Idempotency and duplicate-transfer protection.
- Audit logging and operational monitoring.
- Improved API pagination and filtering.

## 14. Project Structure

```text
wiremit-transfer-service/
│
├── .github/
│   └── workflows/
│       └── ci.yml
│
├── app/
│   ├── routers/
│   │   └── transfers.py
│   ├── services/
│   │   └── fee_calculator.py
│   ├── database.py
│   ├── main.py
│   ├── models.py
│   ├── schemas.py
│   ├── seed.py
│   └── startup.py
│
├── database/
│   ├── queries.sql
│   └── seed.sql
│
├── migrations/
│   └── versions/
│
├── tests/
│   ├── conftest.py
│   ├── test_fee_calculator.py
│   └── test_transfers.py
│
├── .env.example
├── .gitignore
├── alembic.ini
├── Dockerfile
├── docker-compose.yml
├── requirements.txt
└── README.md
```

---

**Developed as a backend engineering practical project.**