import re
import unicodedata
from decimal import Decimal, ROUND_HALF_UP

from .providers import QuoteSnapshot
from .schemas import HistoryPoint, QuoteResponse, QuoteValues

SYMBOL_PATTERN = re.compile(r"(?:(?:SSE|SZSE):)?[0-9]{6}")
CENT = Decimal("0.01")


def normalize_symbol(raw: str) -> str | None:
    symbol = unicodedata.normalize("NFKC", raw).strip().upper()
    return symbol if SYMBOL_PATTERN.fullmatch(symbol) else None


def to_response(snapshot: QuoteSnapshot) -> QuoteResponse:
    price = snapshot.history[-1].close
    previous_close = snapshot.history[-2].close
    change = price - previous_close
    change_pct = (change * 100 / previous_close).quantize(CENT, rounding=ROUND_HALF_UP)

    return QuoteResponse(
        symbol=snapshot.symbol,
        code=snapshot.code,
        exchange=snapshot.exchange,
        name=snapshot.name,
        currency=snapshot.currency,
        source=snapshot.source,
        asOf=snapshot.as_of,
        quote=QuoteValues(
            price=float(price),
            change=float(change),
            changePct=float(change_pct),
            open=float(snapshot.open),
            previousClose=float(previous_close),
            high=float(snapshot.high),
            low=float(snapshot.low),
            volumeShares=snapshot.volume_shares,
            turnoverCny=float(snapshot.turnover_cny),
        ),
        history=[
            HistoryPoint(date=point.date, close=float(point.close))
            for point in snapshot.history
        ],
    )
