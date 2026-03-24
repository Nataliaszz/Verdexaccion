import os
import pyodbc
from dotenv import load_dotenv

load_dotenv()


class Database:
    _instance = None
    _conn     = None

    HOST     = os.getenv("DB_HOST",     "localhost")
    PORT     = os.getenv("DB_PORT",     "1433")
    USER     = os.getenv("DB_USER",     "sa")
    PASSWORD = os.getenv("DB_PASSWORD", "7007")
    DBNAME   = os.getenv("DB_NAME",     "areas_verdes")
    DRIVER   = os.getenv("DB_DRIVER",   "ODBC Driver 17 for SQL Server")

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
            cls._instance._connect()
        return cls._instance

    @property
    def _connection_string(self) -> str:
        return (
            f"DRIVER={{{self.DRIVER}}};"
            f"SERVER={self.HOST};"
            f"DATABASE={self.DBNAME};"
            f"UID={self.USER};"
            f"PWD={self.PASSWORD};"
            "Encrypt=yes;"
            "TrustServerCertificate=yes;"
            "Connection Timeout=30;"
        )

    def _connect(self):
        self._conn = pyodbc.connect(
            self._connection_string,
            autocommit=True,
        )

    def _is_connected(self) -> bool:
        try:
            self._conn.cursor().execute("SELECT 1")
            return True
        except Exception:
            return False

    def get_connection(self) -> pyodbc.Connection:
        if self._conn is None or not self._is_connected():
            self._connect()
        return self._conn

    def get_cursor(self, dictionary: bool = True):
        conn = pyodbc.connect(self._connection_string, autocommit=True)
        raw_cursor = conn.cursor()
        return DictCursor(raw_cursor) if dictionary else raw_cursor


class DictCursor:
    def __init__(self, cursor: pyodbc.Cursor):
        self._cursor = cursor

    def __getattr__(self, name):
        return getattr(self._cursor, name)

    def _clean(self, value):
        """Decodifica bytes a str si es necesario."""
        if isinstance(value, bytes):
            for enc in ("utf-8", "latin-1", "cp1252"):
                try:
                    return value.decode(enc)
                except Exception:
                    continue
            return value.decode("utf-8", errors="replace")
        return value

    def _row_to_dict(self, row) -> dict:
        if row is None:
            return None
        cols = [desc[0] for desc in self._cursor.description]
        return {col: self._clean(val) for col, val in zip(cols, row)}

    def execute(self, query: str, params=None):
        if params is None:
            self._cursor.execute(query)
        else:
            self._cursor.execute(query, params)
        return self

    def fetchone(self):
        return self._row_to_dict(self._cursor.fetchone())

    def fetchall(self):
        return [self._row_to_dict(r) for r in self._cursor.fetchall()]

    def fetchmany(self, size: int):
        return [self._row_to_dict(r) for r in self._cursor.fetchmany(size)]

    def close(self):
        self._cursor.close()

    def __enter__(self):
        return self

    def __exit__(self, *args):
        self.close()


def get_db() -> Database:
    return Database()

