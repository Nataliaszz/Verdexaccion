"""
backend/routes/auth.py — Endpoints de autenticación
"""

import os
from fastapi import APIRouter, HTTPException, Depends
from fastapi.security import OAuth2PasswordBearer
from passlib.context import CryptContext
from jose import JWTError, jwt
from datetime import datetime, timedelta, date
from dotenv import load_dotenv

from backend.database import get_db
from backend.models import (
    RegisterCiudadano, RegisterConvenio,
    LoginRequest, TokenResponse
)

load_dotenv()

router = APIRouter(prefix="/auth", tags=["Autenticación"])

SECRET_KEY         = os.getenv("SECRET_KEY", "clave_secreta_dev")
ALGORITHM          = "HS256"
TOKEN_EXPIRY_HOURS = 8

pwd_context   = CryptContext(schemes=["bcrypt"], deprecated="auto")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login")


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(plain: str, hashed: str) -> bool:
    return pwd_context.verify(plain, hashed)


def create_token(data: dict) -> str:
    payload = data.copy()
    payload["exp"] = datetime.utcnow() + timedelta(hours=TOKEN_EXPIRY_HOURS)
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)


def get_current_user(token: str = Depends(oauth2_scheme)) -> dict:
    try:
        return jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
    except JWTError:
        raise HTTPException(status_code=401, detail="Token inválido o expirado")


def require_role(role: str):
    def checker(user: dict = Depends(get_current_user)):
        if user.get("rol") != role:
            raise HTTPException(
                status_code=403,
                detail=f"Acceso denegado. Se requiere rol: {role}"
            )
        return user
    return checker


@router.post("/register/ciudadano", status_code=201)
def register_ciudadano(data: RegisterCiudadano):
    if not data.acepta_terminos:
        raise HTTPException(400, "Debes aceptar la política de privacidad")
    if len(data.password) < 6:
        raise HTTPException(400, "La contraseña debe tener al menos 6 caracteres")

    # Verificar edad mínima
    if data.fecha_nacimiento:
        from datetime import date as date_type
        nac = data.fecha_nacimiento if isinstance(data.fecha_nacimiento, date_type) \
              else date_type.fromisoformat(str(data.fecha_nacimiento))
        hoy  = date.today()
        edad = hoy.year - nac.year - (
            (hoy.month, hoy.day) < (nac.month, nac.day)
        )
        if edad < 18:
            raise HTTPException(400, "Debes ser mayor de 18 años para registrarte")
    db     = get_db()
    cursor = db.get_cursor()

    cursor.execute("SELECT id FROM usuarios WHERE correo = ?", (data.correo,))
    if cursor.fetchone():
        raise HTTPException(400, "Ya existe una cuenta con ese correo")

    cursor.execute("""
        INSERT INTO usuarios
            (nombre, correo, password, rol, estado,
             telefono, fecha_nacimiento, localidad, acepta_terminos)
        VALUES (?, ?, ?, 'ciudadano', 'activo', ?, ?, ?, 1)
    """, (data.nombre, data.correo, hash_password(data.password),
          data.telefono, data.fecha_nacimiento, data.localidad))
    cursor.close()
    return {"mensaje": "Cuenta creada. Ya puedes iniciar sesión."}


@router.post("/register/convenio", status_code=201)
def register_convenio(data: RegisterConvenio):
    if not data.acepta_terminos:
        raise HTTPException(400, "Debes aceptar la política de privacidad")
    if len(data.password) < 6:
        raise HTTPException(400, "La contraseña debe tener al menos 6 caracteres")

    db     = get_db()
    cursor = db.get_cursor()

    cursor.execute("SELECT id FROM usuarios WHERE correo = ?", (data.correo,))
    if cursor.fetchone():
        raise HTTPException(400, "Ya existe una cuenta con ese correo")

    cursor.execute("""
        INSERT INTO usuarios
            (nombre, correo, password, rol, estado,
             nit, razon_social, cargo, correo_corporativo, acepta_terminos)
        VALUES (?, ?, ?, 'convenio', 'pendiente', ?, ?, ?, ?, 1)
    """, (data.nombre, data.correo, hash_password(data.password),
          data.nit, data.razon_social, data.cargo, data.correo_corporativo))
    cursor.close()
    return {"mensaje": "Solicitud enviada. El administrador aprobará tu cuenta pronto."}


@router.post("/login", response_model=TokenResponse)
def login(data: LoginRequest):
    db     = get_db()
    cursor = db.get_cursor()
    cursor.execute(
        "SELECT id, nombre, password, rol, estado FROM usuarios WHERE correo = ?",
        (data.correo,)
    )
    user = cursor.fetchone()
    cursor.close()

    if not user or not verify_password(data.password, user["password"]):
        raise HTTPException(401, "Correo o contraseña incorrectos")

    if user["estado"] == "pendiente":
        raise HTTPException(403, "Tu cuenta está pendiente de aprobación por el administrador")

    if user["estado"] == "inactivo":
        raise HTTPException(403, "Tu cuenta ha sido desactivada. Contacta al administrador.")

    token = create_token({
        "sub":    str(user["id"]),
        "nombre": user["nombre"],
        "rol":    user["rol"]
    })
    return TokenResponse(access_token=token, rol=user["rol"], nombre=user["nombre"])


@router.get("/me")
def get_me(current_user: dict = Depends(get_current_user)):
    db     = get_db()
    cursor = db.get_cursor()
    cursor.execute("""
        SELECT id, nombre, correo, rol,
               telefono, localidad,
               razon_social, nit, correo_corporativo
        FROM usuarios WHERE id = ?
    """, (current_user["sub"],))
    user = cursor.fetchone()
    cursor.close()
    if not user:
        raise HTTPException(404, "Usuario no encontrado")
    return user
