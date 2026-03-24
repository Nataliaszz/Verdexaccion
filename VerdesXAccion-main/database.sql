CREATE DATABASE IF NOT EXISTS areas_verdes
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE areas_verdes;

CREATE TABLE IF NOT EXISTS usuarios (
    id                  INT AUTO_INCREMENT PRIMARY KEY,
    nombre              VARCHAR(150)    NOT NULL,
    correo              VARCHAR(150)    NOT NULL UNIQUE,
    password            VARCHAR(255)    NOT NULL,
    rol                 ENUM('ciudadano','convenio','administrador') NOT NULL DEFAULT 'ciudadano',
    estado              ENUM('activo','pendiente','inactivo') NOT NULL DEFAULT 'activo',
    telefono            VARCHAR(20)     NULL,
    fecha_nacimiento    DATE            NULL,
    localidad           VARCHAR(100)    NULL,
    nit                 VARCHAR(30)     NULL,
    razon_social        VARCHAR(200)    NULL,
    cargo               VARCHAR(100)    NULL,
    correo_corporativo  VARCHAR(150)    NULL,
    acepta_terminos     TINYINT(1)      NOT NULL DEFAULT 0,
    anonimizado         TINYINT(1)      NOT NULL DEFAULT 0,
    created_at          TIMESTAMP       DEFAULT CURRENT_TIMESTAMP,
    updated_at          TIMESTAMP       DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS localidades (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    nombre      VARCHAR(100)    NOT NULL,
    descripcion TEXT            NULL,
    imagen      VARCHAR(255)    NULL,
    activa      TINYINT(1)      NOT NULL DEFAULT 1,
    created_at  TIMESTAMP       DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS parques (
    id                INT AUTO_INCREMENT PRIMARY KEY,
    localidad_id      INT             NOT NULL,
    convenio_id       INT             NULL,
    nombre            VARCHAR(150)    NOT NULL,
    descripcion       TEXT            NULL,
    direccion         VARCHAR(255)    NULL,
    latitud           DECIMAL(10,8)   NULL,
    longitud          DECIMAL(11,8)   NULL,
    tipo              ENUM('parque_urbano','zona_verde','bosque_urbano','plaza','otro') DEFAULT 'parque_urbano',
    imagen            VARCHAR(255)    NULL,
    es_area_protegida TINYINT(1)      NOT NULL DEFAULT 0,
    estado            ENUM('activo','pendiente','inactivo') NOT NULL DEFAULT 'activo',
    created_at        TIMESTAMP       DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (localidad_id) REFERENCES localidades(id) ON DELETE CASCADE,
    FOREIGN KEY (convenio_id)  REFERENCES usuarios(id)    ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS reportes (
    id            INT AUTO_INCREMENT PRIMARY KEY,
    parque_id     INT             NOT NULL,
    usuario_id    INT             NOT NULL,
    descripcion   TEXT            NOT NULL,
    categoria     ENUM('basura','vegetacion','infraestructura','contaminacion','otro') NOT NULL,
    intervencion  ENUM('limpieza_manual','limpieza_mecanica','restauracion') NOT NULL,
    estado        ENUM('pendiente','resuelto') NOT NULL DEFAULT 'pendiente',
    resuelto_por  INT             NULL,
    resuelto_at   TIMESTAMP       NULL,
    created_at    TIMESTAMP       DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (parque_id)    REFERENCES parques(id)   ON DELETE CASCADE,
    FOREIGN KEY (usuario_id)   REFERENCES usuarios(id)  ON DELETE CASCADE,
    FOREIGN KEY (resuelto_por) REFERENCES usuarios(id)  ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS reporte_fotos (
    id         INT AUTO_INCREMENT PRIMARY KEY,
    reporte_id INT          NOT NULL,
    ruta       VARCHAR(255) NOT NULL,
    created_at TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (reporte_id) REFERENCES reportes(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS voluntariados (
    id                INT AUTO_INCREMENT PRIMARY KEY,
    parque_id         INT             NOT NULL,
    convenio_id       INT             NOT NULL,
    titulo            VARCHAR(200)    NOT NULL,
    descripcion       TEXT            NOT NULL,
    fecha             DATE            NOT NULL,
    hora              TIME            NOT NULL,
    duracion_horas    DECIMAL(4,1)    NOT NULL,
    cupos_total       INT             NOT NULL,
    cupos_disponibles INT             NOT NULL,
    edad_minima       INT             NOT NULL DEFAULT 13,
    tipo_actividad    ENUM('limpieza_manual','limpieza_mecanica','restauracion','siembra') NOT NULL,
    token_enlace      VARCHAR(64)     UNIQUE NULL,
    estado            ENUM('activo','cerrado','cancelado') NOT NULL DEFAULT 'activo',
    created_at        TIMESTAMP       DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (parque_id)   REFERENCES parques(id)   ON DELETE CASCADE,
    FOREIGN KEY (convenio_id) REFERENCES usuarios(id)  ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS inscripciones (
    id               INT AUTO_INCREMENT PRIMARY KEY,
    voluntariado_id  INT  NOT NULL,
    usuario_id       INT  NOT NULL,
    estado           ENUM('inscrito','asistio','no_asistio') NOT NULL DEFAULT 'inscrito',
    horas_efectivas  DECIMAL(4,1) NULL,
    created_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_inscripcion (voluntariado_id, usuario_id),
    FOREIGN KEY (voluntariado_id) REFERENCES voluntariados(id) ON DELETE CASCADE,
    FOREIGN KEY (usuario_id)      REFERENCES usuarios(id)      ON DELETE CASCADE
);

SELECT * FROM voluntariados
SELECT * FROM usuarios
SELECT * FROM parques
SELECT * FROM localidades
SELECT * FROM reportes
SELECT * FROM inscripciones
