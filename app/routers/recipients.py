from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import desc, select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Customer, Recipient
from app.schemas import RecipientCreate, RecipientResponse

router = APIRouter(tags=["Recipients"])


@router.post(
    "/customers/{customer_id}/recipients",
    response_model=RecipientResponse,
    status_code=status.HTTP_201_CREATED
)
def create_recipient(
    customer_id: int,
    payload: RecipientCreate,
    db: Session = Depends(get_db)
):
    customer = db.get(Customer, customer_id)

    if not customer:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Customer not found"
        )

    recipient = Recipient(
        customer_id=customer_id,
        full_name=payload.full_name,
        phone_number=payload.phone_number,
        country=payload.country
    )

    try:
        db.add(recipient)
        db.commit()
        db.refresh(recipient)
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not create recipient"
        )

    return recipient


@router.get(
    "/customers/{customer_id}/recipients",
    response_model=list[RecipientResponse]
)
def get_customer_recipients(
    customer_id: int,
    db: Session = Depends(get_db)
):
    customer = db.get(Customer, customer_id)

    if not customer:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Customer not found"
        )

    query = (
        select(Recipient)
        .where(
            Recipient.customer_id == customer_id,
            Recipient.is_saved == True  # Only fetch recipients that are saved
        )
        .order_by(desc(Recipient.created_at))
    )

    return db.scalars(query).all()