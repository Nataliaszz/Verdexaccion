/**
 * js/auth.js — Lógica de login y registro
 *
 * Usado por:
 *   login.html    → función initLogin()
 *   register.html → función initRegister()
 *
 * Depende de: api.js (debe cargarse antes)
 */


// ══════════════════════════════════════════════════════
// LOGIN
// ══════════════════════════════════════════════════════

function initLogin() {
  // Si ya hay sesión activa, ir directo a localidades
  if (isLogged()) {
    window.location.href = "/localidades.html";
    return;
  }

  document.getElementById("form-login").addEventListener("submit", async e => {
    e.preventDefault();
    hideMsg("msg");

    const correo   = document.getElementById("correo").value.trim();
    const password = document.getElementById("password").value;

    try {
      await apiLogin(correo, password);
      // El backend ya guardó el token; redirigir según rol
      window.location.href = "/localidades.html";
    } catch (err) {
      showErr("msg", err.message);
    }
  });
}


// ══════════════════════════════════════════════════════
// REGISTRO
// ══════════════════════════════════════════════════════

function initRegister() {
  // Cambiar campos visibles según tipo de cuenta seleccionado
  document.getElementById("tipo").addEventListener("change", function () {
    const esCiudadano = this.value === "ciudadano";
    document.getElementById("campos-ciudadano").style.display = esCiudadano ? "block" : "none";
    document.getElementById("campos-convenio").style.display  = esCiudadano ? "none"  : "block";
  });

  document.getElementById("form-register").addEventListener("submit", async e => {
    e.preventDefault();
    hideMsg("msg");

    const tipo      = document.getElementById("tipo").value;
    const terminos  = document.getElementById("terminos").checked;

    // Campos comunes
    const base = {
      nombre:          document.getElementById("nombre").value.trim(),
      correo:          document.getElementById("correo").value.trim(),
      password:        document.getElementById("password").value,
      acepta_terminos: terminos
    };
const fechaNac = document.getElementById("fecha_nacimiento").value;
if (fechaNac) {
  const hoy = new Date();
  const nac = new Date(fechaNac);
  let edad = hoy.getFullYear() - nac.getFullYear();
  const m = hoy.getMonth() - nac.getMonth();
  if (m < 0 || (m === 0 && hoy.getDate() < nac.getDate())) edad--;
  if (edad < 18) {
    showErr("msg", "Debes ser mayor de 18 años para registrarte");
    return;
  }
}
    try {
      if (tipo === "ciudadano") {
        await apiRegisterCiudadano({
          ...base,
          telefono:         document.getElementById("telefono").value || null,
          fecha_nacimiento: document.getElementById("fecha_nacimiento").value || null,
          localidad:        document.getElementById("localidad").value || null
        });
        showOk("msg", "✅ Cuenta creada. Redirigiendo al login...");
      } else {
        await apiRegisterConvenio({
          ...base,
          nit:                document.getElementById("nit").value.trim(),
          razon_social:       document.getElementById("razon_social").value.trim(),
          cargo:              document.getElementById("cargo").value.trim(),
          correo_corporativo: document.getElementById("correo_corporativo").value.trim()
        });
        showOk("msg", "✅ Solicitud enviada. El administrador aprobará tu cuenta pronto.");
      }
      // Redirigir al login después de 2 segundos
      setTimeout(() => window.location.href = "/login.html", 2000);
    } catch (err) {
      showErr("msg", err.message);
    }
  });
}