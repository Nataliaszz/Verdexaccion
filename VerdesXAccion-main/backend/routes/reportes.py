"""
backend/routes/reportes.py â€” Reportes y Voluntariados
"""

import os
import secrets
from fastapi import APIRouter, HTTPException, Depends, UploadFile, File, Form
from typing import List

from backend.database import get_db
from backend.models import VoluntariadoCreate
from backend.routes.auth import get_current_user, require_role

router = APIRouter(tags=["Reportes y Voluntariados"])

UPLOAD_DIR  = "assets/img/reportes"
ALLOWED_IMG = {"image/jpeg", "image/png", "image/webp"}
os.makedirs(UPLOAD_DIR, exist_ok=True)


# â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
# REPORTES
# â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

@router.post("/reportes", status_code=201)
async def crear_reporte(
    parque_id:    int              = Form(...),
    descripcion:  str              = Form(...),
    categoria:    str              = Form(...),
    intervencion: str              = Form(...),
    fotos:        List[UploadFile] = File(...),
    current_user: dict             = Depends(require_role("ciudadano"))
):
    if not fotos or fotos[0].filename == "":
        raise HTTPException(400, "Adjunta al menos una foto")

    fotos = fotos[:3]

    db         = get_db()
    cursor     = db.get_cursor()
    usuario_id = int(current_user["sub"])

    # Insertar reporte y obtener el ID generado
    cursor.execute("""
        INSERT INTO reportes (parque_id, usuario_id, descripcion, categoria, intervencion)
        OUTPUT INSERTED.id
        VALUES (?, ?, ?, ?, ?)
    """, (parque_id, usuario_id, descripcion, categoria, intervencion))

    row = cursor.fetchone()
    reporte_id = row["id"] if row else None

    for i, foto in enumerate(fotos):
        if foto.content_type not in ALLOWED_IMG:
            continue
        ext      = foto.filename.rsplit(".", 1)[-1].lower()
        filename = f"r{reporte_id}_{i+1}.{ext}"
        with open(os.path.join(UPLOAD_DIR, filename), "wb") as f:
            f.write(await foto.read())
        cursor.execute(
            "INSERT INTO reporte_fotos (reporte_id, ruta) VALUES (?, ?)",
            (reporte_id, filename)
        )

    cursor.close()
    return {"mensaje": "Reporte enviado correctamente", "reporte_id": reporte_id}


@router.get("/parques/{parque_id}/reportes")
def get_reportes(parque_id: int, current_user: dict = Depends(get_current_user)):
    db     = get_db()
    cursor = db.get_cursor()
    rol    = current_user.get("rol")

    base = """
        SELECT r.id, CAST(r.descripcion AS NVARCHAR(4000)) AS descripcion, r.categoria, r.intervencion,
               r.estado, r.created_at, r.resuelto_at,
               u.nombre AS ciudadano_nombre,
               STRING_AGG(f.ruta, ',') AS fotos
        FROM reportes r
        JOIN usuarios u           ON r.usuario_id  = u.id
        LEFT JOIN reporte_fotos f ON f.reporte_id  = r.id
        WHERE r.parque_id = ? {filtro_extra}
        GROUP BY r.id, CAST(r.descripcion AS NVARCHAR(4000)), r.categoria, r.intervencion, r.estado, r.created_at, r.resuelto_at, u.nombre
        ORDER BY
            CASE WHEN r.estado = 'pendiente' THEN 0 ELSE 1 END ASC,
            r.created_at ASC
    """

    cursor.execute(base.format(filtro_extra=""), (parque_id,))

    result = cursor.fetchall()
    cursor.close()
    return result


@router.put("/reportes/{reporte_id}/resolver")
def resolver_reporte(
    reporte_id: int,
    current_user: dict = Depends(require_role("convenio"))
):
    db          = get_db()
    cursor      = db.get_cursor()
    convenio_id = int(current_user["sub"])

    cursor.execute("""
        UPDATE reportes
        SET estado = 'resuelto', resuelto_por = ?, resuelto_at = GETDATE()
        WHERE id = ?
          AND parque_id IN (
              SELECT id FROM parques WHERE convenio_id = ?
          )
    """, (convenio_id, reporte_id, convenio_id))

    if cursor.rowcount == 0:
        raise HTTPException(404, "Reporte no encontrado o sin permisos")

    cursor.close()
    return {"mensaje": "Reporte marcado como resuelto"}


# â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
# VOLUNTARIADOS
# â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

@router.post("/voluntariados", status_code=201)
def crear_voluntariado(
    data: VoluntariadoCreate,
    current_user: dict = Depends(require_role("convenio"))
):
    db          = get_db()
    cursor      = db.get_cursor()
    convenio_id = int(current_user["sub"])
    token       = secrets.token_urlsafe(32)

    cursor.execute("""
        INSERT INTO voluntariados
            (parque_id, convenio_id, titulo, descripcion,
             fecha, hora, duracion_horas,
             cupos_total, cupos_disponibles,
             edad_minima, tipo_actividad, token_enlace)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, (data.parque_id, convenio_id, data.titulo, data.descripcion,
          data.fecha, data.hora, data.duracion_horas,
          data.cupos_total, data.cupos_total,
          data.edad_minima, data.tipo_actividad, token))
    cursor.close()
    return {"mensaje": "Voluntariado publicado", "token_enlace": token}


@router.get("/parques/{parque_id}/voluntariados")
def get_voluntariados(parque_id: int, _: dict = Depends(get_current_user)):
    db     = get_db()
    cursor = db.get_cursor()
    cursor.execute("""
        SELECT
            v.id, v.titulo, v.descripcion,
            v.fecha, v.hora, v.duracion_horas,
            v.cupos_total, v.cupos_disponibles,
            v.edad_minima, v.tipo_actividad,
            v.token_enlace, v.created_at,
            u.razon_social, u.nombre AS convenio_nombre,
            CASE WHEN v.created_at >= DATEADD(hour, -48, GETDATE()) THEN 1 ELSE 0 END AS es_nuevo
        FROM voluntariados v
        JOIN usuarios u ON v.convenio_id = u.id
        WHERE v.parque_id = ?
          AND v.estado = 'activo'
          AND v.fecha >= CAST(GETDATE() AS DATE)
        ORDER BY v.fecha ASC
    """, (parque_id,))
    result = cursor.fetchall()
    cursor.close()
    return result


@router.post("/voluntariados/{vol_id}/inscribirse", status_code=201)
def inscribirse(vol_id: int, current_user: dict = Depends(require_role("ciudadano"))):
    db         = get_db()
    cursor     = db.get_cursor()
    usuario_id = int(current_user["sub"])

    cursor.execute(
        "SELECT * FROM voluntariados WHERE id = ? AND estado = 'activo' AND fecha >= CAST(GETDATE() AS DATE)",
        (vol_id,)
    )
    vol = cursor.fetchone()
    if not vol:
        raise HTTPException(404, "Voluntariado no encontrado o ya finalizo")

    if vol["cupos_disponibles"] <= 0:
        raise HTTPException(400, "No hay cupos disponibles")

    cursor.execute(
        "SELECT id FROM inscripciones WHERE voluntariado_id = ? AND usuario_id = ?",
        (vol_id, usuario_id)
    )
    if cursor.fetchone():
        raise HTTPException(400, "Ya estas inscrito en este voluntariado")

    cursor.execute(
        "INSERT INTO inscripciones (voluntariado_id, usuario_id) VALUES (?, ?)",
        (vol_id, usuario_id)
    )
    cursor.execute(
        "UPDATE voluntariados SET cupos_disponibles = cupos_disponibles - 1 WHERE id = ?",
        (vol_id,)
    )
    cursor.close()
    return {"mensaje": "Inscripcion exitosa"}


@router.get("/mis-voluntariados")
def mis_voluntariados(current_user: dict = Depends(require_role("ciudadano"))):
    db         = get_db()
    cursor     = db.get_cursor()
    usuario_id = int(current_user["sub"])
    cursor.execute("""
        SELECT
            v.titulo, v.fecha, v.hora,
            p.nombre        AS parque,
            u.razon_social  AS organizacion,
            i.estado,
            i.horas_efectivas
        FROM inscripciones i
        JOIN voluntariados v ON i.voluntariado_id = v.id
        JOIN parques p       ON v.parque_id       = p.id
        JOIN usuarios u      ON v.convenio_id     = u.id
        WHERE i.usuario_id = ?
        ORDER BY v.fecha DESC
    """, (usuario_id,))
    result = cursor.fetchall()
    cursor.close()
    return result

@router.delete("/reportes/{reporte_id}")
def eliminar_reporte(
    reporte_id: int,
    current_user: dict = Depends(require_role("administrador"))
):
    db     = get_db()
    cursor = db.get_cursor()

    cursor.execute("DELETE FROM reporte_fotos WHERE reporte_id = ?", (reporte_id,))
    cursor.execute("DELETE FROM reportes WHERE id = ?", (reporte_id,))

    if cursor.rowcount == 0:
        raise HTTPException(404, "Reporte no encontrado")

    cursor.close()
    return {"mensaje": "Reporte eliminado"}


@router.delete("/voluntariados/{vol_id}")
def eliminar_voluntariado(
    vol_id: int,
    current_user: dict = Depends(require_role("administrador"))
):
    db     = get_db()
    cursor = db.get_cursor()

    cursor.execute("DELETE FROM inscripciones WHERE voluntariado_id = ?", (vol_id,))
    cursor.execute("DELETE FROM voluntariados WHERE id = ?", (vol_id,))

    if cursor.rowcount == 0:
        raise HTTPException(404, "Voluntariado no encontrado")

    cursor.close()
    return {"mensaje": "Voluntariado eliminado"}

