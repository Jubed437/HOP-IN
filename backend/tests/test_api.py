import pytest
from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect
from app.main import app

client = TestClient(app)


def get_demo_token(role: str = "passenger") -> str:
    res = client.post("/api/v1/auth/demo-login", json={"role": role})
    assert res.status_code == 200
    return res.json()["access_token"]


def auth(role: str = "passenger") -> dict:
    return {"Authorization": f"Bearer {get_demo_token(role)}"}


def test_health_root():
    res = client.get("/")
    assert res.status_code == 200
    assert res.json()["platform"] == "GOHOP Mobility & Carpool Engine"
    assert res.json()["status"] == "online"


def test_otp_flow():
    # Send OTP
    res1 = client.post("/api/v1/auth/otp/send", json={"phone": "+919000000099"})
    assert res1.status_code == 200
    assert res1.json()["status"] == "sent"
    # Dev mode returns OTP in response (no SMS gateway configured in tests)
    otp = res1.json().get("otp")
    assert otp is not None, "OTP not returned in dev mode response"

    # Verify OTP
    res2 = client.post("/api/v1/auth/otp/verify", json={"phone": "+919000000099", "otp": otp})
    assert res2.status_code == 200
    data = res2.json()
    assert "access_token" in data
    assert data["token_type"] == "bearer"
    assert data["user"]["phone"] == "+919000000099"


def test_demo_login():
    for role in ["passenger", "driver", "admin"]:
        res = client.post("/api/v1/auth/demo-login", json={"role": role})
        assert res.status_code == 200
        assert res.json()["user"]["role"] == role


def test_demo_login_invalid_role():
    res = client.post("/api/v1/auth/demo-login", json={"role": "superuser"})
    assert res.status_code == 422


def test_fare_estimation():
    payload = {
        "pickup": {"address": "Indiranagar", "lat": 12.9784, "lng": 77.6408},
        "dropoff": {"address": "Koramangala", "lat": 12.9352, "lng": 77.6245},
    }
    res = client.post("/api/v1/rides/estimate-fare", json=payload)
    assert res.status_code == 200
    tiers = res.json()
    assert len(tiers) == 4
    ids = [t["id"] for t in tiers]
    assert set(ids) == {"bike", "auto", "cab_economy", "cab_premium"}
    assert all(t["estimatedFare"] > 0 for t in tiers)


def test_ride_request_requires_auth():
    res = client.post("/api/v1/rides/request", json={
        "pickup_address": "A", "pickup_lat": 12.97, "pickup_lng": 77.64,
        "dropoff_address": "B", "dropoff_lat": 12.93, "dropoff_lng": 77.62,
        "vehicle_type": "bike",
    })
    assert res.status_code == 401


def test_ride_request_invalid_vehicle_type():
    res = client.post("/api/v1/rides/request", json={
        "pickup_address": "A", "pickup_lat": 12.97, "pickup_lng": 77.64,
        "dropoff_address": "B", "dropoff_lat": 12.93, "dropoff_lng": 77.62,
        "vehicle_type": "helicopter",
    }, headers=auth("passenger"))
    assert res.status_code == 422


def test_on_demand_ride_lifecycle():
    passenger_headers = auth("passenger")
    driver_headers = auth("driver")
    duty_res = client.patch(
        "/api/v1/drivers/duty",
        json={"is_online": True},
        headers=driver_headers,
    )
    assert duty_res.status_code == 200

    res = client.post("/api/v1/rides/request", json={
        "pickup_address": "Indiranagar 100ft Road",
        "pickup_lat": 12.9784,
        "pickup_lng": 77.6408,
        "dropoff_address": "Koramangala 4th Block",
        "dropoff_lat": 12.9352,
        "dropoff_lng": 77.6245,
        "vehicle_type": "bike",
    }, headers=passenger_headers)
    assert res.status_code == 200
    ride = res.json()
    assert "ride_code" in ride
    assert "otp_code" not in ride  # OTP must not be leaked to passenger
    assert ride["vehicle_type"] == "bike"
    assert ride["status"] == "searching"
    assert ride["driver_id"] is None

    board = client.get("/api/v1/rides/driver/board", headers=driver_headers)
    assert board.status_code == 200
    assert ride["id"] in [offer["id"] for offer in board.json()["offers"]]

    declined = client.post(
        f"/api/v1/rides/{ride['id']}/decline",
        headers=driver_headers,
    )
    assert declined.status_code == 200
    board = client.get("/api/v1/rides/driver/board", headers=driver_headers)
    assert board.status_code == 200
    assert ride["id"] not in [offer["id"] for offer in board.json()["offers"]]

    retry = client.post("/api/v1/rides/request", json={
        "pickup_address": "Indiranagar 100ft Road",
        "pickup_lat": 12.9784,
        "pickup_lng": 77.6408,
        "dropoff_address": "Koramangala 4th Block",
        "dropoff_lat": 12.9352,
        "dropoff_lng": 77.6245,
        "vehicle_type": "bike",
    }, headers=passenger_headers)
    assert retry.status_code == 200
    ride = retry.json()
    assert ride["status"] == "searching"

    board = client.get("/api/v1/rides/driver/board", headers=driver_headers)
    assert board.status_code == 200
    assert ride["id"] in [offer["id"] for offer in board.json()["offers"]]

    unauthorized_accept = client.post(
        f"/api/v1/rides/{ride['id']}/accept",
        headers=passenger_headers,
    )
    assert unauthorized_accept.status_code == 403

    passenger_token = passenger_headers["Authorization"].split(" ", 1)[1]
    with client.websocket_connect(
        f"/ws/rides/{ride['id']}",
        subprotocols=["gohop-auth", passenger_token],
    ) as passenger_socket:
        assert passenger_socket.receive_json() == {"type": "ride_state", "status": "searching"}
        accepted = client.post(
            f"/api/v1/rides/{ride['id']}/accept",
            headers=driver_headers,
        )
        assert accepted.status_code == 200
        assert accepted.json()["status"] == "accepted"
        assert accepted.json()["counterpart"]["name"] == "Aarav Sharma"
        assert passenger_socket.receive_json() == {"type": "ride_accepted"}

    confirmed = client.get(f"/api/v1/rides/{ride['id']}", headers=passenger_headers)
    assert confirmed.status_code == 200
    assert confirmed.json()["counterpart"]["name"] == "Vikram Singh"
    assert confirmed.json()["counterpart"]["phone"] == "+919811122334"

    board = client.get("/api/v1/rides/driver/board", headers=driver_headers)
    assert board.status_code == 200
    assert board.json()["active_ride"]["id"] == ride["id"]
    assert board.json()["active_ride"]["counterpart"]["name"] == "Aarav Sharma"

    driver_token = driver_headers["Authorization"].removeprefix("Bearer ")
    with client.websocket_connect(
        f"/ws/rides/{ride['id']}",
        subprotocols=["gohop-auth", driver_token],
    ) as ride_socket:
        assert ride_socket.receive_json() == {"type": "ride_state", "status": "accepted"}
        sent = client.post(
            f"/api/v1/rides/{ride['id']}/messages",
            json={"message_text": "I'm waiting at the main entrance."},
            headers=passenger_headers,
        )
        assert sent.status_code == 200
        message_event = ride_socket.receive_json()
        assert message_event["type"] == "new_message"
        assert message_event["message"]["id"] == sent.json()["id"]
        assert message_event["message"]["message_text"] == "I'm waiting at the main entrance."

    messages = client.get(
        f"/api/v1/rides/{ride['id']}/messages",
        headers=driver_headers,
    )
    assert messages.status_code == 200
    assert messages.json()[0]["message_text"] == "I'm waiting at the main entrance."

    unauthorized_messages = client.get(
        f"/api/v1/rides/{ride['id']}/messages",
        headers=auth("admin"),
    )
    assert unauthorized_messages.status_code == 403


def test_ride_websocket_requires_authentication():
    with pytest.raises(WebSocketDisconnect):
        with client.websocket_connect("/ws/rides/unknown"):
            pass


def test_driver_radar_requires_driver_role():
    passenger_token = get_demo_token("passenger")
    with pytest.raises(WebSocketDisconnect):
        with client.websocket_connect(
            "/ws/driver/radar",
            subprotocols=["gohop-auth", passenger_token],
        ):
            pass


def test_online_driver_radar_receives_new_ride_requests():
    driver_headers = auth("driver")
    duty = client.patch(
        "/api/v1/drivers/duty",
        json={"is_online": True},
        headers=driver_headers,
    )
    assert duty.status_code == 200
    driver_token = driver_headers["Authorization"].split(" ", 1)[1]

    with client.websocket_connect(
        "/ws/driver/radar",
        subprotocols=["gohop-auth", driver_token],
    ) as radar_socket:
        assert radar_socket.receive_json() == {"type": "ready"}
        request = client.post(
            "/api/v1/rides/request",
            json={
                "pickup_address": "Pickup",
                "pickup_lat": 12.97,
                "pickup_lng": 77.64,
                "dropoff_address": "Destination",
                "dropoff_lat": 12.93,
                "dropoff_lng": 77.62,
                "vehicle_type": "bike",
            },
            headers=auth("passenger"),
        )
        assert request.status_code == 200
        event = radar_socket.receive_json()
        assert event["type"] == "new_ride_request"
        assert event["offer"]["id"] == request.json()["id"]


def test_cancel_ride_requires_auth():
    res = client.post("/api/v1/rides/fake-id/cancel")
    assert res.status_code == 401


def test_driver_duty_requires_auth():
    res = client.patch("/api/v1/drivers/duty", json={"is_online": True, "lat": 12.93, "lng": 77.62})
    assert res.status_code == 401


def test_driver_duty_and_earnings():
    headers = auth("driver")
    duty_res = client.patch("/api/v1/drivers/duty", json={"is_online": True, "lat": 12.93, "lng": 77.62}, headers=headers)
    assert duty_res.status_code == 200
    assert duty_res.json()["is_online"] is True

    earn_res = client.get("/api/v1/drivers/earnings", headers=headers)
    assert earn_res.status_code == 200
    earnings = earn_res.json()
    assert "available_balance" in earnings
    assert len(earnings["chart_data"]) == 7


def test_wallet_balance_requires_auth():
    res = client.get("/api/v1/wallet/balance")
    assert res.status_code == 401


def test_wallet_balance():
    res = client.get("/api/v1/wallet/balance", headers=auth("passenger"))
    assert res.status_code == 200
    assert res.json()["currency"] == "INR"


def test_admin_overview_requires_auth():
    res = client.get("/api/v1/admin/overview")
    assert res.status_code == 401


def test_admin_overview_requires_admin_role():
    res = client.get("/api/v1/admin/overview", headers=auth("passenger"))
    assert res.status_code == 403


def test_admin_overview():
    res = client.get("/api/v1/admin/overview", headers=auth("admin"))
    assert res.status_code == 200
    data = res.json()
    assert "active_rides_now" in data
    assert "completed_today" in data
    assert "active_drivers" in data
    assert "gross_revenue_today" in data


def test_carpool_search_no_auth_required():
    res = client.get("/api/v1/carpools/search?from_city=Bengaluru&to_city=Mysuru")
    assert res.status_code == 200
    assert isinstance(res.json(), list)


def test_carpool_publish_requires_approved_driver():
    # Passenger cannot publish
    res = client.post("/api/v1/carpools/publish", json={
        "origin_city": "Bengaluru", "origin_address": "Majestic",
        "destination_city": "Mysuru", "destination_address": "Bus Stand",
        "departure_time": "2099-01-01T10:00:00Z",
        "total_seats": 3, "price_per_seat": 350.0,
    }, headers=auth("passenger"))
    assert res.status_code == 403


def test_carpool_publish_past_departure():
    res = client.post("/api/v1/carpools/publish", json={
        "origin_city": "Bengaluru", "origin_address": "Majestic",
        "destination_city": "Mysuru", "destination_address": "Bus Stand",
        "departure_time": "2000-01-01T10:00:00Z",
        "total_seats": 3, "price_per_seat": 350.0,
    }, headers=auth("driver"))
    assert res.status_code == 422
