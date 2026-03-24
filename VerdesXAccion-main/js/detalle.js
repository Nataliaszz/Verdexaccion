/**
 * js/detalle.js — Lógica de la página de detalle de un parque
 *
 * Usado por: parque_detalle.html
 * Depende de: api.js
 *
 * Responsabilidades:
 *   - Mostrar info del parque seleccionado
 *   - Tab Reportes: ciudadano crea / convenio resuelve (RF-09, RF-11, RF-12)
 *   - Tab Voluntariados: ciudadano se inscribe / convenio crea (RF-14, RF-15, RF-16)
 */

const ROL = getRol();

async function initDetalle() {
  requireAuth();
  renderNavbar();

  const { id: parqueId, nombre: parqueNombre } = getParqueActual();
  const { nombre: locNombre } = getLocalidadActual();

  if (!parqueId) { window.location.href = "/localidades.html"; return; }

  // Breadcrumb
  document.getElementById("bc-parque").textContent = parqueNombre || "Parque";
  document.getElementById("bc-loc").textContent    = locNombre    || "Parques";

  // Botones según rol
  if (ROL === "ciudadano") {
    document.getElementById("btn-nuevo-reporte").style.display = "inline-block";
  }
  if (ROL === "convenio") {
    document.getElementById("btn-nuevo-vol").style.display = "inline-block";
  }

  // Cargar todo en paralelo
  await Promise.all([
    cargarInfoParque(parqueId),
    cargarReportes(parqueId),
    cargarVoluntariados(parqueId)
  ]);
}


// ══════════════════════════════════════════════════════
// TABS
// ══════════════════════════════════════════════════════

function mostrarTab(nombre, tabEl) {
  document.querySelectorAll(".seccion").forEach(s => s.classList.remove("activo"));
  document.querySelectorAll(".tab").forEach(t => t.classList.remove("activo"));
  document.getElementById("sec-" + nombre).classList.add("activo");
  tabEl.classList.add("activo");
}


// ══════════════════════════════════════════════════════
// INFO DEL PARQUE
// ══════════════════════════════════════════════════════

async function cargarInfoParque(parqueId) {
  try {
    const p = await apiGetParque(parqueId);
    document.getElementById("parque-info").innerHTML = `
      <div class="pi-nombre">🌳 ${p.nombre}</div>
      <div class="pi-meta">
        📍 ${p.direccion || "Sin dirección"} &nbsp;|&nbsp;
        📂 ${(p.tipo || "").replace(/_/g, " ")} &nbsp;|&nbsp;
        🏙️ ${p.localidad_nombre || ""}
        ${p.es_area_protegida ? "&nbsp;|&nbsp; 🛡️ Área protegida RUNAP" : ""}
      </div>
    `;
    document.title = `Acción Verde — ${p.nombre}`;
  } catch (_) {
    document.getElementById("parque-info").textContent = "No se pudo cargar la información del parque.";
  }
}


// ══════════════════════════════════════════════════════
// REPORTES
// ══════════════════════════════════════════════════════

async function cargarReportes(parqueId) {
  const lista = document.getElementById("lista-reportes");
  try {
    const reportes = await apiGetReportes(parqueId);
    document.getElementById("rep-cargando").style.display = "none";
    lista.innerHTML = "";

    if (!reportes.length) {
      lista.innerHTML = `<p class="empty-msg">
        ${ROL === "ciudadano" ? "Aún no has creado reportes en este parque." : "No hay reportes en este parque."}
      </p>`;
      return;
    }

    reportes.forEach(r => renderReporte(lista, r));
  } catch (err) {
    document.getElementById("rep-cargando").textContent = "Error al cargar reportes: " + err.message;
  }
}

function renderReporte(lista, r) {
  const esResuelta = r.estado === "resuelto";

  // Fotos en miniatura
  const fotos = r.fotos
    ? r.fotos.split(",")
        .map(f => `<img class="foto-mini" src="/assets/img/reportes/${f}" title="${f}">`)
        .join("")
    : "";

  // Botón resolver (solo para convenio en reportes pendientes)
  const btnEliminarReporte = (ROL === "administrador")
    ? `<button class="btn-sm btn-sm-rojo" onclick="eliminarReporte(${r.id})">🗑 Eliminar</button>`
    : "";

  const btnResolver = (ROL === "convenio" && !esResuelta)
    ? `<button class="btn-sm btn-sm-verde" onclick="resolver(${r.id}, this)">✓ Marcar resuelto</button>`
    : "";

  const li = document.createElement("li");
  li.id        = `rep-${r.id}`;
  li.className = "lista-item";
  li.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:6px">
      <div>
        <strong>${r.ciudadano_nombre || "Usuario"}</strong>
        <span class="estado-badge estado-${r.estado}" id="badge-${r.id}">${r.estado}</span>
      </div>
      <span style="font-size:0.75rem;color:#888">${formatFecha(r.created_at)}</span>
    </div>
    <p style="margin:0 0 6px;font-size:0.95rem">${r.descripcion}</p>
    <div style="font-size:0.8rem;color:#666">
      📂 ${(r.categoria   || "").replace(/_/g," ")} &nbsp;|&nbsp;
      🔧 ${(r.intervencion|| "").replace(/_/g," ")}
    </div>
    <div style="margin-top:8px">${fotos}</div>
    <div style="margin-top:8px">${btnResolver} ${btnEliminarReporte}</div>
  `;
  lista.appendChild(li);
}

async function enviarReporte() {
  hideMsg("rep-msg");
  const { id: parqueId } = getParqueActual();

  const desc  = document.getElementById("rep-desc").value.trim();
  const fotos = document.getElementById("rep-fotos").files;

  if (!desc)         { showErr("rep-msg", "Escribe una descripción del problema"); return; }
  if (!fotos.length) { showErr("rep-msg", "Adjunta al menos una foto");           return; }

  const fd = new FormData();
  fd.append("parque_id",    parqueId);
  fd.append("descripcion",  desc);
  fd.append("categoria",    document.getElementById("rep-cat").value);
  fd.append("intervencion", document.getElementById("rep-int").value);
  for (let i = 0; i < Math.min(fotos.length, 3); i++) fd.append("fotos", fotos[i]);

  try {
    await apiCrearReporte(fd);
    showOk("rep-msg", "✅ Reporte enviado.");
    document.getElementById("rep-desc").value  = "";
    document.getElementById("rep-fotos").value = "";
    setTimeout(() => {
      document.getElementById("form-reporte").style.display = "none";
      cargarReportes(parqueId);
    }, 1200);
  } catch (err) {
    showErr("rep-msg", err.message);
  }
}

async function resolver(reporteId, btn) {
  try {
    await apiResolverReporte(reporteId);
    // Actualizar visualmente sin recargar
    document.getElementById(`badge-${reporteId}`).className   = "estado-badge estado-resuelto";
    document.getElementById(`badge-${reporteId}`).textContent = "resuelto";
    btn.remove();
  } catch (err) {
    alert("Error: " + err.message);
  }
}


// ══════════════════════════════════════════════════════
// VOLUNTARIADOS
// ══════════════════════════════════════════════════════

async function cargarVoluntariados(parqueId) {
  const lista = document.getElementById("lista-vol");
  try {
    const vols = await apiGetVoluntariados(parqueId);
    document.getElementById("vol-cargando").style.display = "none";
    lista.innerHTML = "";

    if (!vols.length) {
      lista.innerHTML = `<p class="empty-msg">No hay voluntariados disponibles en este parque.</p>`;
      return;
    }

    vols.forEach(v => renderVoluntariado(lista, v));
  } catch (err) {
    document.getElementById("vol-cargando").textContent = "Error al cargar voluntariados: " + err.message;
  }
}

function renderVoluntariado(lista, v) {
  const sinCupos  = v.cupos_disponibles <= 0;
  const esNuevo   = v.es_nuevo;
const btnEliminarVol = (ROL === "administrador")
    ? `<button class="btn-sm btn-sm-rojo" onclick="eliminarVoluntariado(${v.id})">🗑 Eliminar</button>`
    : "";
  const btnInscribir = (ROL === "ciudadano" && !sinCupos)
    ? `<button class="btn-sm btn-sm-azul" id="btn-ins-${v.id}" onclick="inscribirse(${v.id})">Inscribirme</button>`
    : "";

  const li = document.createElement("li");
  li.className = "lista-item";
  li.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:6px">
      <div>
        <strong>${v.titulo}</strong>
        ${esNuevo ? `<span class="badge badge-nuevo" style="margin-left:6px">🆕 Nuevo</span>` : ""}
      </div>
      <span style="font-size:0.75rem;color:#888">${v.razon_social || v.convenio_nombre}</span>
    </div>
    <p style="margin:0 0 6px;font-size:0.9rem">${v.descripcion}</p>
    <div style="font-size:0.82rem;color:#555">
      📅 ${formatFecha(v.fecha)} &nbsp;⏰ ${v.hora} &nbsp;⏱️ ${v.duracion_horas}h &nbsp;
      👤 Edad mín. ${v.edad_minima}+ &nbsp;|&nbsp; 🏷️ ${(v.tipo_actividad||"").replace(/_/g," ")}
    </div>
    <div style="margin-top:6px;font-size:0.85rem;${sinCupos ? "color:#c62828" : "color:#2e7d32"}">
      👥 ${sinCupos ? "Sin cupos disponibles" : `${v.cupos_disponibles} / ${v.cupos_total} cupos`}
    </div>
    <div style="margin-top:8px">${btnInscribir} ${btnEliminarVol}</div>
  `;
  lista.appendChild(li);
}

async function inscribirse(volId) {
  try {
    await apiInscribirse(volId);
    const btn = document.getElementById(`btn-ins-${volId}`);
    if (btn) {
      btn.textContent  = "✓ Inscrito";
      btn.disabled     = true;
      btn.className    = "btn-sm btn-sm-gris";
    }
  } catch (err) {
    alert(err.message);
  }
}

async function enviarVoluntariado() {
  hideMsg("vol-msg");
  const { id: parqueId } = getParqueActual();

  const payload = {
    parque_id:      parseInt(parqueId),
    titulo:         document.getElementById("vol-titulo").value.trim(),
    descripcion:    document.getElementById("vol-desc").value.trim(),
    fecha:          document.getElementById("vol-fecha").value,
    hora:           document.getElementById("vol-hora").value,
    duracion_horas: parseFloat(document.getElementById("vol-dur").value),
    cupos_total:    parseInt(document.getElementById("vol-cupos").value),
    edad_minima:    parseInt(document.getElementById("vol-edad").value),
    tipo_actividad: document.getElementById("vol-tipo").value
  };

  if (!payload.titulo || !payload.descripcion || !payload.fecha || !payload.hora) {
    showErr("vol-msg", "Completa todos los campos obligatorios");
    return;
  }

  try {
    await apiCrearVoluntariado(payload);
    showOk("vol-msg", "✅ Voluntariado publicado.");
    setTimeout(() => {
      document.getElementById("form-vol").style.display = "none";
      cargarVoluntariados(parqueId);
    }, 1200);
  } catch (err) {
    showErr("vol-msg", err.message);
  }
}
async function eliminarReporte(reporteId) {
  if (!confirm("¿Eliminar este reporte?")) return;
  try {
    await apiEliminarReporte(reporteId);
    document.getElementById(`rep-${reporteId}`).remove();
  } catch (err) {
    alert("Error: " + err.message);
  }
}

async function eliminarVoluntariado(volId) {
  if (!confirm("¿Eliminar este voluntariado?")) return;
  try {
    await apiEliminarVoluntariado(volId);
    cargarVoluntariados(getParqueActual().id);
  } catch (err) {
    alert("Error: " + err.message);
  }
}