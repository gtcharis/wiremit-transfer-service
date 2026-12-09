
import os
import subprocess
import sys

from app.seed import seed_database


def main():
    print("Applying database migrations...")

    subprocess.run(
        ["alembic", "upgrade", "head"],
        check=True,
    )

    print("Checking development seed data...")
    seed_database()

    print("Starting Wiremit Transfer Service...")

    os.execvp(
        "uvicorn",
        [
            "uvicorn",
            "app.main:app",
            "--host",
            "0.0.0.0",
            "--port",
            "8000",
            "--reload",
            "--reload-dir", "app"
        ],
    )


if __name__ == "__main__":
    try:
        main()
    except subprocess.CalledProcessError as error:
        print(f"Startup failed: {error}", file=sys.stderr)
        sys.exit(error.returncode)
    except Exception as error:
        print(f"Startup failed: {error}", file=sys.stderr)
        sys.exit(1)
