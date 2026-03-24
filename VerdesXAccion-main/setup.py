import os
import re
import pyodbc
from passlib.context import CryptContext
from dotenv import load_dotenv

load_dotenv()

HOST     = os.getenv("DB_HOST",     "localhost")
PORT     = os.getenv("DB_PORT",     "1433")
USER     = os.getenv("DB_USER",     "sa")
PASSWORD = os.getenv("DB_PASSWORD", "")
DBNAME   = os.getenv("DB_NAME",     "areas_verdes")
DRIVER   = os.getenv("DB_DRIVER",   "ODBC Driver 17 for SQL Server")

pwd = CryptContext(schemes=["bcrypt"], deprecated="auto")


def get_conn(database: str = "master") -> pyodbc.Connection:
    conn_str = (
        f"DRIVER={{{DRIVER}}};"
        f"SERVER={HOST};"
        f"DATABASE={database};"
        f"UID={USER};"
        f"PWD={PASSWORD};"
        "Encrypt=yes;"
        "TrustServerCertificate=yes;"
        "Connection Timeout=30;"
    )
    conn = pyodbc.connect(conn_str, autocommit=True)
    conn.setdecoding(pyodbc.SQL_CHAR,  encoding="utf-8")
    conn.setdecoding(pyodbc.SQL_WCHAR, encoding="utf-8")
    conn.setencoding(encoding="utf-8")
    return conn


def run():
    # ------------------------------------------------------------------
    #  1. Crear la base de datos si no existe
    # ------------------------------------------------------------------
    conn   = get_conn("master")
    cursor = conn.cursor()
    cursor.execute(f"""
        IF NOT EXISTS (SELECT name FROM sys.databases WHERE name = '{DBNAME}')
        BEGIN
            CREATE DATABASE {DBNAME}
            COLLATE Latin1_General_100_CI_AI_SC_UTF8
        END
    """)
    cursor.close()
    conn.close()
    print("✅ Base de datos lista")

    # ------------------------------------------------------------------
    #  2. Ejecutar el schema (areas_verdes_sqlserver.sql)
    #     Se divide por GO — cada bloque es un lote completo
    # ------------------------------------------------------------------
    conn   = get_conn(DBNAME)
    cursor = conn.cursor()

    sql_file = os.path.join(os.path.dirname(os.path.abspath(__file__)), "areas_verdes_sqlserver.sql")
    with open(sql_file, encoding="utf-8") as f:
        raw = f.read()

    # Dividir por GO al inicio de línea
    batches = re.split(r"^\s*GO\s*$", raw, flags=re.MULTILINE)

    for batch in batches:
        stmt = batch.strip()
        upper = stmt.upper()
        if (
            stmt
            and not stmt.startswith("--")
            and not upper.startswith("CREATE DATABASE")
            and not upper.startswith("USE ")
        ):
            try:
                cursor.execute(stmt)
            except pyodbc.Error as e:
                code = e.args[0] if e.args else ""
                if code != "42S01":
                    print(f"  ⚠️  {e}")

    print("✅ Tablas listas")

    # ------------------------------------------------------------------
    #  3. Usuarios de prueba
    # ------------------------------------------------------------------
    usuarios = [
        dict(nombre="Carlos Pérez",          correo="ciudadano@test.com", rol="ciudadano",     estado="activo",
             telefono="3001234567",           localidad="Usaquén"),
        dict(nombre="Fundación Verde Bogotá", correo="convenio@test.com",  rol="convenio",      estado="activo",
             nit="900123456-1", razon_social="Fundación Verde Bogotá",
             cargo="Director Ambiental",      correo_corporativo="dir@verdebogota.org"),
        dict(nombre="Administrador",          correo="admin@test.com",     rol="administrador", estado="activo"),
    ]

    for u in usuarios:
        cursor.execute("SELECT id FROM usuarios WHERE correo = ?", u["correo"])
        if cursor.fetchone():
            print(f"  ⏭️  Ya existe: {u['correo']}")
            continue

        h = pwd.hash("1234")

        if u["rol"] == "ciudadano":
            cursor.execute(
                """INSERT INTO usuarios
                   (nombre, correo, password, rol, estado, telefono, localidad, acepta_terminos)
                   VALUES (?, ?, ?, ?, ?, ?, ?, 1)""",
                u["nombre"], u["correo"], h, u["rol"], u["estado"],
                u.get("telefono"), u.get("localidad"),
            )
        elif u["rol"] == "convenio":
            cursor.execute(
                """INSERT INTO usuarios
                   (nombre, correo, password, rol, estado,
                    nit, razon_social, cargo, correo_corporativo, acepta_terminos)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)""",
                u["nombre"], u["correo"], h, u["rol"], u["estado"],
                u["nit"], u["razon_social"], u["cargo"], u["correo_corporativo"],
            )
        else:
            cursor.execute(
                """INSERT INTO usuarios
                   (nombre, correo, password, rol, estado, acepta_terminos)
                   VALUES (?, ?, ?, ?, ?, 1)""",
                u["nombre"], u["correo"], h, u["rol"], u["estado"],
            )

        print(f"  ✅ {u['correo']} ({u['rol']})")

    # ------------------------------------------------------------------
    #  4. Localidades
    # ------------------------------------------------------------------
    for lid, nombre, desc in [
        (1, "Usaquén",   "Localidad norte de Bogotá."),
        (2, "Chapinero", "Localidad céntrica de Bogotá."),
    ]:
        cursor.execute("SELECT id FROM localidades WHERE id = ?", lid)
        if not cursor.fetchone():
            cursor.execute("SET IDENTITY_INSERT localidades ON")
            cursor.execute(
                "INSERT INTO localidades (id, nombre, descripcion) VALUES (?, ?, ?)",
                lid, nombre, desc,
            )
            cursor.execute("SET IDENTITY_INSERT localidades OFF")
            print(f"  ✅ Localidad: {nombre}")

    # ------------------------------------------------------------------
    #  5. Parques
    # ------------------------------------------------------------------
    cursor.execute("SELECT id FROM usuarios WHERE correo = ?", "convenio@test.com")
    row = cursor.fetchone()
    cid = row[0] if row else None

    for pid, loc, nombre, desc, dir_, lat, lng in [
        (1, 1, "Parque El Virrey", "Parque lineal en la Calle 88.", "Calle 88 #15-10", 4.6760, -74.0524),
        (2, 2, "Parque El Lago",   "Parque con lago artificial.",   "Calle 63 #24-40", 4.6500, -74.0650),
    ]:
        cursor.execute("SELECT id FROM parques WHERE id = ?", pid)
        if not cursor.fetchone():
            cursor.execute("SET IDENTITY_INSERT parques ON")
            cursor.execute(
                """INSERT INTO parques
                   (id, localidad_id, convenio_id, nombre, descripcion, direccion, latitud, longitud)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
                pid, loc, cid, nombre, desc, dir_, lat, lng,
            )
            cursor.execute("SET IDENTITY_INSERT parques OFF")
            print(f"  ✅ Parque: {nombre}")

    cursor.close()
    conn.close()

    print("\n✅ Listo. Arranca con: uvicorn main:app --reload --port 8000")
    print("Usuarios de prueba (pass: 1234): ciudadano@test.com | convenio@test.com | admin@test.com")


if __name__ == "__main__":
    run()
