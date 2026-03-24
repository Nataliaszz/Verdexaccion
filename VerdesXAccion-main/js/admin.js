/**
 * js/admin.js — Panel de administrador
 *
 * Secciones:
 *   1. Solicitudes pendientes de convenio (RF-02)
 *   2. Gestión de todos los usuarios del sistema
 */

async function initAdmin() {
  requireRol("administrador");
  renderNavbar();

  // Cargar ambas secciones en paralelo
  await Promise.all([
    cargarPendientes(),
    cargarUsuarios()
  ]);
}


// ══════════════════════════════════════════════════════
// SECCIÓN 1 — Convenios pendientes
// ══════════════════════════════════════════════════════

async function cargarPendientes() {
  const lista    = document.getElementById("lista-pendientes");
  const cargando = document.getElementById("cargando-pendientes");

  try {
    const pendientes = await apiConveniosPendientes();
    cargando.style.display = "none";
    lista.innerHTML = "";

    if (!pendientes.length) {
      lista.innerHTML = `<li><div class="item-row">
        <span class="empty-msg">✅ No hay solicitudes pendientes.</span>
      </div></li>`;
      return;
    }

    pendientes.forEach(c => {
      const li = document.createElement("li");
      li.id    = `pend-${c.id}`;
      li.innerHTML = `
        <div class="item-row" style="flex-direction:column;align-items:flex-start;gap:8px">
          <div style="width:100%">
            <div class="item-nombre">🏢 ${c.razon_social || c.nombre}</div>
            <div class="item-desc">
              <strong>Representante:</strong> ${c.nombre} — ${c.cargo || ""}
            </div>
            <div class="item-desc">
              <strong>NIT:</strong> ${c.nit || "No indicado"} &nbsp;|&nbsp;
              <strong>Correo:</strong> ${c.correo}
            </div>
            <div class="item-desc">
              <strong>Correo corporativo:</strong> ${c.correo_corporativo || "No indicado"}
            </div>
            <div class="item-desc" style="color:#888">
              Solicitado: ${formatFecha(c.created_at)}
            </div>
          </div>
          <div style="display:flex;gap:10px" id="btns-pend-${c.id}">
            <button class="btn btn-verde btn-sm"
                    onclick="aprobar(${c.id})">✓ Aprobar</button>
            <button class="btn btn-rojo btn-sm"
                    onclick="rechazar(${c.id})">✗ Rechazar</button>
          </div>
          <div id="msg-pend-${c.id}"></div>
        </div>
      `;
      lista.appendChild(li);
    });
  } catch (err) {
    cargando.textContent = "Error: " + err.message;
  }
}

async function aprobar(id) {
  try {
    await apiAprobarConvenio(id);
    document.getElementById(`btns-pend-${id}`).style.display = "none";
    showOk(`msg-pend-${id}`, "✅ Aprobado. Ya puede iniciar sesión.");
    // Recargar lista de usuarios para reflejar el cambio
    cargarUsuarios();
  } catch (err) {
    showErr(`msg-pend-${id}`, err.message);
  }
}

async function rechazar(id) {
  try {
    await apiRechazarConvenio(id);
    document.getElementById(`btns-pend-${id}`).style.display = "none";
    showErr(`msg-pend-${id}`, "❌ Solicitud rechazada.");
    cargarUsuarios();
  } catch (err) {
    showErr(`msg-pend-${id}`, err.message);
  }
}


// ══════════════════════════════════════════════════════
// SECCIÓN 2 — Todos los usuarios
// ══════════════════════════════════════════════════════

async function cargarUsuarios() {
  const lista    = document.getElementById("lista-usuarios");
  const cargando = document.getElementById("cargando-usuarios");

  try {
    const usuarios = await apiListarUsuarios();
    cargando.style.display = "none";
    lista.innerHTML = "";

    if (!usuarios.length) {
      lista.innerHTML = `<li><div class="item-row">
        <span class="empty-msg">No hay usuarios registrados.</span>
      </div></li>`;
      return;
    }

    usuarios.forEach(u => renderUsuario(lista, u));
  } catch (err) {
    cargando.textContent = "Error: " + err.message;
  }
}

function renderUsuario(lista, u) {
  // Color del estado
  const colorEstado = {
    activo:   "#2e7d32",
    pendiente:"#e65100",
    inactivo: "#c62828"
  }[u.estado] || "#888";

  // Icono del rol
  const iconoRol = u.rol === "convenio" ? "🏢" : "👤";

  // Botón de acción según estado actual
  let btnAccion = "";
  if (u.estado === "activo") {
    btnAccion = `<button class="btn btn-rojo btn-sm"
                         onclick="desactivar(${u.id}, this)">
                   Desactivar
                 </button>`;
  } else if (u.estado === "inactivo") {
    btnAccion = `<button class="btn btn-verde btn-sm"
                         onclick="activar(${u.id}, this)">
                   Activar
                 </button>`;
  }

  const li = document.createElement("li");
  li.id    = `usr-${u.id}`;
  li.innerHTML = `
    <div class="item-row" style="flex-direction:column;align-items:flex-start;gap:6px">
      <div style="display:flex;justify-content:space-between;width:100%;align-items:center">
        <div>
          <span class="item-nombre">${iconoRol} ${u.nombre}</span>
          <span style="font-size:0.75rem;background:#eee;padding:2px 8px;
                       border-radius:10px;margin-left:8px">${u.rol}</span>
        </div>
        <span style="font-size:0.8rem;font-weight:bold;color:${colorEstado}">
          ● ${u.estado}
        </span>
      </div>
      <div class="item-desc">
        ${u.correo}
        ${u.razon_social ? `&nbsp;|&nbsp; ${u.razon_social}` : ""}
      </div>
      <div style="display:flex;gap:10px;align-items:center">
        ${btnAccion}
        <div id="msg-usr-${u.id}" style="font-size:0.85rem"></div>
      </div>
    </div>
  `;
  lista.appendChild(li);
}

async function activar(id, btn) {
  try {
    await apiActivarUsuario(id);
    // Recargar la lista completa para reflejar el cambio
    cargarUsuarios();
  } catch (err) {
    showErr(`msg-usr-${id}`, err.message);
  }
}

async function desactivar(id, btn) {
  try {
    await apiDesactivarUsuario(id);
    cargarUsuarios();
  } catch (err) {
    showErr(`msg-usr-${id}`, err.message);
  }
}