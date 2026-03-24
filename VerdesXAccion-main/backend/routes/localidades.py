"""
backend/routes/localidades.py â€” Localidades y Parques

Rutas:
    GET  /localidades                   Lista localidades activas  (RF-05)
    GET  /localidades/{id}/parques      Parques de una localidad   (RF-06)
    GET  /parques/{id}                  Detalle de un parque
    POST /parques                       Crear parque (convenio)    (RF-07)
"""

from fastapi import APIRouter, HTTPException, Depends
from backend.database import get_db
from backend.models import ParqueCreate
from backend.routes.auth import get_current_user, require_role

router = APIRouter(tags=["Localidades y Parques"])


@router.get("/localidades")
def get_localidades(_: dict = Depends(get_current_user)):
    """
    RF-05: Retorna todas las localidades activas ordenadas por nombre.
    Requiere estar autenticado (cualquier rol).
    """
    db     = get_db()
    cursor = db.get_cursor()
    cursor.execute("""
        SELECT id, nombre, descripcion, imagen
        FROM localidades
        WHERE activa = 1
        ORDER BY nombre ASC
    """)
    result = cursor.fetchall()
    cursor.close()
    return result


@router.get("/localidades/{localidad_id}/parques")
def get_parques(localidad_id: int, _: dict = Depends(get_current_user)):
    """
    RF-06: Parques de una localidad con contadores para las viÃ±etas.

    Cada parque incluye:
      - reportes_activos:    reportes pendientes (badge naranja)
      - voluntariados_activos: voluntariados futuros disponibles
      - voluntariados_nuevos:  publicados en las Ãºltimas 48h (badge "Nuevo")
    """
    db     = get_db()
    cursor = db.get_cursor()
    cursor.execute("""
        SELECT
            p.id, p.nombre, p.descripcion, p.direccion,
            p.imagen, p.tipo, p.es_area_protegida,
            (SELECT COUNT(*) FROM reportes r
             WHERE r.parque_id = p.id
               AND r.estado = 'pendiente')                              AS reportes_activos,
            (SELECT COUNT(*) FROM voluntariados v
             WHERE v.parque_id = p.id
               AND v.estado = 'activo'
               AND v.fecha >= CAST(GETDATE() AS DATE))                                AS voluntariados_activos,
            (SELECT COUNT(*) FROM voluntariados v
             WHERE v.parque_id = p.id
               AND v.estado = 'activo'
               AND v.fecha >= CAST(GETDATE() AS DATE)
               AND v.created_at >= DATEADD(hour, -48, GETDATE()))  AS voluntariados_nuevos
        FROM parques p
        WHERE p.localidad_id = ?
          AND p.estado = 'activo'
        ORDER BY p.nombre ASC
    """, (localidad_id,))
    result = cursor.fetchall()
    cursor.close()
    return result


@router.get("/parques/{parque_id}")
def get_parque(parque_id: int, _: dict = Depends(get_current_user)):
    """
    Detalle completo de un parque, incluyendo nombre de su localidad.
    Lanza 404 si el parque no existe o estÃ¡ inactivo.
    """
    db     = get_db()
    cursor = db.get_cursor()
    cursor.execute("""
        SELECT p.*, l.nombre AS localidad_nombre
        FROM parques p
        JOIN localidades l ON p.localidad_id = l.id
        WHERE p.id = ? AND p.estado = 'activo'
    """, (parque_id,))
    parque = cursor.fetchone()
    cursor.close()
    if not parque:
        raise HTTPException(404, "Parque no encontrado")
    return parque


@router.post("/parques", status_code=201)
def crear_parque(
    data: ParqueCreate,
    current_user: dict = Depends(require_role("convenio"))
):
    """
    RF-07: Convenio agrega un nuevo parque a una localidad.

    Validaciones:
      - Detecta duplicados: rechaza si hay otro parque a menos de ~100m
        (diferencia de coordenadas < 0.0009Â° â‰ˆ 100m).
      - El parque queda asociado al convenio que lo creÃ³.
    """
    db     = get_db()
    cursor = db.get_cursor()

    # Verificar duplicado por proximidad geogrÃ¡fica
    if data.latitud and data.longitud:
        cursor.execute("""
            SELECT id, nombre FROM parques
            WHERE ABS(latitud  - ?) < 0.0009
              AND ABS(longitud - ?) < 0.0009
              AND estado = 'activo'
        """, (data.latitud, data.longitud))
        dup = cursor.fetchone()
        if dup:
            raise HTTPException(400, f"Ya existe '{dup['nombre']}' a menos de 100m")

    cursor.execute("""
        INSERT INTO parques
            (localidad_id, convenio_id, nombre, descripcion,
             direccion, latitud, longitud, tipo)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    """, (data.localidad_id, int(current_user["sub"]), data.nombre,
          data.descripcion, data.direccion,
          data.latitud, data.longitud, data.tipo))
    cursor.close()
    return {"mensaje": "Parque creado exitosamente"}



