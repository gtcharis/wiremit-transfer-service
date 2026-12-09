
import os
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import desc, select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.models import Customer, Recipient, Transfer
from app.schemas import (
    TransferCreate,
    TransferResponse,
    TransferWithNamesResponse,
    TransferCancelResponse,
    QuickSendCreate,
    PaymentSimulationRequest,
)
from app.services.fee_calculator import calculate_fee


router = APIRouter(tags=["Transfers"])


# CREATE TRANSFER
@router.post(
    "/transfers",
    response_model=TransferResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_transfer(
    payload: TransferCreate,
    db: Session = Depends(get_db),
):
    customer = db.get(Customer, payload.customer_id)

    if not customer:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Customer not found",
        )

    recipient = db.scalar(
        select(Recipient).where(
            Recipient.id == payload.recipient_id,
            Recipient.customer_id == payload.customer_id,
        )
    )

    if not recipient:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Recipient not found for this customer",
        )

    fee = calculate_fee(payload.amount)
    total = payload.amount + fee

    transfer = Transfer(
        customer_id=payload.customer_id,
        recipient_id=payload.recipient_id,
        amount=payload.amount,
        fee=fee,
        total=total,
        status="PENDING",
    )

    try:
        db.add(transfer)
        db.commit()
        db.refresh(transfer)

    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not create transfer",
        )

    return transfer


# CREATE QUICK SEND TRANSFER
@router.post(
    "/customers/{customer_id}/quick-send",
    response_model=TransferResponse,
    status_code=status.HTTP_201_CREATED,
)
def quick_send(
    customer_id: int,
    payload: QuickSendCreate,
    db: Session = Depends(get_db),
):
    customer = db.get(Customer, customer_id)

    if not customer:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Customer not found",
        )

    fee = calculate_fee(payload.amount)
    total = payload.amount + fee

    recipient = Recipient(
        customer_id=customer_id,
        full_name=payload.full_name,
        phone_number=payload.phone_number,
        country=payload.country,
        is_saved=False,
    )

    try:
        db.add(recipient)
        db.flush()

        transfer = Transfer(
            customer_id=customer_id,
            recipient_id=recipient.id,
            amount=payload.amount,
            fee=fee,
            total=total,
            status="PENDING",
        )

        db.add(transfer)
        db.commit()
        db.refresh(transfer)

    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not create quick send transfer",
        )

    return transfer


# CUSTOMER TRANSFER HISTORY
@router.get(
    "/customers/{customer_id}/transfers",
    response_model=list[TransferWithNamesResponse],
)
def get_customer_transfers(
    customer_id: int,
    status_filter: Optional[str] = None,
    db: Session = Depends(get_db),
):
    customer = db.get(Customer, customer_id)

    if not customer:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Customer not found",
        )

    query = (
        select(Transfer)
        .options(
            joinedload(Transfer.customer),
            joinedload(Transfer.recipient),
        )
        .where(Transfer.customer_id == customer_id)
    )

    if status_filter:
        allowed_statuses = {
            "PENDING",
            "PAID",
            "FAILED",
            "CANCELLED",
        }

        status_filter = status_filter.upper()

        if status_filter not in allowed_statuses:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Invalid transfer status",
            )

        query = query.where(
            Transfer.status == status_filter
        )

    query = query.order_by(desc(Transfer.created_at))

    return db.scalars(query).unique().all()


# GET SINGLE TRANSFER
@router.get(
    "/transfers/{transfer_id}",
    response_model=TransferWithNamesResponse,
)
def get_transfer(
    transfer_id: int,
    db: Session = Depends(get_db),
):
    query = (
        select(Transfer)
        .options(
            joinedload(Transfer.customer),
            joinedload(Transfer.recipient),
        )
        .where(Transfer.id == transfer_id)
    )

    transfer = db.scalar(query)

    if not transfer:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Transfer not found",
        )

    return transfer


# CANCEL TRANSFER
@router.patch(
    "/transfers/{transfer_id}/cancel",
    response_model=TransferCancelResponse,
)
def cancel_transfer(
    transfer_id: int,
    db: Session = Depends(get_db),
):
    transfer = db.get(Transfer, transfer_id)

    if not transfer:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Transfer not found",
        )

    if transfer.status != "PENDING":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                f"Cannot cancel a transfer with status "
                f"{transfer.status}"
            ),
        )

    transfer.status = "CANCELLED"

    try:
        db.commit()
        db.refresh(transfer)

    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not cancel transfer",
        )

    return transfer


# DEVELOPMENT PAYMENT SIMULATOR
@router.post(
    "/transfers/{transfer_id}/simulate-payment",
    response_model=TransferResponse,
)
def simulate_payment(
    transfer_id: int,
    payload: PaymentSimulationRequest,
    db: Session = Depends(get_db),
):
    app_env = os.getenv("APP_ENV", "development").lower()

    if app_env == "production":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Payment simulation is disabled in production",
        )

    transfer = db.scalar(
        select(Transfer)
        .where(Transfer.id == transfer_id)
        .with_for_update()
    )

    if not transfer:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Transfer not found",
        )

    if transfer.status != "PENDING":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                f"Cannot simulate payment for a transfer "
                f"with status {transfer.status}"
            ),
        )

    scenario_statuses = {
        "SUCCESS": "PAID",
        "INSUFFICIENT_FUNDS": "FAILED",
        "PAYMENT_DECLINED": "FAILED",
        "PROVIDER_ERROR": "FAILED",
        "UNKNOWN_ERROR": "FAILED",
    }

    transfer.status = scenario_statuses[payload.scenario]

    try:
        db.commit()
        db.refresh(transfer)

    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not update transfer payment status",
        )

    return transfer
