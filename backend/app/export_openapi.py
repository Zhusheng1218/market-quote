import json
from pathlib import Path

from .main import app


def main() -> None:
    target = Path(__file__).resolve().parents[2] / "contracts" / "openapi.json"
    target.write_text(
        json.dumps(app.openapi(), ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )


if __name__ == "__main__":
    main()
