
import os

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker

from app.database import Base, get_db
from app.main import app
from app.models import Customer, Recipient, Transfer


# Load the dedicated test database connection.
TEST_DATABASE_URL = os.getenv("TEST_DATABASE_URL")

if not TEST_DATABASE_URL:
    raise RuntimeError("TEST_DATABASE_URL is not configured")


# Create a separate database engine for testing.
test_engine = create_engine(
    TEST_DATABASE_URL,
    pool_pre_ping=True
)

TestingSessionLocal = sessionmaker(
    bind=test_engine,
    autoflush=False,
    autocommit=False
)


# Create the test database tables before running tests.
@pytest.fixture(scope="session", autouse=True)
def setup_test_database():
    Base.metadata.drop_all(bind=test_engine)
    Base.metadata.create_all(bind=test_engine)

    yield

    # Clean up after the test session.
    Base.metadata.drop_all(bind=test_engine)
    test_engine.dispose()


# Provide a fresh test client and test data for each test.
@pytest.fixture
def client():

    db = TestingSessionLocal()

    try:
        # Delete existing records in foreign-key order.
        db.query(Transfer).delete()
        db.query(Recipient).delete()
        db.query(Customer).delete()

        # Seed three customers.
        customer_one = Customer(
            id=1,
            full_name="Test Customer One",
            email="customer1@test.com"
        )

        customer_two = Customer(
            id=2,
            full_name="Test Customer Two",
            email="customer2@test.com"
        )

        customer_three = Customer(
            id=3,
            full_name="Test Customer Three",
            email="customer3@test.com"
        )

        db.add_all([
            customer_one,
            customer_two,
            customer_three
        ])

        db.flush()

        # Give the first two customers their own recipients.
        recipient_one = Recipient(
            id=1,
            customer_id=1,
            full_name="Recipient One",
            phone_number="+263771111111",
            country="Zimbabwe"
        )

        recipient_two = Recipient(
            id=2,
            customer_id=2,
            full_name="Recipient Two",
            phone_number="+263772222222",
            country="Zimbabwe"
        )

        db.add_all([
            recipient_one,
            recipient_two
        ])

        db.flush()

        # Synchronise PostgreSQL sequences after inserting explicit IDs.
        db.execute(text("""
            SELECT setval(
                pg_get_serial_sequence('customers', 'id'),
                (SELECT MAX(id) FROM customers),
                true
            )
        """))

        db.execute(text("""
            SELECT setval(
                pg_get_serial_sequence('recipients', 'id'),
                (SELECT MAX(id) FROM recipients),
                true
            )
        """))

        db.commit()

    finally:
        db.close()

    # Override the application's database dependency.
    def override_get_db():
        session = TestingSessionLocal()

        try:
            yield session
        finally:
            session.close()

    app.dependency_overrides[get_db] = override_get_db

    with TestClient(app) as test_client:
        yield test_client

    # Remove the dependency override after each test.
    app.dependency_overrides.clear()


@pytest.fixture
def db_session():
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()
        
        
