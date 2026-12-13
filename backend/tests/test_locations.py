from fastapi.testclient import TestClient
from pydantic import SecretStr

from app.api.v1.endpoints import locations
from app.main import app

client = TestClient(app)


def _auth_headers() -> dict[str, str]:
    response = client.post("/api/v1/auth/demo-login", json={"role": "passenger"})
    assert response.status_code == 200
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def test_geocode_uses_osm_when_google_key_missing(monkeypatch):
    monkeypatch.setattr(locations.settings, "GOOGLE_MAPS_API_KEY", SecretStr(""))

    class FakePhotonResponse:
        def raise_for_status(self):
            return None

        def json(self):
            return {
                "features": [
                    {
                        "geometry": {"coordinates": [80.648, 16.5062]},
                        "properties": {
                            "name": "Benz Circle",
                            "city": "Vijayawada",
                            "state": "Andhra Pradesh",
                        },
                    }
                ]
            }

    class FakeClient:
        async def __aenter__(self):
            return self

        async def __aexit__(self, exc_type, exc_value, traceback):
            return None

        async def get(self, url, params, headers=None):
            assert url == locations.PHOTON_SEARCH_URL
            assert params["q"] == "Benz Circle, Vijayawada"
            return FakePhotonResponse()

    monkeypatch.setattr(locations.httpx, "AsyncClient", lambda timeout: FakeClient())

    response = client.post(
        "/api/v1/locations/geocode",
        json={"address": "Benz Circle, Vijayawada"},
        headers=_auth_headers(),
    )

    assert response.status_code == 200
    assert response.json() == {
        "address": "Benz Circle, Vijayawada, Andhra Pradesh",
        "lat": 16.5062,
        "lng": 80.648,
        "city": "Vijayawada",
    }


def test_geocode_returns_provider_location_without_exposing_key(monkeypatch):
    api_key = "test-google-api-key"
    monkeypatch.setattr(locations.settings, "GOOGLE_MAPS_API_KEY", SecretStr(api_key))

    class FakeResponse:
        def raise_for_status(self):
            return None

        def json(self):
            return {
                "status": "OK",
                "results": [
                    {
                        "formatted_address": "Central Station, Example City",
                        "geometry": {"location": {"lat": 12.5, "lng": 77.5}},
                        "address_components": [
                            {"long_name": "Example City", "types": ["locality", "political"]}
                        ],
                    }
                ],
            }

    class FakeClient:
        async def __aenter__(self):
            return self

        async def __aexit__(self, exc_type, exc_value, traceback):
            return None

        async def get(self, url, params):
            assert url == locations.GOOGLE_GEOCODING_URL
            assert params["key"] == api_key
            assert params["address"] == "Central Station"
            return FakeResponse()

    monkeypatch.setattr(locations.httpx, "AsyncClient", lambda timeout: FakeClient())

    response = client.post(
        "/api/v1/locations/geocode",
        json={"address": "Central Station"},
        headers=_auth_headers(),
    )

    assert response.status_code == 200
    assert response.json() == {
        "address": "Central Station, Example City",
        "lat": 12.5,
        "lng": 77.5,
        "city": "Example City",
    }
    assert api_key not in response.text


def test_geocode_reports_unmatched_address(monkeypatch):
    monkeypatch.setattr(locations.settings, "GOOGLE_MAPS_API_KEY", SecretStr("test-key"))

    class FakeResponse:
        def raise_for_status(self):
            return None

        def json(self):
            return {"status": "ZERO_RESULTS", "results": []}

    class FakeClient:
        async def __aenter__(self):
            return self

        async def __aexit__(self, exc_type, exc_value, traceback):
            return None

        async def get(self, url, params):
            return FakeResponse()

    monkeypatch.setattr(locations.httpx, "AsyncClient", lambda timeout: FakeClient())

    response = client.post(
        "/api/v1/locations/geocode",
        json={"address": "Unknown address"},
        headers=_auth_headers(),
    )

    assert response.status_code == 404
    assert response.json()["detail"] == "Google Maps could not find that address."


def test_reverse_geocode_uses_nominatim_osm(monkeypatch):
    monkeypatch.setattr(locations.settings, "GOOGLE_MAPS_API_KEY", SecretStr(""))

    class FakeNominatimResponse:
        def raise_for_status(self):
            return None

        def json(self):
            return {
                "display_name": "Indiranagar 100 Feet Road, Bengaluru, Karnataka, India",
                "address": {
                    "city": "Bengaluru",
                    "postcode": "560038",
                },
            }

    class FakeClient:
        async def __aenter__(self):
            return self

        async def __aexit__(self, exc_type, exc_value, traceback):
            return None

        async def get(self, url, params, headers=None):
            assert url == locations.NOMINATIM_REVERSE_URL
            assert params["lat"] == 12.9784
            assert params["lon"] == 77.6408
            return FakeNominatimResponse()

    monkeypatch.setattr(locations.httpx, "AsyncClient", lambda timeout: FakeClient())

    response = client.get(
        "/api/v1/locations/reverse",
        params={"lat": 12.9784, "lng": 77.6408},
        headers=_auth_headers(),
    )

    assert response.status_code == 200
    assert response.json() == {
        "address": "Indiranagar 100 Feet Road, Bengaluru, Karnataka, India",
        "lat": 12.9784,
        "lng": 77.6408,
        "city": "Bengaluru",
        "postal_code": "560038",
    }


def test_directions_uses_osrm_and_formats_steps(monkeypatch):
    monkeypatch.setattr(locations.settings, "GOOGLE_MAPS_API_KEY", SecretStr(""))

    class FakeOsrmResponse:
        def raise_for_status(self):
            return None

        def json(self):
            return {
                "code": "Ok",
                "routes": [
                    {
                        "distance": 4250,
                        "duration": 600,
                        "geometry": {
                            "coordinates": [
                                [77.6408, 12.9784],
                                [77.6200, 12.9600],
                                [77.6101, 12.9352],
                            ]
                        },
                        "legs": [
                            {
                                "steps": [
                                    {
                                        "distance": 1200,
                                        "duration": 180,
                                        "name": "100 Feet Road",
                                        "maneuver": {"type": "depart", "modifier": "south"},
                                    },
                                    {
                                        "distance": 3050,
                                        "duration": 420,
                                        "name": "Inner Ring Road",
                                        "maneuver": {"type": "turn", "modifier": "right"},
                                    },
                                ]
                            }
                        ],
                    }
                ],
            }

    class FakeClient:
        async def __aenter__(self):
            return self

        async def __aexit__(self, exc_type, exc_value, traceback):
            return None

        async def get(self, url, params, headers=None):
            assert url.startswith(locations.OSRM_ROUTE_URL)
            return FakeOsrmResponse()

    monkeypatch.setattr(locations.httpx, "AsyncClient", lambda timeout: FakeClient())

    response = client.post(
        "/api/v1/locations/directions",
        json={
            "origin": {"lat": 12.9784, "lng": 77.6408},
            "destination": {"lat": 12.9352, "lng": 77.6101},
            "mode": "bike",
        },
        headers=_auth_headers(),
    )

    assert response.status_code == 200
    body = response.json()
    assert body["provider"] == "osrm"
    assert body["distance_km"] == 4.25
    assert body["duration_min"] == 9  # 600s * 0.85 = 510s -> 9 min for bike
    assert body["polyline"] == [
        [12.9784, 77.6408],
        [12.9600, 77.6200],
        [12.9352, 77.6101],
    ]
    assert body["steps"][0]["instruction"] == "Head south onto 100 Feet Road"
    assert body["steps"][1]["instruction"] == "Turn right onto Inner Ring Road"


def test_autocomplete_passes_proximity_bias(monkeypatch):
    captured_params = {}

    class FakePhotonResponse:
        def raise_for_status(self):
            return None

        def json(self):
            return {"features": []}

    class FakeClient:
        async def __aenter__(self):
            return self

        async def __aexit__(self, exc_type, exc_value, traceback):
            return None

        async def get(self, url, params, headers=None):
            captured_params.update(params)
            return FakePhotonResponse()

    monkeypatch.setattr(locations.httpx, "AsyncClient", lambda timeout: FakeClient())

    response = client.get(
        "/api/v1/locations/autocomplete",
        params={"q": "Metro", "lat": 12.9716, "lng": 77.5946},
        headers=_auth_headers(),
    )

    assert response.status_code == 200
    assert captured_params["lat"] == 12.9716
    assert captured_params["lon"] == 77.5946
