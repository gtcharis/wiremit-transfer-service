
from pathlib import Path

from sqlalchemy import text

from app.database import engine


SEED_FILE = (
    Path(__file__).resolve().parent.parent
    / "database"
    / "seed.sql"
)


def seed_database():
    if not SEED_FILE.exists():
        raise FileNotFoundError(
            f"Seed file not found: {SEED_FILE}"
        )

    seed_sql = SEED_FILE.read_text(encoding="utf-8")

    # Remove full-line SQL comments before splitting statements.
    sql_without_comments = "\n".join(
        line
        for line in seed_sql.splitlines()
        if not line.lstrip().startswith("--")
    )

    statements = [
        statement.strip()
        for statement in sql_without_comments.split(";")
        if statement.strip()
    ]

    with engine.begin() as connection:
        customer_count = connection.execute(
            text("SELECT COUNT(*) FROM customers")
        ).scalar_one()

        if customer_count > 0:
            print(
                "Database already contains customers. "
                "Skipping seed data."
            )
            return

        for statement in statements:
            connection.exec_driver_sql(statement)

    print("Development seed data loaded successfully.")


if __name__ == "__main__":
    seed_database()
