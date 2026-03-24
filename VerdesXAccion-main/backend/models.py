"""
backend/models.py — Modelos Pydantic

Define la forma y validación de los datos que llegan en cada
petición HTTP. FastAPI los usa automáticamente para:
  - Validar los campos antes de ejecutar el endpoint
  - Mostrar la documentación en /docs (Swagger)

Organización:
  - Enums:        valores permitidos en campos categóricos
  - Auth:         registro y login
  - Parques:      creación de parques
  - Voluntariados: publicación de voluntariados
"""

from pydantic import BaseModel, EmailStr
from typing import Optional
from enum import Enum


# ══════════════════════════════════════════════════════
# ENUMS
# ══════════════════════════════════════════════════════

class CategoriaReporte(str, Enum):
    """Tipo de problema que el ciudadano reporta en un parque."""
    basura          = "basura"
    vegetacion      = "vegetacion"
    infraestructura = "infraestructura"
    contaminacion   = "contaminacion"
    otro            = "otro"


class TipoIntervencion(str, Enum):
    """
    Tipo de solución sugerida en el reporte.
    Clasificación según Decreto 2981/2013.
    """
    limpieza_manual   = "limpieza_manual"
    limpieza_mecanica = "limpieza_mecanica"
    restauracion      = "restauracion"


class TipoActividad(str, Enum):
    """Tipo de actividad de un voluntariado (RF-14)."""
    limpieza_manual   = "limpieza_manual"
    limpieza_mecanica = "limpieza_mecanica"
    restauracion      = "restauracion"
    siembra           = "siembra"


# ══════════════════════════════════════════════════════
# AUTH
# ══════════════════════════════════════════════════════

class RegisterCiudadano(BaseModel):
    """
    Datos para registrar un ciudadano (RF-01).
    Edad mínima: 13 años (Ley 1098/2006).
    Requiere aceptar términos (Ley 1581/2012).
    """
    nombre:           str
    correo:           EmailStr
    password:         str
    telefono:         Optional[str]  = None
    fecha_nacimiento: Optional[str]  = None   # formato: YYYY-MM-DD
    localidad:        Optional[str]  = None
    acepta_terminos:  bool           = False


class RegisterConvenio(BaseModel):
    """
    Datos para registrar un convenio (RF-02).
    La cuenta queda en estado 'pendiente' hasta aprobación del admin.
    """
    nombre:             str
    correo:             EmailStr
    password:           str
    nit:                str
    razon_social:       str
    cargo:              str
    correo_corporativo: EmailStr
    acepta_terminos:    bool = False


class LoginRequest(BaseModel):
    """Credenciales de inicio de sesión (RF-03)."""
    correo:   EmailStr
    password: str


class TokenResponse(BaseModel):
    """Respuesta del login: JWT + datos básicos del usuario."""
    access_token: str
    token_type:   str = "bearer"
    rol:          str
    nombre:       str


# ══════════════════════════════════════════════════════
# PARQUES
# ══════════════════════════════════════════════════════

class ParqueCreate(BaseModel):
    """
    Datos para crear un parque (RF-07).
    Solo convenios autorizados pueden usarlo.
    latitud/longitud permiten detectar duplicados en radio ~100m.
    """
    localidad_id: int
    nombre:       str
    descripcion:  Optional[str]   = None
    direccion:    Optional[str]   = None
    latitud:      Optional[float] = None
    longitud:     Optional[float] = None
    tipo:         Optional[str]   = "parque_urbano"


# ══════════════════════════════════════════════════════
# VOLUNTARIADOS
# ══════════════════════════════════════════════════════

class VoluntariadoCreate(BaseModel):
    """
    Datos para publicar un voluntariado (RF-14).
    Se genera un token_enlace automático para compartir (RF-17).
    """
    parque_id:      int
    titulo:         str
    descripcion:    str
    fecha:          str    # YYYY-MM-DD
    hora:           str    # HH:MM
    duracion_horas: float
    cupos_total:    int
    edad_minima:    int           = 13
    tipo_actividad: TipoActividad