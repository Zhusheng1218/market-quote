from datetime import date
from typing import Literal

from pydantic import AwareDatetime, BaseModel

Exchange = Literal["SSE", "SZSE"]
ErrorCode = Literal["INVALID_SYMBOL", "SYMBOL_NOT_FOUND", "QUOTE_UNAVAILABLE"]


class QuoteValues(BaseModel):
    price: float
    change: float
    changePct: float
    open: float
    previousClose: float
    high: float
    low: float
    volumeShares: int
    turnoverCny: float


class HistoryPoint(BaseModel):
    date: date
    close: float


class QuoteResponse(BaseModel):
    symbol: str
    code: str
    exchange: Exchange
    name: str
    currency: Literal["CNY"]
    source: str
    asOf: AwareDatetime
    quote: QuoteValues
    history: list[HistoryPoint]


class ErrorDetail(BaseModel):
    code: ErrorCode
    message: str


class ErrorResponse(BaseModel):
    error: ErrorDetail
