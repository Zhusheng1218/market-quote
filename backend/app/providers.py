import json
from datetime import date, timedelta
from decimal import Decimal
from pathlib import Path
from typing import Annotated, Literal, Protocol

from pydantic import AwareDatetime, BaseModel, Field, TypeAdapter, model_validator

from .schemas import Exchange

FIXTURES = Path(__file__).parent / "fixtures" / "quotes.json"
Price = Annotated[Decimal, Field(gt=0, decimal_places=2)]


class ClosingPrice(BaseModel):
    date: date
    close: Price


class QuoteSnapshot(BaseModel):
    code: str = Field(pattern=r"^[0-9]{6}$")
    exchange: Exchange
    name: str = Field(min_length=1)
    currency: Literal["CNY"]
    source: str = Field(min_length=1)
    as_of: AwareDatetime
    open: Price
    high: Price
    low: Price
    volume_shares: int = Field(ge=0)
    turnover_cny: Decimal = Field(ge=0, decimal_places=2)
    history: tuple[ClosingPrice, ...] = Field(min_length=30, max_length=30)

    @property
    def symbol(self) -> str:
        return f"{self.exchange}:{self.code}"

    @model_validator(mode="after")
    def validate_snapshot(self) -> "QuoteSnapshot":
        days = [point.date for point in self.history]
        if days != sorted(set(days)):
            raise ValueError("History dates must be unique and ascending.")
        if self.as_of.utcoffset() != timedelta(hours=8) or self.as_of.date() != days[-1]:
            raise ValueError("Snapshot time must be on the final history date in UTC+08:00.")
        if not self.low <= min(self.open, self.history[-1].close) <= max(
            self.open, self.history[-1].close
        ) <= self.high:
            raise ValueError("The open and close must be within the day's range.")
        return self


class QuoteProvider(Protocol):
    """Resolve a normalized bare code or exchange-prefixed symbol."""

    def find(self, symbol: str) -> QuoteSnapshot | None: ...


class MockQuoteProvider:
    def __init__(self, path: Path = FIXTURES):
        with path.open(encoding="utf-8") as stream:
            snapshots = TypeAdapter(list[QuoteSnapshot]).validate_python(
                json.load(stream, parse_float=Decimal)
            )

        self._symbols: dict[str, QuoteSnapshot] = {}
        for snapshot in snapshots:
            if snapshot.source != "MOCK" or snapshot.code in self._symbols:
                raise ValueError(f"Duplicate or non-Mock fixture: {snapshot.symbol}")
            self._symbols[snapshot.symbol] = snapshot
            self._symbols[snapshot.code] = snapshot

    def find(self, symbol: str) -> QuoteSnapshot | None:
        return self._symbols.get(symbol)
