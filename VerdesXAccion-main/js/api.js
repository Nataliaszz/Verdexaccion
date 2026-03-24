/**
 * js/api.js â€” Cliente HTTP base de AcciÃ³n Verde
 *
 * Este archivo debe ser el PRIMERO en cargarse en todos los HTML:
 *   <script src="/js/api.js"></script>
 *
 * Provee:
 *   - GestiÃ³n de sesiÃ³n (token JWT en localStorage)
 *   - apiFetch(): fetch autenticado con manejo de errores
 *   - Funciones de cada endpoint del backend
 *   - Helpers de navegaciÃ³n y UI compartidos
 */

const API = "http://127.0.0.1:8000";


// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
// SESIÃ“N â€” almacenada en localStorage
// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

/** Retorna el JWT guardado, o null si no hay sesiÃ³n. */
const getToken = () => localStorage.getItem("token");

/** Retorna el objeto { nombre, rol } del usuario, o null. */
const getUser  = () => JSON.parse(localStorage.getItem("user") || "null");

/** Retorna el rol del usuario ("ciudadano", "convenio", "administrador") o null. */
const getRol   = () => getUser()?.rol || null;

/** Retorna true si hay sesiÃ³n activa. */
const isLogged = () => !!getToken();

/** Guarda token y datos de usuario tras el login. */
function _saveSession(token, nombre, rol) {
  localStorage.setItem("token", token);
  localStorage.setItem("user", JSON.stringify({ nombre, rol }));
}

/** Cierra sesiÃ³n y redirige al login. */
function logout() {
  localStorage.clear();
  window.location.href = "/login.html";
}


// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
// FETCH BASE
// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

/**
 * Realiza una peticiÃ³n HTTP al backend con el JWT inyectado.
 *
 * @param {string} path    - Ruta relativa, ej. "/localidades"
 * @param {object} opts    - Opciones de fetch (method, body, headers...)
 * @returns {Promise<any>} - JSON de respuesta
 * @throws {Error}         - Con el mensaje de error del backend
 */
async function apiFetch(path, opts = {}) {
  const token   = getToken();
  const headers = { "Content-Type": "application/json", ...opts.headers };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res  = await fetch(API + path, { ...opts, headers });

  // Token expirado o invÃ¡lido â†’ cerrar sesiÃ³n automÃ¡ticamente
  if (res.status === 401) { logout(); return; }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.detail || "Error en la solicitud");
  return data;
}


// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
// AUTH
// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

/**
 * Inicia sesiÃ³n, guarda el JWT y datos del usuario.
 * @param {string} correo
 * @param {string} password
 */
async function apiLogin(correo, password) {
  const data = await apiFetch("/auth/login", {
    method: "POST",
    body: JSON.stringify({ correo, password })
  });
  _saveSession(data.access_token, data.nombre, data.rol);
  return data;
}

/** Registra un ciudadano (RF-01). */
async function apiRegisterCiudadano(form) {
  return apiFetch("/auth/register/ciudadano", {
    method: "POST", body: JSON.stringify(form)
  });
}

/** Registra un convenio (RF-02). */
async function apiRegisterConvenio(form) {
  return apiFetch("/auth/register/convenio", {
    method: "POST", body: JSON.stringify(form)
  });
}


// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
// LOCALIDADES Y PARQUES
// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

/** RF-05: Lista de localidades activas. */
async function apiGetLocalidades() {
  return apiFetch("/localidades");
}

/** RF-06: Parques de una localidad con contadores. */
async function apiGetParques(localidadId) {
  return apiFetch(`/localidades/${localidadId}/parques`);
}

/** Detalle de un parque. */
async function apiGetParque(parqueId) {
  return apiFetch(`/parques/${parqueId}`);
}


// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
// REPORTES
// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

/**
 * RF-09: Crea un reporte con fotos.
 * Usa FormData (multipart) porque incluye archivos.
 * @param {FormData} formData
 */
async function apiCrearReporte(formData) {
  const res  = await fetch(API + "/reportes", {
    method: "POST",
    // Sin Content-Type: el browser lo pone solo con el boundary correcto
    headers: { "Authorization": `Bearer ${getToken()}` },
    body: formData
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.detail || "Error al crear reporte");
  return data;
}

/** RF-11: Reportes de un parque (filtrados por rol en el backend). */
async function apiGetReportes(parqueId) {
  return apiFetch(`/parques/${parqueId}/reportes`);
}

/** RF-12: Convenio marca un reporte como resuelto. */
async function apiResolverReporte(reporteId) {
  return apiFetch(`/reportes/${reporteId}/resolver`, { method: "PUT" });
}


// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
// VOLUNTARIADOS
// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

/** RF-14: Convenio publica un voluntariado. */
async function apiCrearVoluntariado(data) {
  return apiFetch("/voluntariados", { method: "POST", body: JSON.stringify(data) });
}

/** RF-15: Voluntariados activos de un parque. */
async function apiGetVoluntariados(parqueId) {
  return apiFetch(`/parques/${parqueId}/voluntariados`);
}

/** RF-16: Ciudadano se inscribe a un voluntariado. */
async function apiInscribirse(volId) {
  return apiFetch(`/voluntariados/${volId}/inscribirse`, { method: "POST" });
}

/** RF-23: Historial de voluntariados del ciudadano. */
async function apiMisVoluntariados() {
  return apiFetch("/mis-voluntariados");
}


// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
// PROTECCIÃ“N DE PÃGINAS
// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

/**
 * Redirige al login si no hay sesiÃ³n activa.
 * Llamar al inicio de cada pÃ¡gina protegida.
 */
function requireAuth() {
  if (!isLogged()) window.location.href = "/login.html";
}

/**
 * Verifica que el usuario tenga el rol indicado.
 * Si no, redirige a localidades (pÃ¡gina principal).
 * @param {string} rol - "ciudadano" | "convenio" | "administrador"
 */
function requireRol(rol) {
  requireAuth();
  if (getRol() !== rol) window.location.href = "/localidades.html";
}


// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
// NAVEGACIÃ“N â€” estado entre pÃ¡ginas via localStorage
// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

/** Guarda la localidad seleccionada antes de ir a parques.html */
function setLocalidadActual(id, nombre) {
  localStorage.setItem("loc_id",     id);
  localStorage.setItem("loc_nombre", nombre);
}

function getLocalidadActual() {
  return {
    id:     localStorage.getItem("loc_id"),
    nombre: localStorage.getItem("loc_nombre")
  };
}

/** Guarda el parque seleccionado antes de ir a parque_detalle.html */
function setParqueActual(id, nombre) {
  localStorage.setItem("parque_id",     id);
  localStorage.setItem("parque_nombre", nombre);
}

function getParqueActual() {
  return {
    id:     localStorage.getItem("parque_id"),
    nombre: localStorage.getItem("parque_nombre")
  };
}


// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
// HELPERS UI â€” compartidos por todas las pÃ¡ginas
// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

/**
 * Renderiza el navbar con nombre y rol del usuario.
 * Requiere un elemento <div id="navbar"> en el HTML.
 */
function renderNavbar() {
  const user = getUser();
  const nav  = document.getElementById("navbar");
  if (!nav || !user) return;
  nav.innerHTML = `
    <span class="nav-nombre">ðŸ‘¤ ${user.nombre}</span>
    <span class="nav-rol rol-${user.rol}">${user.rol}</span>
    <a href="#" onclick="logout()">Salir</a>
  `;
}

/**
 * Muestra un mensaje de error en el elemento indicado.
 * @param {string} id  - ID del elemento HTML
 * @param {string} msg - Texto del error
 */
function showErr(id, msg) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent    = msg;
  el.style.display  = "block";
  el.className      = "msg-err";
}

/**
 * Muestra un mensaje de Ã©xito en el elemento indicado.
 * @param {string} id  - ID del elemento HTML
 * @param {string} msg - Texto del mensaje
 */
function showOk(id, msg) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent    = msg;
  el.style.display  = "block";
  el.className      = "msg-ok";
}

/** Oculta un mensaje de feedback. */
function hideMsg(id) {
  const el = document.getElementById(id);
  if (el) el.style.display = "none";
}

/**
 * Formatea una fecha ISO a formato legible en espaÃ±ol.
 * @param {string} str - Fecha en formato ISO o YYYY-MM-DD
 * @returns {string}   - Ej. "15 mar. 2026"
 */
function formatFecha(str) {
  if (!str) return "";
  const d = new Date(str);
  return isNaN(d) ? str : d.toLocaleDateString("es-CO", {
    day: "2-digit", month: "short", year: "numeric"
  });
}

/**
 * Muestra u oculta un formulario inline.
 * @param {string} id - ID del elemento .form-box
 */
function toggleForm(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.style.display = el.style.display === "none" || !el.style.display ? "block" : "none";
}

async function apiEliminarReporte(reporteId) {
  return apiFetch(`/reportes/${reporteId}`, { method: "DELETE" });
}

async function apiEliminarVoluntariado(volId) {
  return apiFetch(`/voluntariados/${volId}`, { method: "DELETE" });
}
