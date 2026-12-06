import json
import os
import urllib.request


def main() -> None:
    puerto = os.environ.get("PORT", "7860")
    url = f"http://127.0.0.1:{puerto}/api/health"
    try:
        with urllib.request.urlopen(url, timeout=2) as resp:
            if resp.status != 200:
                raise SystemExit(1)
            datos = json.loads(resp.read().decode("utf-8"))
    except SystemExit:
        raise
    except Exception as exc:
        raise SystemExit(1) from exc
    if datos.get("ok") is not True:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
