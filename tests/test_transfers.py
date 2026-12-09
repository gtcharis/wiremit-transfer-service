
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
