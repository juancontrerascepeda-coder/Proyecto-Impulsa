# Proyecto Impulsa: Arquitectura Multimodal (DUA) y Repositorios Educativos Estructurados

Este documento integra el análisis de requerimientos, los diseños de las pantallas en Figma ([image.png](file:///home/antigravity/image.png), [image_2.png](file:///home/antigravity/image_2.png), [image_3.png](file:///home/antigravity/image_3.png)) y la arquitectura técnica para incorporar **respuestas multimodales (Texto, Imágenes/Pictogramas, Audio y Video)** junto con **repositorios educativos estructurados**.

---

## 1. Arquitectura del Sistema (Marco CDIO + RAG Multimodal)

```mermaid
flowchart TD
    subgraph UI["Interfaz Web Accesible 'Impulsa' (WCAG 2.2 + DUA)"]
        A["Inicio: Caja de consulta + 4 Tarjetas guía"]
        B["Selector Multimodal: Texto | Imagen | Audio | Video"]
        C["Ajustes Accesibilidad: Tamaño letra | Alto contraste"]
        D["Módulo de Retroalimentación (Claridad, Utilidad, Satisfacción)"]
    end

    subgraph CORE["Módulo Conversacional con IA (Orquestador Pedagógico)"]
        E["Clasificador de Intención (Tiempo, Instrucción, Tarea, Autónomo)"]
        F["Adaptador de Complejidad ('Más breve', 'Normal', 'Más detallada')"]
        G["Generador Multimodal (Lectura Fácil + Pictogramas + TTS + Video)"]
    end

    subgraph REPO["Repositorios Educativos Estructurados (Base de Conocimiento)"]
        H[("Guías Docentes y Plantillas LMS (Moodle/Classroom)")]
        I[("Banco de Pictogramas y Apoyos Visuales (ARASAAC)")]
        J[("Recursos Educativos Abiertos (REA / Videos con subtítulos)")]
        K[("Estrategias de Aprendizaje Autónomo")]
    end

    A --> E
    B --> G
    E --> H & I & J & K
    H & I & J & K --> F
    F --> G
    G --> D
```

---

## 2. Estructura Programable del Repositorio Educativo (JSON / Base de Datos)

Para que puedas programar e incluir repositorios educativos estructurados y que la IA siempre responda con materiales verificados (sin inventar información), cada recurso sigue este esquema estándar:

```json
{
  "id": "recurso-001",
  "categoria": "tarea",
  "titulo": "Cómo dividir un ensayo o proyecto en 4 partes",
  "nivel_lectura_facil": {
    "idea_principal": "Si divides tu tarea en 4 pasos pequeños, es mucho más fácil empezar.",
    "breve": [
      "1. Lee qué te pide la tarea.",
      "2. Escribe 3 ideas en borrador.",
      "3. Redacta paso a paso y revisa."
    ],
    "normal": [
      "1. Entiende la meta en una línea.",
      "2. Reúne solo 1 o 2 apuntes.",
      "3. Anota 3 ideas clave.",
      "4. Desarrolla Inicio, Desarrollo y Conclusión.",
      "5. Revisa con una lista de verificación."
    ],
    "detallada": [
      "Paso 1: Define el objetivo...",
      "Paso 2: Busca tu material...",
      "Paso 3: Crea un guion...",
      "Paso 4: Completa cada sección...",
      "Paso 5: Revisión final..."
    ]
  },
  "modalidades_dua": {
    "pictogramas_arasaac": [
      { "paso": 1, "pictograma_id": "meta", "etiqueta": "Definir la meta" },
      { "paso": 2, "pictograma_id": "libros", "etiqueta": "Reunir material" }
    ],
    "audio_tts": {
      "guion_hablado": "Texto optimizado para síntesis de voz pausada...",
      "velocidad_recomendada": 0.9
    },
    "video_educativo": {
      "url_recurso": "https://repositorio-institucional.edu/capsulas/dividir-tarea.mp4",
      "subtitulos_vtt": "https://repositorio-institucional.edu/capsulas/dividir-tarea.vtt",
      "tiene_lengua_senas": true
    }
  },
  "metadatos_repositorio": {
    "fuente": "Guía Psicopedagógica / REA / Moodle",
    "validado_por_docente": true
  }
}
```

---

## 3. Matriz de Requerimientos Ampliada (Cognitivos, Psicosociales y Multimodales)

| Código | Categoría | Requerimiento | Implementación en el Prototipo *Impulsa* |
| :--- | :--- | :--- | :--- |
| **RF-01** | Funcional | Consultas sobre organización del estudio, instrucciones, planificación y aprendizaje autónomo. | Caja de texto principal con apoyo de voz + las 4 tarjetas rápidas de la pantalla *Inicio*. |
| **RF-02** | Funcional | Dividir actividades complejas en pasos sencillos y numerados con control de longitud. | Botones `Más breve`, `Normal` y `Más detallada` en la cabecera de cada respuesta. |
| **RF-03** | Funcional (DUA) | **Adaptación multimodal de la respuesta** según el perfil de aprendizaje del estudiante. | Pestañas interactivas en cada respuesta: `1. Paso a paso (Texto)`, `2. Con Imágenes`, `3. Escuchar Audio`, `4. Ver Video`. |
| **RF-04** | Funcional (RAG) | Integración de **repositorios educativos estructurados** y guardado en biblioteca personal. | Pestaña `Recursos` con filtros por formato + botón `Agregar recurso al repositorio` + guardado en `Mis estrategias`. |
| **RF-05** | Funcional | Valoración de claridad, utilidad y satisfacción. | Módulo al pie de cada respuesta con 3 opciones claras y anónimas. |
| **RNF-01** | No Funcional | Privacidad y protección de datos personales. | Uso sin datos sensibles, historial privado y valoraciones anónimas (descrito en la pestaña *Ayuda*). |
| **RNF-02** | No Funcional | Transparencia ética de la IA y rol complementario. | Aviso fijo en pie de página y sección *"Lo que el asistente no hace"* en *Ayuda*. |
| **RA-01** | Accesibilidad | Cumplimiento de criterios **WCAG 2.2** y Lectura Fácil. | Menú de ajustes (`⚙️`) con selector de fuente (`Normal`, `Grande`, `Muy grande`), `Contraste alto`, navegación por teclado (`Tab`/`Enter`) y una idea principal por bloque. |

---

## 4. Planificación por Sprints con Scrum (Marco CDIO)

| Sprint | Fase CDIO | Entregables Principales |
| :--- | :--- | :--- |
| **Sprint 1** | **Concepción** | Revisión documental, encuestas/entrevistas, definición de la Matriz de Requerimientos (Funcionales, No Funcionales, WCAG 2.2 y DUA). |
| **Sprint 2** | **Diseño** | Prototipado UI/UX en Figma de las 4 vistas (*Inicio*, *Recursos*, *Mis estrategias*, *Ayuda*) validando baja carga cognitiva y lectura fácil. |
| **Sprint 3** | **Implementación I** | Desarrollo del Frontend accesible (WCAG 2.2: ajuste de fuente, alto contraste, teclado) y estructura JSON de los Repositorios Educativos. |
| **Sprint 4** | **Implementación II** | Integración del módulo conversacional con IA, selector multimodal (Texto, Pictogramas, Audio TTS, Video con subtítulos) y niveles de detalle (*Breve/Normal/Detallada*). |
| **Sprint 5** | **Evaluación** | Pruebas de usabilidad con estudiantes, recolección de métricas del módulo de retroalimentación (claridad, utilidad y satisfacción) y ajustes iterativos. |
