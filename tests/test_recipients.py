
def test_create_recipient(client):
    response = client.post(
        "/customers/1/recipients",
        json={
            "full_name": "Patience Moyo",
            "phone_number": "+263771234567",
            "country": "Zimbabwe"
        }
    )

    assert response.status_code == 201

    data = response.json()

    assert data["customer_id"] == 1
    assert data["full_name"] == "Patience Moyo"
    assert data["phone_number"] == "+263771234567"
    assert data["country"] == "Zimbabwe"
    assert "id" in data


def test_create_recipient_for_nonexistent_customer(client):
    response = client.post(
        "/customers/99999/recipients",
        json={
            "full_name": "Patience Moyo",
            "phone_number": "+263771234567",
            "country": "Zimbabwe"
        }
    )

    assert response.status_code == 404
    assert response.json()["detail"] == "Customer not found"


def test_customer_only_sees_own_recipients(client):
    response = client.get("/customers/1/recipients")

    assert response.status_code == 200

    data = response.json()

    assert len(data) == 1
    assert data[0]["customer_id"] == 1
    assert data[0]["full_name"] == "Recipient One"


def test_customer_with_no_recipients_gets_empty_list(client):
    response = client.get("/customers/3/recipients")

    assert response.status_code == 200
    assert response.json() == []
