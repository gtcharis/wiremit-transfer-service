
from decimal import Decimal

from app.services.fee_calculator import calculate_fee


def test_minimum_fee_applies():
    assert calculate_fee(Decimal("10.00")) == Decimal("2.00")


def test_minimum_fee_applies_to_fifty():
    assert calculate_fee(Decimal("50.00")) == Decimal("2.00")


def test_percentage_fee_applies():
    assert calculate_fee(Decimal("100.00")) == Decimal("3.00")


def test_percentage_fee_on_large_transfer():
    assert calculate_fee(Decimal("500.00")) == Decimal("15.00")
