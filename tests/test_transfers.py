import pytest

from decimal import Decimal


def create_transfer(client, amount="100.00"):
    return client.post(
        "/transfers",
        json={
            "customer_id": 1,
            "recipient_id": 1,
            "amount": amount
        }
    )


def test_create_transfer_success(client):
    response = create_transfer(client, "100.00")

    assert response.status_code == 201

    data = response.json()

    assert data["customer_id"] == 1
    assert data["recipient_id"] == 1
    assert Decimal(data["amount"]) == Decimal("100.00")
    assert Decimal(data["fee"]) == Decimal("3.00")
    assert Decimal(data["total"]) == Decimal("103.00")
    assert data["status"] == "PENDING"


def test_create_transfer_rejects_amount_below_minimum(client):
    response = create_transfer(client, "5.00")

    assert response.status_code == 422


def test_create_transfer_rejects_amount_above_maximum(client):
    response = create_transfer(client, "1500.00")

    assert response.status_code == 422


def test_create_transfer_rejects_recipient_from_another_customer(client):
    response = client.post(
        "/transfers",
        json={
            "customer_id": 1,
            "recipient_id": 2,
            "amount": "100.00"
        }
    )

    assert response.status_code == 404


def test_get_transfer(client):
    created = create_transfer(client)
    transfer_id = created.json()["id"]

    response = client.get(f"/transfers/{transfer_id}")

    assert response.status_code == 200
    assert response.json()["id"] == transfer_id


def test_customer_transfer_history(client):
    create_transfer(client, "100.00")
    create_transfer(client, "200.00")

    response = client.get("/customers/1/transfers")

    assert response.status_code == 200
    assert len(response.json()) == 2


def test_customer_transfer_history_status_filter(client):
    created = create_transfer(client)
    transfer_id = created.json()["id"]

    client.patch(f"/transfers/{transfer_id}/cancel")

    response = client.get(
        "/customers/1/transfers?status_filter=CANCELLED"
    )

    assert response.status_code == 200
    assert len(response.json()) == 1
    assert response.json()[0]["status"] == "CANCELLED"


def test_cancel_pending_transfer(client):
    created = create_transfer(client)
    transfer_id = created.json()["id"]

    response = client.patch(
        f"/transfers/{transfer_id}/cancel"
    )

    assert response.status_code == 200
    assert response.json()["status"] == "CANCELLED"


def test_cannot_cancel_transfer_twice(client):
    created = create_transfer(client)
    transfer_id = created.json()["id"]

    client.patch(f"/transfers/{transfer_id}/cancel")

    response = client.patch(
        f"/transfers/{transfer_id}/cancel"
    )

    assert response.status_code == 409



def test_quick_send_success(client):
    response = client.post(
        "/customers/1/quick-send",
        json={
            "full_name": "Quick Send Beneficiary",
            "phone_number": "+263779876543",
            "country": "South Africa",
            "amount": 100.00
        }
    )

    assert response.status_code == 201

    data = response.json()

    assert data["customer_id"] == 1
    assert data["amount"] == "100.00"
    assert data["fee"] == "3.00"
    assert data["total"] == "103.00"
    assert data["status"] == "PENDING"

    # Verify that the one-off recipient was created.
    recipient_response = client.get("/customers/1/recipients")

    saved_names = [
        recipient["full_name"]
        for recipient in recipient_response.json()
    ]

    assert "Quick Send Beneficiary" not in saved_names


def test_quick_send_rejects_nonexistent_customer(client):
    response = client.post(
        "/customers/99999/quick-send",
        json={
            "full_name": "Unknown Beneficiary",
            "phone_number": "+263779876543",
            "country": "Zimbabwe",
            "amount": 100.00
        }
    )

    assert response.status_code == 404


def test_quick_send_rejects_amount_below_minimum(client):
    response = client.post(
        "/customers/1/quick-send",
        json={
            "full_name": "Invalid Beneficiary",
            "phone_number": "+263779876543",
            "country": "Zimbabwe",
            "amount": 5.00
        }
    )

    assert response.status_code == 422


def test_quick_send_recipient_is_not_saved(client, db_session):
    response = client.post(
        "/customers/1/quick-send",
        json={
            "full_name": "Temporary Beneficiary",
            "phone_number": "+263779876543",
            "country": "Zimbabwe",
            "amount": 50.00
        }
    )

    assert response.status_code == 201

    recipient_id = response.json()["recipient_id"]

    from app.models import Recipient

    recipient = db_session.get(Recipient, recipient_id)

    assert recipient is not None
    assert recipient.is_saved is False
    
    



def test_simulate_payment_success(client):
    response = client.post(
        "/transfers",
        json={
            "customer_id": 1,
            "recipient_id": 1,
            "amount": "100.00"
        }
    )
    transfer_id = response.json()["id"]

    response = client.post(
        f"/transfers/{transfer_id}/simulate-payment",
        json={"scenario": "SUCCESS"}
    )

    assert response.status_code == 200
    assert response.json()["status"] == "PAID"


@pytest.mark.parametrize(
    "scenario",
    [
        "INSUFFICIENT_FUNDS",
        "PAYMENT_DECLINED",
        "PROVIDER_ERROR",
        "UNKNOWN_ERROR"
    ]
)
def test_simulate_payment_failure(client, scenario):
    response = client.post(
        "/transfers",
        json={
            "customer_id": 1,
            "recipient_id": 1,
            "amount": "100.00"
        }
    )
    transfer_id = response.json()["id"]

    response = client.post(
        f"/transfers/{transfer_id}/simulate-payment",
        json={"scenario": scenario}
    )

    assert response.status_code == 200
    assert response.json()["status"] == "FAILED"


def test_simulate_payment_transfer_not_found(client):
    response = client.post(
        "/transfers/999999/simulate-payment",
        json={"scenario": "SUCCESS"}
    )

    assert response.status_code == 404


def test_cannot_simulate_terminal_transfer(client):
    response = client.post(
        "/transfers",
        json={
            "customer_id": 1,
            "recipient_id": 1,
            "amount": "100.00"
        }
    )
    transfer_id = response.json()["id"]

    client.post(
        f"/transfers/{transfer_id}/simulate-payment",
        json={"scenario": "SUCCESS"}
    )

    response = client.post(
        f"/transfers/{transfer_id}/simulate-payment",
        json={"scenario": "SUCCESS"}
    )

    assert response.status_code == 409


def test_simulate_payment_invalid_scenario(client):
    response = client.post(
        "/transfers",
        json={
            "customer_id": 1,
            "recipient_id": 1,
            "amount": "100.00"
        }
    )
    transfer_id = response.json()["id"]

    response = client.post(
        f"/transfers/{transfer_id}/simulate-payment",
        json={"scenario": "INVALID"}
    )

    assert response.status_code == 422
