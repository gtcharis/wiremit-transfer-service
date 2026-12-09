from decimal import Decimal
from datetime import datetime
from pydantic import BaseModel, Field, ConfigDict


class TransferCreate(BaseModel):
    customer_id: int
    recipient_id: int
    amount: Decimal = Field(
        ge=Decimal("10.00"),
        le=Decimal("1000.00"),
        decimal_places=2
    )


class TransferResponse(BaseModel):
    id: int
    customer_id: int
    recipient_id: int
    amount: Decimal
    fee: Decimal
    total: Decimal
    status: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class TransferCancelResponse(BaseModel):
    id: int
    status: str

    model_config = ConfigDict(from_attributes=True)