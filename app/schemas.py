from decimal import Decimal
from datetime import datetime
from pydantic import BaseModel, Field, ConfigDict
from typing import Literal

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
    
    
    
class RecipientCreate(BaseModel):
    full_name: str = Field(min_length=2, max_length=150)
    phone_number: str = Field(min_length=7, max_length=30)
    country: str = Field(min_length=2, max_length=100)


class RecipientResponse(BaseModel):
    id: int
    customer_id: int
    full_name: str
    phone_number: str
    country: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)




class QuickSendCreate(BaseModel):
    full_name: str = Field(min_length=2, max_length=150)
    phone_number: str = Field(min_length=7, max_length=30)
    country: str = Field(min_length=2, max_length=100)
    amount: Decimal = Field(
        ge=Decimal("10.00"),
        le=Decimal("1000.00"),
        decimal_places=2
    )



class PaymentSimulationRequest(BaseModel):
    scenario: Literal[
        "SUCCESS",
        "INSUFFICIENT_FUNDS",
        "PAYMENT_DECLINED",
        "PROVIDER_ERROR",
        "UNKNOWN_ERROR"
    ]
    

class TransferWithNamesResponse(TransferResponse):
    customer_name: str
    recipient_name: str
