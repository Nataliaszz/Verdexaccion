/**
 * js/localidades.js — Lógica de la página de localidades
 *
 * Usado por: localidades.html
 * Depende de: api.js
 *
 * Responsabilidades:
 *   - Verificar que el usuario esté autenticado
 *   - Cargar y renderizar la lista de localidades
 *   - Guardar la localidad seleccionada y navegar a parques.html
 */

async function initLocalidades() {
  requireAuth();
  renderNavbar();

  try {
    const localidades = await apiGetLocalidades();
    const lista = document.getElementById("lista");
    document.getElementById("cargando").style.display = "none";

    if (!localidades.length) {
      lista.innerHTML = `<li><div class="item-row"><span class="empty-msg">No hay localidades disponibles.</span></div></li>`;
      return;
    }

    localidades.forEach(loc => {
      const li = document.createElement("li");
      li.innerHTML = `
        <div class="item-row" onclick="irAParques(${loc.id}, '${esc(loc.nombre)}')">
          <div>
            <div class="item-nombre">📍 ${loc.nombre}</div>
            <div class="item-desc">${loc.descripcion || ""}</div>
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

/** Guarda la localidad y navega a la lista de parques. */
function irAParques(id, nombre) {
  setLocalidadActual(id, nombre);
  window.location.href = "/parques.html";
}

/** Escapa comillas simples para usarlas dentro de atributos onclick. */
function esc(str) {
  return str.replace(/'/g, "\\'");
}