import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .providers import MockQuoteProvider, QuoteProvider
from .quote import normalize_symbol, to_response
from .schemas import ErrorCode, ErrorDetail, ErrorResponse, QuoteResponse

logger = logging.getLogger(__name__)
LOCAL_ORIGINS = "http://127.0.0.1:5173,http://localhost:5173"


def error_response(status: int, code: ErrorCode, message: str) -> JSONResponse:
    body = ErrorResponse(error=ErrorDetail(code=code, message=message))
    return JSONResponse(status_code=status, content=body.model_dump())


def create_app(
    provider: QuoteProvider | None = None, cors_origins: list[str] | None = None
) -> FastAPI:
    @asynccontextmanager
    async def lifespan(app: FastAPI):
        app.state.quote_provider = provider if provider is not None else MockQuoteProvider()
        yield

    api = FastAPI(
        title="行情台 API",
        version="1.0.0",
        description="沪深 A 股行情查询。当前数据源为固定的模拟行情。",
        lifespan=lifespan,
    )
    if cors_origins is None:
        raw_origins = os.getenv("CORS_ORIGINS", LOCAL_ORIGINS)
        cors_origins = [origin.strip() for origin in raw_origins.split(",") if origin.strip()]
    api.add_middleware(
        CORSMiddleware,
        allow_origins=cors_origins,
        allow_methods=["GET"],
        allow_headers=["Accept"],
        allow_credentials=False,
    )

    @api.get("/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    @api.get(
        "/api/v1/quote",
        response_model=QuoteResponse,
        responses={
            400: {"model": ErrorResponse, "description": "股票代码缺失或格式不正确"},
            404: {"model": ErrorResponse, "description": "未找到匹配标的"},
            500: {"model": ErrorResponse, "description": "行情服务暂不可用"},
        },
        openapi_extra={
            "parameters": [
                {
                    "name": "symbol",
                    "in": "query",
                    "required": True,
                    "schema": {"type": "string"},
                    "example": "600519",
                    "description": "六位股票代码，可带 SSE: 或 SZSE: 前缀",
                }
            ]
        },
    )
    def get_quote(request: Request):
        symbol = normalize_symbol(request.query_params.get("symbol", ""))
        if symbol is None:
            return error_response(400, "INVALID_SYMBOL", "请输入有效的六位股票代码")

        try:
            source: QuoteProvider = request.app.state.quote_provider
            snapshot = source.find(symbol)
            if snapshot is None:
                return error_response(404, "SYMBOL_NOT_FOUND", "暂未收录该代码")
            return to_response(snapshot)
        except Exception:
            logger.exception("Quote provider failed for %s", symbol)
            return error_response(500, "QUOTE_UNAVAILABLE", "暂时无法获取行情")

    return api


app = create_app()
