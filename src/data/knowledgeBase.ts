import type { CategoryKey, EducationalResource, PedagogicalResponse } from '../types/impulsa.ts';

export const BASE_CONOCIMIENTO: Record<CategoryKey, PedagogicalResponse> = {
  tiempo: {
    categoria: 'tiempo',
    categoriaLabel: 'ORGANIZAR MI TIEMPO',
    titulo: 'Cómo organizar tu sesión de estudio sin agobiarte',
    ideaPrincipal: 'No intentes estudiar todo el mismo día. Estudia en bloques cortos de 20 minutos con descansos de 5 minutos.',
    pasos: {
      breve: [
        'Elige una sola materia o tarea para hoy.',
        'Pon un temporizador de 20 minutos y estudia sin distracciones.',
        'Descansa 5 minutos lejos de la pantalla.'
      ],
      normal: [
        'Elige una sola tarea prioritaria para empezar hoy y guarda el resto.',
        'Prepara tu espacio: deja sobre la mesa solo lo que vas a usar.',
        'Activa un reloj de 20 minutos y concéntrate únicamente en el primer paso.',
        'Cuando suene la alarma, descansa 5 minutos: toma agua o estírate.',
        'Marca con un visto bueno (✓) lo que lograste avanzar.'
      ],
      detallada: [
        'Paso 1 — Elige tu prioridad: Revisa tus entregas de la semana y escoge solo una tarea para esta hora. Evita hacer varias cosas a la vez.',
        'Paso 2 — Despeja tu mesa y pantalla: Cierra pestañas que no necesites y silencia notificaciones durante 20 minutos.',
        'Paso 3 — Bloque corto (Técnica Pomodoro adaptada): Trabaja durante 20 minutos seguidos en una meta pequeña (por ejemplo, leer 2 páginas o hacer 2 ejercicios).',
        'Paso 4 — Pausa activa de 5 minutos: Levántate, respira profundo y descansa la vista antes de decidir si harás otro bloque.',
        'Paso 5 — Registro positivo: Anota qué parte terminaste para ver tu progreso real.'
      ]
    },
    pictogramas: [
      { id: 't-1', icono: '🎯', titulo: '1. Una sola tarea', texto: 'Escoge solo 1 tema para empezar hoy.', color: 'border-amber-400 bg-amber-50' },
      { id: 't-2', icono: '⏲️', titulo: '2. Reloj de 20 min', texto: 'Trabaja un bloque corto sin interrupciones.', color: 'border-blue-400 bg-blue-50' },
      { id: 't-3', icono: '🧘', titulo: '3. Pausa de 5 min', texto: 'Descansa la mente, toma agua y estírate.', color: 'border-emerald-400 bg-emerald-50' },
      { id: 't-4', icono: '⭐', titulo: '4. Marca tu avance', texto: 'Felicítate y anota lo que lograste terminar.', color: 'border-purple-400 bg-purple-50' }
    ],
    audioScript: {
      guion: 'Hola. Vamos a organizar tu tiempo paso a paso. Primero: no hagas muchas cosas a la vez, elige solo una tarea. Segundo: activa un reloj de veinte minutos y concéntrate en la primera acción. Tercero: cuando suene el timbre, haz una pausa de cinco minutos lejos de la pantalla. Cuarto: anota lo que lograste. ¡Tú puedes lograrlo!',
      velocidadRecomendada: 0.9
    },
    videoCapsule: [
      {
        step: 1,
        title: 'Paso 1: Una sola tarea prioritaria',
        icon: '🎯',
        subtitle: 'Elige solo una actividad sobre tu escritorio. Guarda las demás libretas.',
        signLanguageDesc: 'Gesto de seleccionar un solo objeto con ambas manos y apartar el resto suavemente.',
        actionTip: 'Escribe el nombre de la tarea en un papel adhesivo frente a ti.'
      },
      {
        step: 2,
        title: 'Paso 2: Activa el reloj de 20 minutos',
        icon: '⏱️',
        subtitle: 'Programa 20 minutos en el temporizador o en tu teléfono en modo no molestar.',
        signLanguageDesc: 'Gesto de señalar el reloj en la muñeca y formar el número 20 con los dedos.',
        actionTip: 'Mantén la vista solo en tu ejercicio o lectura.'
      },
      {
        step: 3,
        title: 'Paso 3: Pausa activa y relajación',
        icon: '🥤',
        subtitle: 'Al sonar el reloj, ponte de pie, bebe un vaso con agua fresca y relaja tus hombros.',
        signLanguageDesc: 'Gesto de respiración profunda con manos sobre el pecho y ademán de beber agua.',
        actionTip: 'No uses redes sociales en el descanso para no fatigarte.'
      },
      {
        step: 4,
        title: 'Paso 4: Marca tu avance con un visto',
        icon: '✅',
        subtitle: 'Dibuja una marca de completado. Has completado tu primer bloque con éxito.',
        signLanguageDesc: 'Gesto de pulgar arriba y trazado de una marca de verificación en el aire.',
        actionTip: 'Si te sientes bien, puedes iniciar un segundo bloque.'
      }
    ],
    recursosRelacionadosIds: ['repo-1', 'repo-2', 'repo-9']
  },
  instruccion: {
    categoria: 'instruccion',
    categoriaLabel: 'ENTENDER UNA INSTRUCCIÓN',
    titulo: 'Cómo entender exactamente qué te pide una consigna escolar',
    ideaPrincipal: 'Toda instrucción académica tiene tres partes: qué debes hacer (el verbo), sobre qué tema y en qué formato entregarlo.',
    pasos: {
      breve: [
        'Lee la instrucción completa una vez con calma.',
        'Subraya el verbo principal (por ejemplo: resumir, comparar, explicar).',
        'Anota qué debes entregar y la fecha límite.'
      ],
      normal: [
        'Lee la instrucción despacio y separa cada oración en un renglón distinto.',
        'Busca la palabra de acción (verbo): ¿te pide resumir, dar tu opinión, hacer un esquema o resolver problemas?',
        'Identifica el tema central: ¿sobre qué lectura o clase trata?',
        'Revisa el formato de entrega: ¿es un documento, una presentación, un audio o un cuestionario?',
        'Si una palabra no se entiende, pregúntame qué significa o consulta con tu docente.'
      ],
      detallada: [
        'Paso 1 — Divide el texto: Si el profesor escribió un párrafo largo, sepáralo en frases cortas con viñetas.',
        'Paso 2 — Resalta con color el verbo clave: «Explicar» significa contar el cómo y el porqué con tus palabras; «Comparar» significa mencionar semejanzas y diferencias.',
        'Paso 3 — Ubica los requisitos concretos: ¿Cuántas páginas o puntos pide? ¿Qué materiales de clase debes usar?',
        'Paso 4 — Comprueba la fecha y el lugar de entrega (Moodle, Classroom o en clase).',
        'Paso 5 — Valida tu comprensión: Escribe en una frase sencilla «Lo que tengo que hacer es...» antes de empezar.'
      ]
    },
    pictogramas: [
      { id: 'i-1', icono: '✂️', titulo: '1. Separar en frases', texto: 'Corta el texto largo en oraciones cortas.', color: 'border-purple-400 bg-purple-50' },
      { id: 'i-2', icono: '🖍️', titulo: '2. Subrayar el verbo', texto: 'Identifica si pide resumir, comparar o crear.', color: 'border-pink-400 bg-pink-50' },
      { id: 'i-3', icono: '📋', titulo: '3. Ver requisitos', texto: 'Revisa extensión, formato y fecha límite.', color: 'border-blue-400 bg-blue-50' },
      { id: 'i-4', icono: '🙋', titulo: '4. Aclarar dudas', texto: 'Si una palabra no es clara, pide orientación.', color: 'border-emerald-400 bg-emerald-50' }
    ],
    audioScript: {
      guion: 'Descifrar una instrucción es como resolver una pista. Paso uno: lee con calma y separa las frases largas. Paso dos: busca el verbo. Si dice resumir, escribe solo lo esencial; si dice comparar, busca parecidos y diferencias. Paso tres: confirma en qué formato lo entregas. Si tienes dudas, estamos para ayudarte.',
      velocidadRecomendada: 0.95
    },
    videoCapsule: [
      {
        step: 1,
        title: 'Paso 1: Desglosar el párrafo',
        icon: '📄',
        subtitle: 'Copia la instrucción y dale saltos de línea para que no sea un bloque denso.',
        signLanguageDesc: 'Manos extendidas abriendo un espacio entre líneas horizontales.',
        actionTip: 'Usa resaltador amarillo en la frase principal.'
      },
      {
        step: 2,
        title: 'Paso 2: Detectar el verbo de acción',
        icon: '🔍',
        subtitle: 'Ubica la palabra de acción: Explicar, Analizar, Sintetizar u Opinar.',
        signLanguageDesc: 'Gesto de lupa frente a los ojos y señalar con el dedo índice.',
        actionTip: 'Escribe al margen con tus propias palabras qué significa ese verbo.'
      },
      {
        step: 3,
        title: 'Paso 3: Verificar criterios de evaluación',
        icon: '📊',
        subtitle: 'Revisa la rúbrica o lista de cotejo: ¿cuántos puntos vale cada parte?',
        signLanguageDesc: 'Gesto de revisar una lista y confirmar ítems.',
        actionTip: 'Anota en una esquina el puntaje máximo.'
      },
      {
        step: 4,
        title: 'Paso 4: Formular en una frase propia',
        icon: '💡',
        subtitle: 'Formula: «Mi meta es hacer un trabajo sobre X con extensión Y».',
        signLanguageDesc: 'Gesto de bombilla que se enciende sobre la frente.',
        actionTip: '¡Listo! Ahora tienes claro el camino.'
      }
    ],
    recursosRelacionadosIds: ['repo-3', 'repo-4', 'repo-6']
  },
  tarea: {
    categoria: 'tarea',
    categoriaLabel: 'PLANIFICAR UNA TAREA',
    titulo: 'Cómo dividir una tarea compleja en pasos sencillos',
    ideaPrincipal: 'No necesitas terminar toda la tarea hoy. Si la divides en 4 pasos pequeños, es mucho más fácil empezar.',
    pasos: {
      breve: [
        'Lee qué te pide la tarea y reúne tu material.',
        'Escribe 3 ideas principales en borrador.',
        'Redacta o arma tu entrega paso a paso y revísala.'
      ],
      normal: [
        'Entiende la meta: escribe en una sola línea de qué trata tu tarea.',
        'Reúne los materiales: abre tus apuntes, lecturas o recursos del repositorio que vas a necesitar.',
        'Haz una lluvia de 3 ideas principales sin preocuparte todavía por que quede perfecto.',
        'Desarrolla una idea a la vez siguiendo un orden claro (Inicio, Desarrollo y Conclusión).',
        'Revisa tu trabajo con calma antes de enviarlo.'
      ],
      detallada: [
        'Paso 1 — Define el objetivo en una frase: Por ejemplo, «Escribir una página sobre las causas del cambio climático».',
        'Paso 2 — Busca tu material de apoyo: Selecciona solo 1 o 2 fuentes confiables del repositorio educativo para no saturarte de información.',
        'Paso 3 — Crea un esqueleto o guion pequeño: Anota 3 subtítulos o preguntas que responderás en tu tarea.',
        'Paso 4 — Completa cada sección por separado: Concéntrate primero en el punto 1; cuando termines, pasa al punto 2.',
        'Paso 5 — Revisión final accesible: Escucha tu propio texto en voz alta para notar si se entiende bien y súbelo a tu plataforma.'
      ]
    },
    pictogramas: [
      { id: 'k-1', icono: '🧭', titulo: '1. Definir la meta', texto: 'Escribe en una frase corta qué vas a hacer.', color: 'border-blue-400 bg-blue-50' },
      { id: 'k-2', icono: '📚', titulo: '2. Reunir material', texto: 'Ten a mano solo 1 o 2 apuntes claros.', color: 'border-amber-400 bg-amber-50' },
      { id: 'k-3', icono: '🧩', titulo: '3. Dividir en 3 partes', texto: 'Avanza parte por parte: Inicio, Medio y Final.', color: 'border-purple-400 bg-purple-50' },
      { id: 'k-4', icono: '🚀', titulo: '4. Revisar y enviar', texto: 'Comprueba los pasos con la lista y entrega.', color: 'border-emerald-400 bg-emerald-50' }
    ],
    audioScript: {
      guion: 'Dividir una tarea es la mejor forma de no sentir estrés. Primer paso: escribe la meta en una oración simple. Segundo paso: ten sobre tu mesa solo dos lecturas o apuntes. Tercer paso: escribe tres ideas clave en borrador. Cuarto paso: revisa con una lista de chequeo y sube tu tarea.',
      velocidadRecomendada: 0.95
    },
    videoCapsule: [
      {
        step: 1,
        title: 'Paso 1: Escribir la meta en una línea',
        icon: '✍️',
        subtitle: 'Define claramente el producto final: un ensayo, un cartel o un mapa conceptual.',
        signLanguageDesc: 'Movimiento de escritura con mano dominante sobre la palma extendida.',
        actionTip: 'Mantén la frase visible en todo momento.'
      },
      {
        step: 2,
        title: 'Paso 2: Filtrar las fuentes de información',
        icon: '📖',
        subtitle: 'Elige solo 1 o 2 lecturas sugeridas en el aula virtual para no abrumarte.',
        signLanguageDesc: 'Gesto de seleccionar dos libros y abrir solo el prioritario.',
        actionTip: 'Evita abrir 20 pestañas en el navegador.'
      },
      {
        step: 3,
        title: 'Paso 3: Estructura en 3 bloques',
        icon: '🧱',
        subtitle: 'Divide en: Introducción (de qué trata), Desarrollo (los datos) y Conclusión.',
        signLanguageDesc: 'Manos apilando tres bloques imaginarios de abajo hacia arriba.',
        actionTip: 'Escribe un párrafo para cada bloque.'
      },
      {
        step: 4,
        title: 'Paso 4: Lista de verificación antes de subir',
        icon: '📤',
        subtitle: 'Revisa que tu nombre esté colocado, el formato sea PDF y el archivo abra bien.',
        signLanguageDesc: 'Gesto de comprobar ítems y simular envío con la mano en trayectoria ascendente.',
        actionTip: 'Guarda una copia en tu carpeta de estudio.'
      }
    ],
    recursosRelacionadosIds: ['repo-5', 'repo-6', 'repo-2']
  },
  autonomo: {
    categoria: 'autonomo',
    categoriaLabel: 'APRENDER POR MI CUENTA',
    titulo: 'Estrategias para estudiar a tu propio ritmo según cómo entiendes mejor',
    ideaPrincipal: 'Cada persona aprende diferente: puedes transformar un texto largo en dibujos, en un audio grabado por ti o en tarjetas cortas.',
    pasos: {
      breve: [
        'Elige tu canal favorito: visual (dibujos), auditivo (voz) o práctico (ejemplos).',
        'Extrae solo las 3 ideas más importantes del tema.',
        'Explica el tema con tus propias palabras.'
      ],
      normal: [
        'Identifica cómo te sientes más cómodo hoy: leyendo pasos cortos, viendo esquemas, escuchando o mirando un video.',
        'Si el texto es muy largo, divídelo por subtítulos y lee solo una sección a la vez.',
        'Transforma la información: haz un mapa visual con flechas o grábate explicando la idea en un audio de 1 minuto.',
        'Usa ejemplos de la vida diaria para conectar lo que estás estudiando.',
        'Pon a prueba lo aprendido respondiendo 2 preguntas sencillas.'
      ],
      detallada: [
        'Paso 1 — Escoge tu modalidad DUA: Si te cansa leer mucho texto, activa el modo «Imágenes» o «Escuchar Audio» en Impulsa.',
        'Paso 2 — Aplica la regla de las 3 ideas: De cualquier tema, anota únicamente los 3 conceptos clave con palabras sencillas.',
        'Paso 3 — Crea tu propio apoyo visual o sonoro: Dibuja un esquema con iconos o explica el tema en voz alta como si se lo contaras a un compañero.',
        'Paso 4 — Relaciona con algo que ya conoces: Busca un ejemplo cotidiano para recordar mejor el concepto.',
        'Paso 5 — Guarda la estrategia que mejor te funcionó en «Pautas de estudio» para usarla en tu próxima materia.'
      ]
    },
    pictogramas: [
      { id: 'a-1', icono: '🎨', titulo: '1. Elige tu formato', texto: 'Usa imágenes, audio, video o texto corto.', color: 'border-emerald-400 bg-emerald-50' },
      { id: 'a-2', icono: '🔑', titulo: '2. Tres ideas clave', texto: 'Quédate solo con lo esencial del tema.', color: 'border-amber-400 bg-amber-50' },
      { id: 'a-3', icono: '🗣️', titulo: '3. Con tus palabras', texto: 'Explícalo en voz alta o con un dibujo.', color: 'border-blue-400 bg-blue-50' },
      { id: 'a-4', icono: '💾', titulo: '4. Guarda la estrategia', texto: 'Consérvala en tu biblioteca personal.', color: 'border-purple-400 bg-purple-50' }
    ],
    audioScript: {
      guion: 'El aprendizaje autónomo significa encontrar tu propio método. Si eres visual, haz mapas con dibujos y colores. Si eres auditivo, graba notas de voz resumiendo el tema. Lo más importante: quédate con tres ideas principales y explícalas con tus propias palabras.',
      velocidadRecomendada: 0.95
    },
    videoCapsule: [
      {
        step: 1,
        title: 'Paso 1: Diagnosticar tu canal preferido',
        icon: '🧠',
        subtitle: 'Prueba cambiar entre Texto, Imágenes o Audio para ver con cuál comprendes más rápido.',
        signLanguageDesc: 'Gesto de alternar las palmas hacia arriba mostrando diferentes opciones.',
        actionTip: 'No hay un estilo único; cambia según la materia.'
      },
      {
        step: 2,
        title: 'Paso 2: La regla de oro de las 3 ideas',
        icon: '💡',
        subtitle: 'Ningún cerebro memoriza 10 páginas a la vez. Reduce a 3 puntos nucleares.',
        signLanguageDesc: 'Mano levantando 3 dedos con firmeza y mirada de concentración.',
        actionTip: 'Escribe cada punto en una tarjeta separada.'
      },
      {
        step: 3,
        title: 'Paso 3: Auto-explicación o Técnica Feynman',
        icon: '🎙️',
        subtitle: 'Grábate un mensaje de voz de 60 segundos explicando la idea como si fuera a un amigo.',
        signLanguageDesc: 'Mano cerca de la boca simulando un micrófono y gesticulación explicativa.',
        actionTip: 'Si te trabas en una parte, ahí está lo que necesitas repasar.'
      },
      {
        step: 4,
        title: 'Paso 4: Consolidar en Pautas de estudio',
        icon: '📁',
        subtitle: 'Guarda esta técnica para cuando tengas exámenes parciales o finales.',
        signLanguageDesc: 'Gesto de guardar un documento en una carpeta y cerrarla con satisfacción.',
        actionTip: 'Revisa tu colección antes de cada evaluación.'
      }
    ],
    recursosRelacionadosIds: ['repo-7', 'repo-8', 'repo-10']
  }
};

export const INITIAL_REPOSITORIO: EducationalResource[] = [
  {
    id: 'repo-1',
    categoria: 'tiempo',
    modalidad: 'imagen',
    icono: '⏱️',
    titulo: 'Tablero visual Pomodoro adaptado (20 min trabajo / 5 min descanso)',
    fuente: 'Repositorio ARASAAC / Apoyo DUA',
    descripcion: 'Secuencia de pictogramas claros para organizar bloques cortos de concentración sin agotamiento mental.',
    ideaPrincipal: 'Temporizador visual que marca con colores cuándo trabajar y cuándo descansar.',
    lmsCompatibility: ['Moodle', 'Google Classroom'],
    validadorDocente: 'Equipo de Diseño Universal Impulsa'
  },
  {
    id: 'repo-2',
    categoria: 'tiempo',
    modalidad: 'texto',
    icono: '📅',
    titulo: 'Plantilla de agenda semanal en Lectura Fácil (Max. 3 prioridades/día)',
    fuente: 'Guía Docente / LMS Accesible',
    descripcion: 'Documento descargable con casillas amplias y tipografía Lexend para evitar la saturación visual.',
    ideaPrincipal: 'Planifica solo 3 tareas importantes por día para cumplir tus metas sin estrés.',
    lmsCompatibility: ['Moodle', 'Google Classroom', 'Canvas'],
    validadorDocente: 'Comité de Inclusión Educativa'
  },
  {
    id: 'repo-3',
    categoria: 'instruccion',
    modalidad: 'audio',
    icono: '🎧',
    titulo: 'Audio-guía: Cómo interpretar los verbos clave de un examen',
    fuente: 'Repositorio REA / Recursos Abiertos',
    descripcion: 'Cápsula sonora de 2 minutos que ejemplifica qué significa comparar, argumentar, describir y justificar.',
    ideaPrincipal: 'Aprende a reconocer qué esperan los profesores según la palabra inicial de la consigna.',
    lmsCompatibility: ['Moodle', 'Google Classroom'],
    validadorDocente: 'Prof. Lenguaje y Comunicación'
  },
  {
    id: 'repo-4',
    categoria: 'instruccion',
    modalidad: 'imagen',
    icono: '🔍',
    titulo: 'Diccionario visual de consignas académicas (Infografía con pictogramas)',
    fuente: 'ARASAAC + Cátedra DUA',
    descripcion: 'Tarjetas gráficas con ejemplos visuales de lo que se debe entregar en cada tipo de actividad escolar.',
    ideaPrincipal: 'Asocia cada orden del profesor con un icono y un ejemplo concreto.',
    lmsCompatibility: ['Google Classroom', 'Canvas'],
    validadorDocente: 'Especialista en Educación Diferencial'
  },
  {
    id: 'repo-5',
    categoria: 'tarea',
    modalidad: 'video',
    icono: '🎬',
    titulo: 'Cápsula de video: Cómo dividir un ensayo o informe en 4 etapas',
    fuente: 'Cápsulas REA con Subtítulos y LSE',
    descripcion: 'Demostración animada con subtítulos contrastados y lengua de señas para pasar de una página en blanco al texto final.',
    ideaPrincipal: 'Elabora un informe paso a paso sin bloquearte.',
    lmsCompatibility: ['Moodle', 'Google Classroom', 'Canvas'],
    validadorDocente: 'Coordinación Pedagógica'
  },
  {
    id: 'repo-6',
    categoria: 'tarea',
    modalidad: 'texto',
    icono: '✅',
    titulo: 'Lista de verificación (Checklist) antes de entregar en Moodle/Classroom',
    fuente: 'Protocolos de Evaluación Formativa',
    descripcion: '5 preguntas de confirmación: formato del archivo, lectura de rúbrica, portada, ortografía y botón de envío.',
    ideaPrincipal: 'Revisión rápida de 3 minutos para asegurar tu calificación.',
    lmsCompatibility: ['Moodle', 'Google Classroom'],
    validadorDocente: 'Tutor de Aprendizaje'
  },
  {
    id: 'repo-7',
    categoria: 'autonomo',
    modalidad: 'imagen',
    icono: '🗺️',
    titulo: 'Plantilla de Mapa Mental con código cromático e iconos',
    fuente: 'Repositorio Visual Thinking DUA',
    descripcion: 'Esquema radial para sintetizar lecturas densas mediante ramas de colores y dibujos clave.',
    ideaPrincipal: 'Organiza conceptos complejos en un vistazo visual agradable.',
    lmsCompatibility: ['Google Classroom', 'Canvas'],
    validadorDocente: 'Especialista en Diseño Universal del Aprendizaje'
  },
  {
    id: 'repo-8',
    categoria: 'autonomo',
    modalidad: 'audio',
    icono: '🎙️',
    titulo: 'Técnica de la auto-grabación de 60 segundos (Nota de voz explicativa)',
    fuente: 'Biblioteca de Aprendizaje Autónomo',
    descripcion: 'Metodología paso a paso para consolidar memoria de largo plazo explicando con tus propias palabras.',
    ideaPrincipal: 'Si puedes explicarlo en un minuto, significa que lo comprendiste.',
    lmsCompatibility: ['Moodle', 'Google Classroom'],
    validadorDocente: 'Pedagogía e Inclusión Educativa'
  },
  {
    id: 'repo-9',
    categoria: 'tiempo',
    modalidad: 'video',
    icono: '🎥',
    titulo: 'Video demostrativo: Manejo del reloj visual para el estudio enfocado',
    fuente: 'Canal REA Inclusión',
    descripcion: 'Cómo usar alarmas no estridentes y timers de arena o digitales para reducir la ansiedad por el tiempo.',
    ideaPrincipal: 'El tiempo se ve y se siente sin sobresaltos.',
    lmsCompatibility: ['Google Classroom'],
    validadorDocente: 'Equipo Impulsa'
  },
  {
    id: 'repo-10',
    categoria: 'autonomo',
    modalidad: 'texto',
    contentType: 'general',
    icono: '📝',
    titulo: 'Guía de Lectura Fácil: Técnicas para recordar conceptos sin memorizar',
    fuente: 'Asociación de Lectura Fácil',
    descripcion: 'Estrategias de asociación mnemotécnica, analogías cotidianas y preguntas guía.',
    ideaPrincipal: 'Aprender entendiendo la utilidad en el mundo real.',
    lmsCompatibility: ['Moodle', 'Canvas'],
    validadorDocente: 'Comité Editorial Lectura Fácil'
  },
  {
    id: 'repo-11',
    categoria: 'instruccion',
    modalidad: 'texto',
    contentType: 'tutorial_comparativo',
    icono: '📊',
    titulo: 'Tutorial interactivo: Cómo generar un cuadro comparativo paso a paso',
    fuente: 'Administración Pedagógica Impulsa',
    descripcion: 'Aprende a comparar dos temas o conceptos ordenando sus criterios en columnas claras. Incluye tabla interactiva para practicar.',
    ideaPrincipal: 'Un cuadro comparativo muestra en qué se parecen y en qué se diferencian dos ideas de un solo vistazo.',
    lmsCompatibility: ['Moodle', 'Google Classroom', 'Canvas'],
    validadorDocente: 'Administración Impulsa · DUA',
    tutorialSteps: [
      'Elige los dos temas o conceptos que quieres comparar (por ejemplo: Resumen vs. Mapa mental).',
      'Escribe 3 o 4 criterios claros en la primera columna (¿Para qué sirve?, ¿Cómo se ve?, ¿Cuándo usarlo?).',
      'Completa cada columna con frases muy cortas, sin párrafos largos.',
      'Revisa la fila final y marca qué opción te ayuda más hoy.'
    ],
    comparativeTable: {
      titulo: 'Ejemplo práctico: Resumen lineal vs. Cuadro comparativo',
      instruccion: 'Activa el «Modo Práctica Interactiva» para editar las celdas o añadir tu propio criterio de comparación.',
      columnas: ['Criterio', 'Resumen tradicional', 'Cuadro comparativo'],
      filas: [
        {
          criterio: 'Objetivo principal',
          valorA: 'Contar las ideas principales en orden de lectura.',
          valorB: 'Ver diferencias y parecidos de un vistazo.',
          pista: 'Piensa si necesitas narrar o contrastar dos conceptos.'
        },
        {
          criterio: 'Carga visual',
          valorA: 'Párrafos continuos; requiere leer línea por línea.',
          valorB: 'Celdas cortas organizadas por columnas.',
          pista: 'Las celdas reducen el cansancio visual.'
        },
        {
          criterio: 'Cuándo conviene usarlo',
          valorA: 'Para comprender una historia o proceso cronológico.',
          valorB: 'Para estudiar exámenes que comparan teorías, épocas o métodos.',
          pista: 'Úsalo cuando la consigna diga «compara» o «diferencia».'
        }
      ]
    }
  },
  {
    id: 'repo-12',
    categoria: 'autonomo',
    modalidad: 'texto',
    contentType: 'texto_psicosocial',
    icono: '🧠',
    titulo: 'Texto simple estructurado psicosocialmente: Cómo aprende tu mente sin bloqueo',
    fuente: 'Equipo Psicosocial e Inclusión Impulsa',
    descripcion: 'Lectura breve y amable que cuida tu estado emocional al estudiar: valida el cansancio, divide las ideas y propone una pausa consciente.',
    ideaPrincipal: 'Tu cerebro aprende mejor cuando se siente seguro, tranquilo y avanza en pasos pequeños.',
    lmsCompatibility: ['Moodle', 'Google Classroom'],
    validadorDocente: 'Pedagogía e Inclusión Impulsa',
    psychosocialGuide: {
      climaCalma: 'Antes de leer: suelta los hombros y respira hondo una vez. No necesitas entenderlo todo en el primer minuto; aprender toma pequeños intentos.',
      metaAprendizaje: 'Hoy vas a descubrir por qué a veces te bloqueas al estudiar y cómo retomar la calma en 3 pasos cortos.',
      bloquesSimples: [
        '1. El bloqueo no es falta de capacidad: cuando una tarea parece enorme, tu cerebro activa una señal de alerta y prefiere evitarla.',
        '2. Cambiar el tamaño de la meta calma la alerta: si en lugar de «estudiar todo el capítulo» dices «leer 1 subtítulo», la tensión baja enseguida.',
        '3. Tu ritmo es válido: descansar 5 minutos o pedir una explicación visual ayuda a fijar la memoria más que forzarte horas seguidas.'
      ],
      pausaEmocional: 'Detente un segundo y pregúntate con amabilidad: ¿Cómo siento mi nivel de energía ahora mismo? Elige abajo cómo te sientes para recibir una sugerencia.',
      refuerzoPositivo: '¡Muy bien! Haber leído hasta aquí ya cuenta como progreso real. Ahora elige solo un paso pequeño para continuar.'
    }
  },
  {
    id: 'repo-13',
    categoria: 'tarea',
    modalidad: 'imagen',
    contentType: 'imagen_educativa',
    icono: '🖼️',
    titulo: 'Imagen educativa DUA: Ruta visual en 4 pasos para empezar cualquier tarea',
    fuente: 'Diseño Visual Accesible Impulsa',
    descripcion: 'Esquema gráfico de alto contraste con pasos claros y texto alternativo completo para guiar el inicio de actividades sin saturación.',
    ideaPrincipal: 'Mirar una ruta visual de 4 bloques reduce la ansiedad ante la página en blanco.',
    lmsCompatibility: ['Moodle', 'Google Classroom', 'Canvas'],
    validadorDocente: 'Diseño Universal Impulsa',
    imageAsset: {
      url: "data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 800 380'%3E%3Crect width='800' height='380' rx='24' fill='%23f8fafc'/%3E%3Ctext x='400' y='52' text-anchor='middle' font-family='Arial, sans-serif' font-size='24' font-weight='bold' fill='%230f172a'%3ERuta Visual DUA: 4 Pasos para Empezar%3C/text%3E%3Crect x='40' y='90' width='165' height='220' rx='18' fill='%23dbeafe' stroke='%232563eb' stroke-width='3'/%3E%3Ctext x='122' y='138' text-anchor='middle' font-family='Arial' font-size='34'%3E1%3C/text%3E%3Ctext x='122' y='182' text-anchor='middle' font-family='Arial' font-size='18' font-weight='bold' fill='%231e3a8a'%3ELeer la meta%3C/text%3E%3Ctext x='122' y='215' text-anchor='middle' font-family='Arial' font-size='14' fill='%231e293b'%3EQu%C3%A9 me piden%3C/text%3E%3Ctext x='122' y='236' text-anchor='middle' font-family='Arial' font-size='14' fill='%231e293b'%3Een 1 sola frase%3C/text%3E%3Crect x='225' y='90' width='165' height='220' rx='18' fill='%23fef3c7' stroke='%23d97706' stroke-width='3'/%3E%3Ctext x='307' y='138' text-anchor='middle' font-family='Arial' font-size='34'%3E2%3C/text%3E%3Ctext x='307' y='182' text-anchor='middle' font-family='Arial' font-size='18' font-weight='bold' fill='%2392400e'%3EReunir todo%3C/text%3E%3Ctext x='307' y='215' text-anchor='middle' font-family='Arial' font-size='14' fill='%231e293b'%3EApuntes y%3C/text%3E%3Ctext x='307' y='236' text-anchor='middle' font-family='Arial' font-size='14' fill='%231e293b'%3Egu%C3%ADa a la mano%3C/text%3E%3Crect x='410' y='90' width='165' height='220' rx='18' fill='%23ede9fe' stroke='%237c3aed' stroke-width='3'/%3E%3Ctext x='492' y='138' text-anchor='middle' font-family='Arial' font-size='34'%3E3%3C/text%3E%3Ctext x='492' y='182' text-anchor='middle' font-family='Arial' font-size='18' font-weight='bold' fill='%235b21b6'%3EBloque 20 min%3C/text%3E%3Ctext x='492' y='215' text-anchor='middle' font-family='Arial' font-size='14' fill='%231e293b'%3EHacer solo el%3C/text%3E%3Ctext x='492' y='236' text-anchor='middle' font-family='Arial' font-size='14' fill='%231e293b'%3Eprimer borrador%3C/text%3E%3Crect x='595' y='90' width='165' height='220' rx='18' fill='%23d1fae5' stroke='%23059669' stroke-width='3'/%3E%3Ctext x='677' y='138' text-anchor='middle' font-family='Arial' font-size='34'%3E4%3C/text%3E%3Ctext x='677' y='182' text-anchor='middle' font-family='Arial' font-size='18' font-weight='bold' fill='%23065f46'%3EPausa y check%3C/text%3E%3Ctext x='677' y='215' text-anchor='middle' font-family='Arial' font-size='14' fill='%231e293b'%3ERespirar 5 min%3C/text%3E%3Ctext x='677' y='236' text-anchor='middle' font-family='Arial' font-size='14' fill='%231e293b'%3Ey celebrar avance%3C/text%3E%3Ctext x='400' y='350' text-anchor='middle' font-family='Arial' font-size='14' fill='%23475569'%3EDiagrama accesible DUA %C2%B7 Impulsa%3C/text%3E%3C/svg%3E",
      altText: 'Diagrama horizontal en cuatro tarjetas de colores suaves: Paso 1 Leer la meta en una sola frase; Paso 2 Reunir apuntes y guía; Paso 3 Trabajar en un bloque de 20 minutos haciendo solo el primer borrador; Paso 4 Hacer una pausa de 5 minutos, respirar y celebrar el avance.',
      caption: 'Esquema visual en Lectura Fácil para reducir la sobrecarga cognitiva antes de empezar.'
    }
  }
];
