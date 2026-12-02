-- AccesoEdu - Script SQL para MySQL/XAMPP
-- Ejecutar en phpMyAdmin o mysql CLI
-- LEGADO: no ejecutar en Supabase/PostgreSQL. Este archivo solo conserva el
-- esquema histórico; la fuente de verdad son database/migrations/0001..0005.sql.

CREATE DATABASE IF NOT EXISTS accesoedu CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE accesoedu;

-- Instituciones (multi-tenant)
CREATE TABLE instituciones (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(150) NOT NULL,
  slug VARCHAR(80) NOT NULL UNIQUE,
  plan ENUM('basico','profesional','enterprise') DEFAULT 'basico',
  max_usuarios INT DEFAULT 150,
  activa TINYINT(1) DEFAULT 1,
  creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Usuarios
CREATE TABLE usuarios (
  id INT AUTO_INCREMENT PRIMARY KEY,
  institucion_id INT NOT NULL,
  nombre VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  rol ENUM('estudiante','docente','admin') NOT NULL DEFAULT 'estudiante',
  avatar_url VARCHAR(255),
  activo TINYINT(1) DEFAULT 1,
  creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (institucion_id) REFERENCES instituciones(id) ON DELETE CASCADE
);

-- Preferencias de accesibilidad
CREATE TABLE preferencias_accesibilidad (
  id INT AUTO_INCREMENT PRIMARY KEY,
  usuario_id INT NOT NULL UNIQUE,
  tamano_fuente_pct INT DEFAULT 100,
  contraste ENUM('normal','alto','oscuro') DEFAULT 'normal',
  subtitulos TINYINT(1) DEFAULT 0,
  reducir_animaciones TINYINT(1) DEFAULT 0,
  lector_pantalla TINYINT(1) DEFAULT 0,
  actualizado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
);

-- Cursos
CREATE TABLE cursos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  institucion_id INT NOT NULL,
  docente_id INT NOT NULL,
  titulo VARCHAR(200) NOT NULL,
  descripcion TEXT,
  icono VARCHAR(50) DEFAULT 'BookOpen',
  color_hex VARCHAR(7) DEFAULT '#4B2A78',
  publicado TINYINT(1) DEFAULT 0,
  creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (institucion_id) REFERENCES instituciones(id) ON DELETE CASCADE,
  FOREIGN KEY (docente_id) REFERENCES usuarios(id)
);

-- Inscripciones
CREATE TABLE inscripciones (
  id INT AUTO_INCREMENT PRIMARY KEY,
  estudiante_id INT NOT NULL,
  curso_id INT NOT NULL,
  progreso_pct INT DEFAULT 0,
  ultima_leccion_id INT,
  inscrito_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_inscripcion (estudiante_id, curso_id),
  FOREIGN KEY (estudiante_id) REFERENCES usuarios(id) ON DELETE CASCADE,
  FOREIGN KEY (curso_id) REFERENCES cursos(id) ON DELETE CASCADE
);

-- Lecciones
CREATE TABLE lecciones (
  id INT AUTO_INCREMENT PRIMARY KEY,
  curso_id INT NOT NULL,
  titulo VARCHAR(200) NOT NULL,
  orden INT DEFAULT 0,
  tipo ENUM('texto','audio','video') DEFAULT 'texto',
  contenido_texto LONGTEXT,
  archivo_url VARCHAR(255),
  transcripcion LONGTEXT,
  subtitulos_url VARCHAR(255),
  duracion_seg INT,
  FOREIGN KEY (curso_id) REFERENCES cursos(id) ON DELETE CASCADE
);

-- Progreso por lección
CREATE TABLE progreso_lecciones (
  id INT AUTO_INCREMENT PRIMARY KEY,
  estudiante_id INT NOT NULL,
  leccion_id INT NOT NULL,
  completada TINYINT(1) DEFAULT 0,
  completada_en TIMESTAMP NULL,
  UNIQUE KEY uq_progreso (estudiante_id, leccion_id),
  FOREIGN KEY (estudiante_id) REFERENCES usuarios(id) ON DELETE CASCADE,
  FOREIGN KEY (leccion_id) REFERENCES lecciones(id) ON DELETE CASCADE
);

-- Cuestionarios
CREATE TABLE cuestionarios (
  id INT AUTO_INCREMENT PRIMARY KEY,
  curso_id INT NOT NULL,
  titulo VARCHAR(200) NOT NULL,
  tiempo_extra_pct INT DEFAULT 25,
  FOREIGN KEY (curso_id) REFERENCES cursos(id) ON DELETE CASCADE
);

-- Preguntas
CREATE TABLE preguntas (
  id INT AUTO_INCREMENT PRIMARY KEY,
  cuestionario_id INT NOT NULL,
  enunciado TEXT NOT NULL,
  orden INT DEFAULT 0,
  FOREIGN KEY (cuestionario_id) REFERENCES cuestionarios(id) ON DELETE CASCADE
);

-- Opciones de respuesta
CREATE TABLE opciones (
  id INT AUTO_INCREMENT PRIMARY KEY,
  pregunta_id INT NOT NULL,
  letra CHAR(1) NOT NULL,
  texto TEXT NOT NULL,
  es_correcta TINYINT(1) DEFAULT 0,
  FOREIGN KEY (pregunta_id) REFERENCES preguntas(id) ON DELETE CASCADE
);

-- ===================== DATOS DE EJEMPLO =====================

INSERT INTO instituciones (nombre, slug, plan, max_usuarios) VALUES
('Universidad Nacional', 'uni-nacional', 'enterprise', 150),
('Instituto Tecnológico', 'inst-tec', 'profesional', 50);

-- Contraseña: "password123" (en producción usar bcrypt)
INSERT INTO usuarios (institucion_id, nombre, email, password_hash, rol) VALUES
(1, 'Ana García López', 'ana@uni-nacional.edu', '$2b$10$examplehashforpassword123', 'estudiante'),
(1, 'Prof. Carlos Mendoza', 'carlos@uni-nacional.edu', '$2b$10$examplehashforpassword123', 'docente'),
(1, 'Admin Sistema', 'admin@uni-nacional.edu', '$2b$10$examplehashforpassword123', 'admin'),
(2, 'Luis Torres', 'luis@inst-tec.edu', '$2b$10$examplehashforpassword123', 'estudiante');

INSERT INTO preferencias_accesibilidad (usuario_id, tamano_fuente_pct, contraste, subtitulos) VALUES
(1, 125, 'normal', 1),
(4, 100, 'alto', 0);

INSERT INTO cursos (institucion_id, docente_id, titulo, descripcion, icono, color_hex, publicado) VALUES
(1, 2, 'Matemáticas Básicas', 'Fundamentos de álgebra y geometría', 'Calculator', '#4B2A78', 1),
(1, 2, 'Historia Universal', 'Desde la antigüedad hasta el siglo XX', 'Globe', '#0E7C7B', 1),
(1, 2, 'Introducción a la Programación', 'Python para principiantes', 'Code', '#FFB400', 1);

INSERT INTO inscripciones (estudiante_id, curso_id, progreso_pct) VALUES
(1, 1, 68),
(1, 2, 35),
(1, 3, 90);
