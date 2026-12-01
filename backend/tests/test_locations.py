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
