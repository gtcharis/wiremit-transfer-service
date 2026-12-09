# Wiremit Transfer Service

A containerised money transfer management service developed for the **Wiremit Graduate Trainee (Engineering) Take-Home Practical**.

The project provides a REST API for managing customers, saved recipients and money transfers, backed by PostgreSQL. It includes fee calculation, validation, transfer lifecycle management, SQL reporting, automated tests, Docker-based development, database migrations and continuous integration.

Beyond the core assessment, the implementation explores additional product and engineering considerations through customer-owned recipient management, Quick Send, a development payment simulator, and a React dashboard connected to the deployed API.

| Layer | Technology |
|---|---|
| Backend | Python 3.12, FastAPI |
| ORM and data access | SQLAlchemy 2 |
| Database | PostgreSQL 16 |
| Migrations | Alembic |
| Validation | Pydantic |
| Testing | Pytest |
| Frontend | React, TypeScript, Vite |
| Styling | Tailwind CSS v4 |
| HTTP client | Axios |
| Icons | Lucide React |
| Containers | Docker, Docker Compose |
| CI | GitHub Actions |
| Backend hosting | Railway |
| Frontend hosting | GitHub Pages |

**Repository:** https://github.com/gtcharis/wiremit-transfer-service  
**Live frontend:** https://gtcharis.github.io/wiremit-transfer-service/  
**Live API:** https://wiremit-transfer-service-production.up.railway.app  
**Interactive API documentation:** https://wiremit-transfer-service-production.up.railway.app/docs

---

## 1. Project objectives

The assessment required a small, working transfer service demonstrating four principal areas:

1. A relational database containing customers, recipients and transfers.
2. A fee calculation rule with minimum fees and transfer amount limits.
3. A validated API supporting transfer creation, retrieval, cancellation and customer transfer history.
4. A reproducible Docker environment with database setup, sample data, tests and CI.

The implementation was approached as a small but extensible service rather than an isolated collection of endpoints.

The primary engineering priorities were:

- Correctness of financial calculations.
- Data integrity and customer-recipient ownership.
- Clear separation of business logic and API concerns.
- Validated transfer lifecycle transitions.
- Useful SQL reporting.
- Reproducible local development and deployment.
- Automated verification of important behaviour.

The additional features were introduced to demonstrate how the assessment foundation could evolve into a more complete transfer-management application.

## 2. Solution architecture

The application separates the frontend, API, business logic and persistence layers.

```text
                 React Dashboard
                 TypeScript / Vite
                        |
                        | HTTPS / JSON
                        |
                        v
                FastAPI Application
                        |
          +-------------+-------------+
          |             |             |
          v             v             v
     Transfer API   Recipient API  Health API
          |             |
          +-------------+
                        |
                        v
               Business Logic Layer
                        |
              Fee Calculation Service
                        |
                        v
                 SQLAlchemy ORM
                        |
                        v
                   PostgreSQL
```

The API is independently usable without the frontend. FastAPI also provides interactive Swagger documentation for exploring and testing endpoints.

The frontend is deployed separately from the backend. This demonstrates a decoupled deployment model in which the user interface communicates with the API over HTTP.

## 3. Database design

The database has three principal entities: customers, recipients and transfers.

### 3.1 Customers

A customer represents the sender or account holder initiating a transfer.

A customer can have multiple saved recipients and multiple transfers.

### 3.2 Recipients

A recipient represents a beneficiary associated with a customer.

Each recipient record belongs to one customer. The same real-world beneficiary may be saved independently by different customers, resulting in separate recipient records.

The `is_saved` field distinguishes between:

- Saved recipients: retained for future transfers.
- One-off recipients: created for a single Quick Send transaction.

### 3.3 Transfers

A transfer represents a customer's instruction to send money to a recipient.

Each transfer records:

- Customer reference.
- Recipient reference.
- Principal amount.
- Calculated fee.
- Total amount payable.
- Transfer status.
- Creation timestamp.

The relationship between customers, recipients and transfers is enforced through database constraints.

### 3.4 Referential integrity and ownership

A transfer must reference a recipient belonging to the same customer initiating that transfer.

This is enforced at the application level and reinforced through a composite database foreign key.

The recipient relationship uses the combination of `customer_id` and `recipient_id`, preventing a transfer from referencing another customer's recipient record.

This is an important distinction: validating that a recipient exists is not sufficient. The system must also validate that the recipient belongs to the customer initiating the transaction.

### 3.5 Transfer statuses

The assessment's four statuses are retained:

| Status | Meaning |
|---|---|
| `PENDING` | Transfer instruction has been created but sender-side payment has not been confirmed. |
| `PAID` | Sender-side payment has been successfully confirmed in the simplified service model. |
| `FAILED` | The payment attempt has failed. |
| `CANCELLED` | A pending transfer has been cancelled. |

A cancelled or otherwise terminal transfer cannot be cancelled again.

The implementation returns HTTP `409 Conflict` when a cancellation is attempted against a transfer that is no longer pending.

## 4. Fee calculation

The assessment specifies:

- Fee rate: 3% of the principal amount.
- Minimum fee: USD 2.00.
- Minimum transfer amount: USD 10.00.
- Maximum transfer amount: USD 1,000.00.

The calculation is:

```text
percentage_fee = amount × 0.03
fee            = max(percentage_fee, 2.00)
total          = amount + fee
```

The implementation uses Python's `Decimal` type rather than binary floating-point arithmetic.

```python
from decimal import Decimal, ROUND_HALF_UP

FEE_RATE = Decimal("0.03")
MINIMUM_FEE = Decimal("2.00")

def calculate_fee(amount: Decimal) -> Decimal:
    percentage_fee = amount * FEE_RATE
    fee = max(percentage_fee, MINIMUM_FEE)

    return fee.quantize(
        Decimal("0.01"),
        rounding=ROUND_HALF_UP
    )
```

This avoids common floating-point precision problems when handling monetary values.

### Examples

| Principal | Percentage fee | Applied fee | Total |
|---:|---:|---:|---:|
| $10.00 | $0.30 | $2.00 | $12.00 |
| $50.00 | $1.50 | $2.00 | $52.00 |
| $100.00 | $3.00 | $3.00 | $103.00 |
| $500.00 | $15.00 | $15.00 | $515.00 |
| $1,000.00 | $30.00 | $30.00 | $1,030.00 |

The amount limits are validated at the API level and reinforced through database constraints.

## 5. API endpoints

The API is built with FastAPI and uses Pydantic schemas for request and response validation.

### 5.1 Health check

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/health` | Checks API availability and database connectivity. |

A successful health check returns an affirmative status and confirms that the application can execute a database query.

### 5.2 Transfer management

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/transfers` | Creates a transfer. |
| GET | `/transfers/{transfer_id}` | Retrieves a transfer by ID. |
| PATCH | `/transfers/{transfer_id}/cancel` | Cancels a pending transfer. |
| GET | `/customers/{customer_id}/transfers` | Lists a customer's transfers. |

The customer transfer history endpoint supports an optional status filter.

Example:

```http
GET /customers/1/transfers?status_filter=PENDING
```

Transfers are returned in newest-first order.

### 5.3 Recipient management

These endpoints are additional functionality beyond the minimum assessment requirements.

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/customers/{customer_id}/recipients` | Saves a recipient for a customer. |
| GET | `/customers/{customer_id}/recipients` | Lists a customer's saved recipients. |

The API ensures that recipient records remain associated with the appropriate customer.

### 5.4 Quick Send

An additional endpoint was introduced to support transfers to beneficiaries who are not being saved to the customer's recipient list.

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/customers/{customer_id}/quick-send` | Creates a one-off recipient and transfer. |

The operation creates the recipient with `is_saved=False` and creates the corresponding pending transfer.

The intention is to demonstrate the distinction between a reusable beneficiary and a one-time transfer destination.

### 5.5 Development payment simulation

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/transfers/{transfer_id}/simulate-payment` | Simulates a sender-side payment outcome. |

This is an additional development-only feature.

The endpoint accepts a scenario such as:

```json
{
  "scenario": "SUCCESS"
}
```

Supported scenarios:

| Scenario | Result |
|---|---|
| `SUCCESS` | Transfer becomes `PAID`. |
| `INSUFFICIENT_FUNDS` | Transfer becomes `FAILED`. |
| `PAYMENT_DECLINED` | Transfer becomes `FAILED`. |
| `PROVIDER_ERROR` | Transfer becomes `FAILED`. |
| `UNKNOWN_ERROR` | Transfer becomes `FAILED`. |

Only pending transfers can be simulated. Attempts to simulate payment against a terminal transfer return a conflict response.

The simulator is disabled when `APP_ENV=production`.

It is not a real payment integration and does not move money. It provides a deterministic way to demonstrate transfer lifecycle behaviour without external payment credentials or provider dependencies.

## 6. Transfer lifecycle and payment assumptions

One important modelling decision concerns the distinction between sender-side payment collection and beneficiary payout.

A transfer instruction and the successful receipt of funds from a sender are not necessarily the same event as the beneficiary receiving or collecting those funds.

For this implementation:

- `PENDING` represents an initiated transfer awaiting sender-side payment confirmation.
- `PAID` represents successful sender-side payment confirmation.
- Beneficiary payout is treated as a separate downstream operation.
- The assessment's four transfer statuses are not overloaded with payout-specific meanings.

For example, a sender may successfully fund a transfer while the beneficiary collects the funds later.

A production implementation would therefore track funding and payout independently, including provider references, payout attempts, settlement status and reconciliation.

The current implementation does not integrate a live bank, mobile money or card payment provider.

## 7. SQL reporting

The assessment required three reporting queries. These are provided in:

```text
database/queries.sql
```

### Query 1: Pending transfers older than one hour

Returns pending transfers created more than one hour ago, together with customer and recipient information.

This demonstrates:

- Date/time filtering.
- Joins across related tables.
- Operational identification of outstanding transfers.

### Query 2: Monthly transfer amounts and fees per customer

Groups transfer activity by customer and month, showing the principal amounts and associated fees.

Results are ordered by transfer volume in descending order.

The assessment implementation includes all recorded transfer statuses in this report. In a production financial reporting environment, the inclusion criteria would depend on whether the report is measuring initiated instructions, successfully funded transactions or completed payouts.

### Query 3: Customers with no transfers

Identifies customers who have not initiated any transfers.

This demonstrates the use of an anti-join pattern through `NOT EXISTS`.

### Running the queries

With the local Docker environment running:

```powershell
Get-Content .\database\queries.sql -Raw |
docker compose exec -T db psql -U postgres -d wiremit_db
```

The queries are deliberately maintained as readable SQL rather than hidden behind application code.

## 8. Seed data

The project includes sample data in:

```text
database/seed.sql
```

The seed dataset contains:

- 4 customers.
- 5 recipients.
- 10 transfers.

It includes a customer with no transfers so that the third reporting query can be demonstrated.

The startup process checks whether customer data already exists before loading the sample dataset, avoiding repeated insertion during normal restarts.

Development databases may contain additional records created while testing the API.

## 9. Testing

The backend uses Pytest.

The test suite covers:

- Fee calculation and minimum fee behaviour.
- Transfer amount validation.
- Transfer creation.
- Customer existence validation.
- Recipient ownership validation.
- Transfer retrieval.
- Transfer cancellation.
- Invalid transfer state transitions.
- Customer transfer history.
- Status filtering.
- Recipient creation and listing.
- Quick Send.
- Payment simulation scenarios.

Run the tests locally:

```powershell
docker compose exec api pytest -v
```

The last recorded local test run completed with **29 passing tests**. This is a historical verification result; the test suite should be run again against the final checked-out revision when reproducing the result.

## 10. Docker and local development

Docker Compose runs the API and PostgreSQL together.

### Prerequisites

- Git.
- Docker Desktop.
- Node.js and npm (for the frontend).

### Clone the repository

```bash
git clone https://github.com/gtcharis/wiremit-transfer-service.git
cd wiremit-transfer-service
```

### Configure environment variables

Create a local environment file:

```powershell
Copy-Item .env.example .env
```

Update the credentials in `.env` for your local environment.

The project uses environment variables for database connection details and application configuration. Real passwords and deployment credentials must not be committed.

### Start the backend

```powershell
docker compose up --build
```

The API startup process applies Alembic migrations, loads seed data when required and starts the FastAPI application.

### Local backend URLs

| Resource | URL |
|---|---|
| API root | http://localhost:8000 |
| Swagger UI | http://localhost:8000/docs |
| Health check | http://localhost:8000/health |

### Start the frontend

```powershell
cd frontend
npm install
```

Create `frontend/.env`:

```dotenv
VITE_API_BASE_URL=http://localhost:8000
```

Then run:

```powershell
npm run dev
```

The frontend is available at:

```text
http://localhost:5173
```

The backend CORS configuration permits the local development origin and the deployed GitHub Pages frontend origin.

## 11. Database migrations and startup

Alembic manages database schema changes.

Inspect the current migration:

```powershell
docker compose exec api alembic current
```

Apply migrations:

```powershell
docker compose exec api alembic upgrade head
```

The startup sequence is designed to:

1. Connect to the configured database.
2. Apply migrations.
3. Load sample data if the database is empty.
4. Start the API.

This ensures that the application schema is managed through migrations rather than depending on manually creating tables.

## 12. Continuous integration

GitHub Actions provides automated backend verification.

The workflow is defined in:

```text
.github/workflows/ci.yml
```

The CI pipeline:

1. Checks out the repository.
2. Sets up Python 3.12.
3. Starts a PostgreSQL service for the job.
4. Installs project dependencies.
5. Applies database migrations.
6. Runs the Pytest suite.

A separate frontend workflow builds and deploys the React application to GitHub Pages.

This separates backend test verification from frontend deployment.

## 13. Deployment

The project uses separate deployment services for the database, backend and frontend.

### 13.1 PostgreSQL

PostgreSQL is provisioned as a Railway service.

The backend connects to the database through Railway's service-variable references rather than using the local Docker hostname.

The database connection is supplied through `DATABASE_URL`, with Railway variables used to reference the PostgreSQL service's connection details.

This allows the same application configuration pattern to work across local and hosted environments without hardcoding database credentials.

### 13.2 Backend API

The FastAPI service is deployed on Railway.

```text
https://wiremit-transfer-service-production.up.railway.app
```

Useful endpoints:

```text
/
 /health
 /docs
```

The health endpoint checks database connectivity, not merely whether the web process is running.

### 13.3 Frontend

The React application is deployed through GitHub Pages.

```text
https://gtcharis.github.io/wiremit-transfer-service/
```

The production API base URL is supplied through the Vite environment variable:

```dotenv
VITE_API_BASE_URL=https://wiremit-transfer-service-production.up.railway.app
```

The frontend communicates with the hosted backend over HTTPS.

The backend CORS configuration allows the deployed GitHub Pages origin.

The dashboard has been connected to the live API and displays transfer summary information retrieved from the backend.

## 14. Additional product and engineering work beyond the assessment

The assessment did not require a complete user interface or every additional workflow described below. These features were introduced to demonstrate further engineering considerations around transfer operations.

### 14.1 Saved recipient management

The recipient-management endpoints introduce the idea of a customer maintaining a reusable beneficiary list.

This moves the application beyond a transfer table and towards a more realistic remittance workflow.

It also demonstrates customer ownership and data isolation at the relationship level.

### 14.2 Quick Send

Quick Send supports a one-off transfer without permanently saving the recipient.

This demonstrates an alternative user journey while preserving the same underlying transfer model.

### 14.3 Payment simulation

The simulator allows a reviewer to demonstrate successful and unsuccessful sender-side payment outcomes without integrating a real payment provider.

It makes the transfer state model easier to exercise and test.

It also makes the boundary between a transfer instruction and payment confirmation explicit.

### 14.4 React dashboard

A React dashboard was added to provide a browser-based interface for the service.

It demonstrates:

- A separate frontend application consuming the API.
- HTTP integration using Axios.
- A dashboard overview of transfer activity.
- Aggregated transfer counts, principal amounts and fees.
- Pending and paid transfer indicators.
- A user-facing interface for the service.

The dashboard is intentionally an additional demonstration layer. The backend API remains the core of the assessment implementation.

### 14.5 Cloud deployment

The backend and database were deployed on Railway, while the frontend was deployed independently on GitHub Pages.

This demonstrates:

- Environment-based configuration.
- Managed PostgreSQL connectivity.
- Cross-origin API communication.
- Independent frontend and backend deployment.
- A live application that can be reviewed without building the project locally.

## 15. Assumptions and scope boundaries

The assessment leaves certain operational details open. The following assumptions were made to keep the implementation focused.

### Customer identity and authentication

The assessment version uses seeded customer records and customer IDs to demonstrate workflows.

It does not implement customer registration, login, authentication or production-grade authorisation.

A customer ID supplied in a request is not proof of identity. A production implementation must derive the customer identity from an authenticated and authorised session or token.

### Recipient ownership

A recipient belongs to one customer.

A transfer must reference a recipient owned by the same customer initiating the transfer.

This is validated by the application and reinforced by the database relationship.

### Payment collection

`PAID` means that sender-side payment has been successfully confirmed in the simplified service model.

The implementation does not connect to a live payment gateway.

### Beneficiary payout

Beneficiary payout is outside the current assessment scope and is treated as a separate downstream operation.

A production system would need its own payout lifecycle, provider references, retry behaviour, reconciliation and settlement handling.

### Payment simulator

The payment simulator is for development and demonstration only.

It does not move money, verify provider transactions or replace payment callbacks.

An `UNKNOWN_ERROR` scenario is treated as a definitive failure for this simplified demonstration. In a real payment integration, an ambiguous timeout must be handled carefully because the provider may have processed a payment even when the application did not receive a response.

### Reporting

The monthly report groups all recorded transfer statuses.

A production financial report would define its accounting rules explicitly and distinguish between initiated, funded, failed, cancelled and paid-out transactions where appropriate.

### Currency

The assessment implementation uses USD amounts.

Foreign exchange conversion, multi-currency settlement and exchange-rate management are outside the current scope.

### Sample data

Seeded records are intended for development and demonstration. They are not real customer records.

## 16. Security and production considerations

This is an assessment implementation and should not be treated as a production-ready financial platform.

Before production use, additional controls would be required, including:

- Customer authentication and authorisation.
- Secure secrets management and credential rotation.
- Request idempotency for transfer creation and payment operations.
- Verified payment-provider callbacks.
- Payment and payout reconciliation.
- Audit trails and immutable financial event records.
- Stronger transaction and concurrency controls.
- Rate limiting and abuse prevention.
- Structured logging, monitoring and alerting.
- Security and integration testing.
- Data retention and privacy policies.
- Operational recovery and incident procedures.

The payment simulator is disabled in production mode. Real credentials and customer data must never be committed to the repository.

## 17. Future improvements

Potential next steps beyond the assessment include:

1. Customer authentication and role-based authorisation.
2. Live payment-provider integration.
3. An independent beneficiary payout service.
4. Idempotency keys and payment reconciliation.
5. Transfer audit history and event logging.
6. More comprehensive integration and security testing.
7. Expanded dashboard workflows and operational reporting.
8. Improved observability and deployment hardening.
9. Explicit funding, payout and settlement records.
10. More robust handling of asynchronous provider events and ambiguous payment outcomes.

These improvements are intentionally separated from the current implementation so that the assessment remains small, understandable and testable.

## 18. Engineering focus and rationale

The primary engineering focus was the backend and data layer.

The main areas of emphasis were:

- Relational modelling and referential integrity.
- Accurate monetary calculations using decimal arithmetic.
- API validation and transfer lifecycle rules.
- Customer-recipient ownership.
- SQL reporting and joins.
- Automated tests.
- Containerised development.
- Database migrations.
- CI automation.

The additional frontend, recipient-management workflows, Quick Send, payment simulator and cloud deployment demonstrate how the core service can be extended without changing its fundamental transfer model.

The implementation favours explicit assumptions, small components and explainable decisions over unnecessary complexity.

## 19. Repository structure

```text
wiremit-transfer-service/
│
├── app/
│   ├── main.py
│   ├── database.py
│   ├── models.py
│   ├── schemas.py
│   ├── seed.py
│   ├── startup.py
│   │
│   ├── routers/
│   │   ├── transfers.py
│   │   └── recipients.py
│   │
│   └── services/
│       └── fee_calculator.py
│
├── database/
│   ├── seed.sql
│   └── queries.sql
│
├── migrations/
│   ├── versions/
│   ├── env.py
│   └── script.py.mako
│
├── tests/
│   ├── conftest.py
│   ├── test_fee_calculator.py
│   ├── test_recipients.py
│   └── test_transfers.py
│
├── frontend/
│   ├── src/
│   ├── public/
│   ├── package.json
│   └── vite.config.ts
│
├── .github/
│   └── workflows/
│       ├── ci.yml
│       └── frontend deployment workflow
│
├── Dockerfile
├── docker-compose.yml
├── requirements.txt
├── alembic.ini
├── .env.example
├── .gitignore
└── README.md
```

## 20. Assessment and demonstration guide

The project can be reviewed through the live frontend, API documentation, repository source code and local Docker environment.

A suggested ten-minute demonstration:

| Time | Demonstration |
|---|---|
| 0:00–1:00 | Introduce the architecture and technology choices. |
| 1:00–2:00 | Show the database entities and ownership relationship. |
| 2:00–4:00 | Demonstrate transfer creation and fee calculation. |
| 4:00–5:00 | Demonstrate invalid input and validation. |
| 5:00–6:00 | Demonstrate cancellation and the invalid state transition. |
| 6:00–7:00 | Show recipient management and Quick Send. |
| 7:00–8:00 | Demonstrate payment simulation and explain its limitations. |
| 8:00–9:00 | Show the required SQL reporting queries. |
| 9:00–10:00 | Show tests, Docker/CI and deployment; close with assumptions and future work. |

The demonstration should prioritise the assessment's required functionality. Additional features should support the explanation rather than distract from the core requirements.

---

**Project links**

- **GitHub repository:** https://github.com/gtcharis/wiremit-transfer-service
- **Live frontend:** https://gtcharis.github.io/wiremit-transfer-service/
- **Live API:** https://wiremit-transfer-service-production.up.railway.app
- **Swagger documentation:** https://wiremit-transfer-service-production.up.railway.app/docs

**Wiremit Transfer Service — Graduate Trainee (Engineering) Take-Home Practical.**