import os
from pathlib import Path
import psycopg
from psycopg.rows import dict_row
from dotenv import load_dotenv

# Keep the database URL in backend/.env, not in GitHub.
load_dotenv(Path(__file__).with_name(".env"))


def get_db_connection():
    """Open a connection to the shared Supabase PostgreSQL database."""
    url = os.getenv("DATABASE_URL")
    if not url:
        raise ValueError("DATABASE_URL is missing from backend/.env")
    return psycopg.connect(url, row_factory=dict_row, sslmode="require", connect_timeout=8)
