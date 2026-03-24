IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'usuarios')
BEGIN
    CREATE TABLE usuarios (
        id                  INT             IDENTITY(1,1)   PRIMARY KEY,
        nombre              NVARCHAR(150)   NOT NULL,
        correo              NVARCHAR(150)   NOT NULL UNIQUE,
        password            NVARCHAR(255)   NOT NULL,
        rol                 NVARCHAR(20)    NOT NULL DEFAULT 'ciudadano'
                                CHECK (rol IN ('ciudadano','convenio','administrador')),
        estado              NVARCHAR(20)    NOT NULL DEFAULT 'activo'
                                CHECK (estado IN ('activo','pendiente','inactivo')),
        telefono            NVARCHAR(20)    NULL,
        fecha_nacimiento    DATE            NULL,
        localidad           NVARCHAR(100)   NULL,
        nit                 NVARCHAR(30)    NULL,
        razon_social        NVARCHAR(200)   NULL,
        cargo               NVARCHAR(100)   NULL,
        correo_corporativo  NVARCHAR(150)   NULL,
        acepta_terminos     TINYINT         NOT NULL DEFAULT 0,
        anonimizado         TINYINT         NOT NULL DEFAULT 0,
        created_at          DATETIME2       DEFAULT SYSDATETIME(),
        updated_at          DATETIME2       DEFAULT SYSDATETIME()
    );
END
GO

IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'localidades')
BEGIN
    CREATE TABLE localidades (
        id          INT             IDENTITY(1,1)   PRIMARY KEY,
        nombre      NVARCHAR(100)   NOT NULL,
        descripcion NVARCHAR(MAX)   NULL,
        imagen      NVARCHAR(255)   NULL,
        activa      TINYINT         NOT NULL DEFAULT 1,
        created_at  DATETIME2       DEFAULT SYSDATETIME()
    );
END
GO

IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'parques')
BEGIN
    CREATE TABLE parques (
        id                INT             IDENTITY(1,1)   PRIMARY KEY,
        localidad_id      INT             NOT NULL,
        convenio_id       INT             NULL,
        nombre            NVARCHAR(150)   NOT NULL,
        descripcion       NVARCHAR(MAX)   NULL,
        direccion         NVARCHAR(255)   NULL,
        latitud           DECIMAL(10,8)   NULL,
        longitud          DECIMAL(11,8)   NULL,
        tipo              NVARCHAR(20)    DEFAULT 'parque_urbano'
                              CHECK (tipo IN ('parque_urbano','zona_verde','bosque_urbano','plaza','otro')),
        imagen            NVARCHAR(255)   NULL,
        es_area_protegida TINYINT         NOT NULL DEFAULT 0,
        estado            NVARCHAR(20)    NOT NULL DEFAULT 'activo'
                              CHECK (estado IN ('activo','pendiente','inactivo')),
        created_at        DATETIME2       DEFAULT SYSDATETIME(),
        CONSTRAINT FK_parques_localidad FOREIGN KEY (localidad_id)
            REFERENCES localidades(id) ON DELETE CASCADE,
        CONSTRAINT FK_parques_convenio  FOREIGN KEY (convenio_id)
            REFERENCES usuarios(id)    ON DELETE SET NULL
    );
END
GO

IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'reportes')
BEGIN
    CREATE TABLE reportes (
        id            INT             IDENTITY(1,1)   PRIMARY KEY,
        parque_id     INT             NOT NULL,
        usuario_id    INT             NOT NULL,
        descripcion   NVARCHAR(MAX)   NOT NULL,
        categoria     NVARCHAR(20)    NOT NULL
                          CHECK (categoria IN ('basura','vegetacion','infraestructura','contaminacion','otro')),
        intervencion  NVARCHAR(30)    NOT NULL
                          CHECK (intervencion IN ('limpieza_manual','limpieza_mecanica','restauracion')),
        estado        NVARCHAR(20)    NOT NULL DEFAULT 'pendiente'
                          CHECK (estado IN ('pendiente','resuelto')),
        resuelto_por  INT             NULL,
        resuelto_at   DATETIME2       NULL,
        created_at    DATETIME2       DEFAULT SYSDATETIME(),
        CONSTRAINT FK_reportes_parque       FOREIGN KEY (parque_id)
            REFERENCES parques(id)   ON DELETE CASCADE,
        CONSTRAINT FK_reportes_usuario      FOREIGN KEY (usuario_id)
            REFERENCES usuarios(id)  ON DELETE NO ACTION,
        CONSTRAINT FK_reportes_resuelto_por FOREIGN KEY (resuelto_por)
            REFERENCES usuarios(id)  ON DELETE NO ACTION
    );
END
GO

IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'reporte_fotos')
BEGIN
    CREATE TABLE reporte_fotos (
        id          INT             IDENTITY(1,1)   PRIMARY KEY,
        reporte_id  INT             NOT NULL,
        ruta        NVARCHAR(255)   NOT NULL,
        created_at  DATETIME2       DEFAULT SYSDATETIME(),
        CONSTRAINT FK_fotos_reporte FOREIGN KEY (reporte_id)
            REFERENCES reportes(id) ON DELETE CASCADE
    );
END
GO

IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'voluntariados')
BEGIN
    CREATE TABLE voluntariados (
        id                INT             IDENTITY(1,1)   PRIMARY KEY,
        parque_id         INT             NOT NULL,
        convenio_id       INT             NOT NULL,
        titulo            NVARCHAR(200)   NOT NULL,
        descripcion       NVARCHAR(MAX)   NOT NULL,
        fecha             DATE            NOT NULL,
        hora              TIME            NOT NULL,
        duracion_horas    DECIMAL(4,1)    NOT NULL,
        cupos_total       INT             NOT NULL,
        cupos_disponibles INT             NOT NULL,
        edad_minima       INT             NOT NULL DEFAULT 13,
        tipo_actividad    NVARCHAR(30)    NOT NULL
                              CHECK (tipo_actividad IN ('limpieza_manual','limpieza_mecanica','restauracion','siembra')),
        token_enlace      NVARCHAR(64)    UNIQUE NULL,
        estado            NVARCHAR(20)    NOT NULL DEFAULT 'activo'
                              CHECK (estado IN ('activo','cerrado','cancelado')),
        created_at        DATETIME2       DEFAULT SYSDATETIME(),
        CONSTRAINT FK_voluntariados_parque   FOREIGN KEY (parque_id)
            REFERENCES parques(id)   ON DELETE CASCADE,
        CONSTRAINT FK_voluntariados_convenio FOREIGN KEY (convenio_id)
            REFERENCES usuarios(id)  ON DELETE NO ACTION
    );
END
GO

IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'inscripciones')
BEGIN
    CREATE TABLE inscripciones (
        id               INT             IDENTITY(1,1)   PRIMARY KEY,
        voluntariado_id  INT             NOT NULL,
        usuario_id       INT             NOT NULL,
        estado           NVARCHAR(20)    NOT NULL DEFAULT 'inscrito'
                             CHECK (estado IN ('inscrito','asistio','no_asistio')),
        horas_efectivas  DECIMAL(4,1)    NULL,
        created_at       DATETIME2       DEFAULT SYSDATETIME(),
        CONSTRAINT UQ_inscripcion UNIQUE (voluntariado_id, usuario_id),
        CONSTRAINT FK_inscripciones_voluntariado FOREIGN KEY (voluntariado_id)
            REFERENCES voluntariados(id) ON DELETE CASCADE,
        CONSTRAINT FK_inscripciones_usuario      FOREIGN KEY (usuario_id)
            REFERENCES usuarios(id)      ON DELETE NO ACTION
    );
END
GO