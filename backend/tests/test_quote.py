from decimal import Decimal, ROUND_HALF_UP

import pytest
from fastapi.testclient import TestClient

from app.main import create_app

ORIGIN = "https://course-demo.example"


@pytest.fixture()
def client():
    with TestClient(create_app(cors_origins=[ORIGIN])) as test_client:
        yield test_client


def test_health(client):
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


@pytest.mark.parametrize(
    ("query", "symbol", "name", "change_pct"),
    [
        ("600519", "SSE:600519", "贵州茅台", 0.85),
        ("000001", "SZSE:000001", "平安银行", -0.79),
        ("  szse:０００００１  ", "SZSE:000001", "平安银行", -0.79),
        ("300750", "SZSE:300750", "宁德时代", 0.0),
    ],
)
def test_quote_contract(client, query, symbol, name, change_pct):
    response = client.get("/api/v1/quote", params={"symbol": query})
    assert response.status_code == 200
    payload = response.json()
    assert payload["symbol"] == symbol
    assert payload["code"] == symbol.split(":")[1]
    assert payload["name"] == name
    assert payload["source"] == "MOCK"
    assert payload["currency"] == "CNY"
    assert payload["asOf"] == "2025-04-11T15:00:00+08:00"

    history = payload["history"]
    dates = [point["date"] for point in history]
    assert len(dates) == 30
    assert dates == sorted(set(dates))
    quote = payload["quote"]
    assert history[-1]["close"] == quote["price"]
    assert history[-2]["close"] == quote["previousClose"]
    assert isinstance(quote["volumeShares"], int)
    assert all(isinstance(value, (int, float)) for value in quote.values())
    assert quote["changePct"] == change_pct

    previous_close = Decimal(str(quote["previousClose"]))
    change = Decimal(str(quote["price"])) - previous_close
    assert Decimal(str(quote["change"])) == change
    assert Decimal(str(quote["changePct"])) == (change * 100 / previous_close).quantize(
        Decimal("0.01"), rounding=ROUND_HALF_UP
    )
    assert client.get("/api/v1/quote", params={"symbol": query}).json() == payload


@pytest.mark.parametrize(
    ("query", "status", "code"),
    [
        ("", 400, "INVALID_SYMBOL"),
        ("12ABC", 400, "INVALID_SYMBOL"),
        ("60 0519", 400, "INVALID_SYMBOL"),
        ("999999", 404, "SYMBOL_NOT_FOUND"),
        ("SSE:000001", 404, "SYMBOL_NOT_FOUND"),
    ],
)
def test_invalid_or_unknown_symbols(client, query, status, code):
    response = client.get("/api/v1/quote", params={"symbol": query})
    assert response.status_code == status
    assert response.json()["error"]["code"] == code


def test_missing_symbol_and_openapi_agree(client):
    response = client.get("/api/v1/quote")
    assert response.status_code == 400
    assert response.json()["error"]["code"] == "INVALID_SYMBOL"
    contract = client.get("/openapi.json").json()["paths"]["/api/v1/quote"]["get"]
    assert contract["parameters"][0]["required"] is True
    assert "422" not in contract["responses"]


def test_cors_allows_explicit_origins_on_success_and_error(client):
    for symbol in ("600519", "999999"):
        response = client.get(
            "/api/v1/quote", params={"symbol": symbol}, headers={"Origin": ORIGIN}
        )
        assert response.headers["access-control-allow-origin"] == ORIGIN
    response = client.get("/health", headers={"Origin": "https://other.example"})
    assert "access-control-allow-origin" not in response.headers


def test_provider_failure_preserves_contract_and_cors():
    class UnavailableProvider:
        def find(self, symbol):
            raise RuntimeError("test provider unavailable")

    app = create_app(provider=UnavailableProvider(), cors_origins=[ORIGIN])
    with TestClient(app) as client:
        response = client.get("/api/v1/quote?symbol=600519", headers={"Origin": ORIGIN})
    assert response.status_code == 500
    assert response.json()["error"]["code"] == "QUOTE_UNAVAILABLE"
    assert response.headers["access-control-allow-origin"] == ORIGIN
