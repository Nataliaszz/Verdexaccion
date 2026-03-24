/**
 * js/parques.js — Lógica de la página de parques
 *
 * Usado por: parques.html
 * Depende de: api.js
 *
 * Responsabilidades:
 *   - Mostrar los parques de la localidad seleccionada
 *   - Mostrar badges de reportes y voluntariados en cada viñeta
 *   - Permitir al convenio agregar un nuevo parque (RF-07)
 */

async function initParques() {
  requireAuth();
  renderNavbar();

  const { id: locId, nombre: locNombre } = getLocalidadActual();

  // Si no hay localidad guardada, volver al inicio
  if (!locId) { window.location.href = "/localidades.html"; return; }

  // Breadcrumb y título
  document.getElementById("loc-nombre").textContent = locNombre || "Parques";

  // Mostrar botón "Agregar parque" solo al convenio
  if (getRol() === "convenio") {
    document.getElementById("btn-agregar").style.display = "inline-block";
  }

  await cargarParques(locId);
}

async function cargarParques(locId) {
  const lista = document.getElementById("lista");
  lista.innerHTML = "";

  try {
    const parques = await apiGetParques(locId);
    document.getElementById("cargando").style.display = "none";

    if (!parques.length) {
      lista.innerHTML = `<li><div class="item-row"><span class="empty-msg">No hay parques en esta localidad aún.</span></div></li>`;
      return;
    }

    parques.forEach(p => {
      // Construir badges según contadores
      const badges = [];
      if (p.reportes_activos > 0)
        badges.push(`<span class="badge badge-reporte">⚠️ ${p.reportes_activos} reporte(s)</span>`);
      if (p.voluntariados_nuevos > 0)
        badges.push(`<span class="badge badge-nuevo">🆕 Nuevo voluntariado</span>`);
      else if (p.voluntariados_activos > 0)
        badges.push(`<span class="badge badge-vol">🤝 ${p.voluntariados_activos} voluntariado(s)</span>`);
      if (p.es_area_protegida)
        badges.push(`<span class="badge badge-protegido">🛡️ Área protegida</span>`);

      const li = document.createElement("li");
      li.innerHTML = `
        <div class="item-row" onclick="irAParque(${p.id}, '${esc(p.nombre)}')">
          <div>
            <div class="item-nombre">🌳 ${p.nombre}</div>
            <div class="item-desc">${p.descripcion || p.direccion || ""}</div>
            <div class="badges">${badges.join("")}</div>
          </div>
          <span class="item-arrow">›</span>
        </div>
      `;
      lista.appendChild(li);
    });
  } catch (err) {
    document.getElementById("cargando").textContent = "Error: " + err.message;
  }
}

/** Guarda el parque seleccionado y navega al detalle. */
function irAParque(id, nombre) {
  setParqueActual(id, nombre);
  window.location.href = "/parque_detalle.html";
}

// ── Modal: agregar parque (RF-07, solo convenio) ───────

function abrirModal() {
  document.getElementById("modal").style.display = "flex";
}

function cerrarModal() {
  document.getElementById("modal").style.display = "none";
  hideMsg("modal-msg");
}

async function guardarParque() {
  hideMsg("modal-msg");
  const { id: locId } = getLocalidadActual();

  const payload = {
    localidad_id: parseInt(locId),
    nombre:       document.getElementById("m-nombre").value.trim(),
    descripcion:  document.getElementById("m-desc").value.trim()  || null,
    direccion:    document.getElementById("m-dir").value.trim()   || null,
    latitud:      parseFloat(document.getElementById("m-lat").value) || null,
    longitud:     parseFloat(document.getElementById("m-lng").value) || null,
    tipo:         document.getElementById("m-tipo").value
  };

  if (!payload.nombre) {
    showErr("modal-msg", "El nombre del parque es obligatorio");
    return;
  }

  try {
    await apiFetch("/parques", { method: "POST", body: JSON.stringify(payload) });
    showOk("modal-msg", "✅ Parque creado. Recargando...");
    setTimeout(() => {
      cerrarModal();
      cargarParques(locId);
    }, 1200);
  } catch (err) {
    showErr("modal-msg", err.message);
  }
}

function esc(str) { return str.replace(/'/g, "\\'"); }