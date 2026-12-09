
from decimal import Decimal, ROUND_HALF_UP


FEE_RATE = Decimal("0.03")
MINIMUM_FEE = Decimal("2.00")


def calculate_fee(amount: Decimal) -> Decimal:
    """
    Calculate a transfer fee.

    Fee is 3% of the transfer amount,
    subject to a minimum fee of $2.00.
    """
    percentage_fee = amount * FEE_RATE

    fee = max(percentage_fee, MINIMUM_FEE)

    return fee.quantize(
        Decimal("0.01"),
        rounding=ROUND_HALF_UP,
    )
