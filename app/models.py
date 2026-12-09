
from datetime import datetime
from decimal import Decimal

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    Numeric,
    String,
    TIMESTAMP,
    UniqueConstraint,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class Customer(Base):
    __tablename__ = "customers"

    id: Mapped[int] = mapped_column(
        BigInteger,
        primary_key=True,
        autoincrement=True,
    )

    full_name: Mapped[str] = mapped_column(
        String(150),
        nullable=False,
    )

    email: Mapped[str] = mapped_column(
        String(255),
        unique=True,
        nullable=False,
    )

    created_at: Mapped[datetime] = mapped_column(
        TIMESTAMP(timezone=True),
        nullable=False,
        server_default=text("CURRENT_TIMESTAMP"),
    )

    recipients: Mapped[list["Recipient"]] = relationship(
        back_populates="customer",
    )

    transfers: Mapped[list["Transfer"]] = relationship(
        back_populates="customer",
        overlaps="transfers,recipient",
    )


class Recipient(Base):
    __tablename__ = "recipients"

    id: Mapped[int] = mapped_column(
        BigInteger,
        primary_key=True,
        autoincrement=True,
    )

    customer_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("customers.id"),
        nullable=False,
    )

    full_name: Mapped[str] = mapped_column(
        String(150),
        nullable=False,
    )

    phone_number: Mapped[str] = mapped_column(
        String(30),
        nullable=False,
    )

    country: Mapped[str] = mapped_column(
        String(100),
        nullable=False,
    )

    is_saved: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=True,
        server_default=text("true"),
    )

    created_at: Mapped[datetime] = mapped_column(
        TIMESTAMP(timezone=True),
        nullable=False,
        server_default=text("CURRENT_TIMESTAMP"),
    )

    customer: Mapped["Customer"] = relationship(
        back_populates="recipients",
    )

    transfers: Mapped[list["Transfer"]] = relationship(
        back_populates="recipient",
        primaryjoin=(
            "and_("
            "Recipient.id == Transfer.recipient_id, "
            "Recipient.customer_id == Transfer.customer_id"
            ")"
        ),
        foreign_keys="[Transfer.customer_id, Transfer.recipient_id]",
        overlaps="customer,transfers",
    )

    __table_args__ = (
        UniqueConstraint(
            "customer_id",
            "id",
            name="uq_recipient_customer_id",
        ),
        Index(
            "ix_recipients_customer_id",
            "customer_id",
        ),
    )


class Transfer(Base):
    __tablename__ = "transfers"

    id: Mapped[int] = mapped_column(
        BigInteger,
        primary_key=True,
        autoincrement=True,
    )

    customer_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("customers.id"),
        nullable=False,
    )

    recipient_id: Mapped[int] = mapped_column(
        BigInteger,
        nullable=False,
    )

    amount: Mapped[Decimal] = mapped_column(
        Numeric(12, 2),
        nullable=False,
    )

    fee: Mapped[Decimal] = mapped_column(
        Numeric(12, 2),
        nullable=False,
    )

    total: Mapped[Decimal] = mapped_column(
        Numeric(12, 2),
        nullable=False,
    )

    status: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        server_default=text("'PENDING'"),
    )

    created_at: Mapped[datetime] = mapped_column(
        TIMESTAMP(timezone=True),
        nullable=False,
        server_default=text("CURRENT_TIMESTAMP"),
    )

    customer: Mapped["Customer"] = relationship(
        back_populates="transfers",
        overlaps="transfers,recipient",
    )

    recipient: Mapped["Recipient"] = relationship(
        back_populates="transfers",
        primaryjoin=(
            "and_("
            "Recipient.id == Transfer.recipient_id, "
            "Recipient.customer_id == Transfer.customer_id"
            ")"
        ),
        foreign_keys="[Transfer.customer_id, Transfer.recipient_id]",
        overlaps="customer,transfers",
    )

    # Read-only properties used by the API response.
    @property
    def customer_name(self) -> str:
        return self.customer.full_name

    @property
    def recipient_name(self) -> str:
        return self.recipient.full_name

    __table_args__ = (
        ForeignKeyConstraint(
            ["customer_id", "recipient_id"],
            ["recipients.customer_id", "recipients.id"],
            name="fk_transfer_customer_recipient",
        ),
        CheckConstraint(
            "amount >= 10.00 AND amount <= 1000.00",
            name="chk_transfer_amount",
        ),
        CheckConstraint(
            "fee >= 2.00",
            name="chk_transfer_fee",
        ),
        CheckConstraint(
            "total = amount + fee",
            name="chk_transfer_total",
        ),
        CheckConstraint(
            "status IN ('PENDING', 'PAID', 'FAILED', 'CANCELLED')",
            name="chk_transfer_status",
        ),
        Index(
            "ix_transfers_customer_created",
            "customer_id",
            created_at.desc(),
        ),
        Index(
            "ix_transfers_status_created",
            "status",
            "created_at",
        ),
    )
