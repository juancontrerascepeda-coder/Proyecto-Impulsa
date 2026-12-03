# Matriz de Compatibilidad, Pruebas y Registro de Cambios — Impulsa

## 1. Compatibilidad comprobada

### Navegadores y dispositivos evaluados
- **Chromium / Google Chrome Desktop (1440×900 px)**: navegación completa por teclado (`Tab` / `Shift+Tab` / `Enter`), foco visible (`2px solid`), lectura de regiones `aria-live`, modo de alto contraste con bordes de `2 px`, ampliación tipográfica (`16 px`, `18,5 px`, `21 px` sin bloqueo de zoom del navegador) y flujo completo del chat pedagógico.
- **Vista móvil responsiva (390×844 px)**: verificación de ausencia de desbordamiento horizontal, botones apilables y controles accesibles al tacto.
- **Firefox / Microsoft Edge modernos**: compatibilidad estándar con HTML5 semántico, CSS Grid/Flexbox, `SpeechSynthesis` y carga de tipografía (`Lexend`, `Lora`, `Atkinson Hyperlegible`).
- **Dictado y comando de voz (`SpeechRecognition` / `webkitSpeechRecognition`)**: compatibilidad progresiva en Chrome y Edge de escritorio/Android; en navegadores sin API de reconocimiento de voz, la interfaz informa de forma clara cómo continuar mediante entrada de texto o adjuntos.

### Tecnologías de apoyo y marco WCAG 2.2 AA
- **Lectores de pantalla (NVDA / lectores compatibles con WAI-ARIA)**: se verificaron regiones `aria-live="polite"` y `aria-live="assertive"`, atributos `role="status"`, `role="alert"`, `aria-pressed`, `aria-expanded`, `aria-disabled="true"` (conservando foco de teclado en funciones aún no conectadas al backend) y encabezados jerárquicos (`h1`–`h3`) mediante inspección del árbol de accesibilidad en Chromium.
- **Criterio normativo**: WCAG 2.2 nivel AA se adopta como referencia continua de evaluación. Los controles opcionales de personalización (tamaño `16 px` / `18,5 px` / `21 px`, alto contraste `2 px`, fuente de lectura ponderada `Atkinson Hyperlegible` y reducción de animaciones) complementan, pero no reemplazan ni garantizan por sí solos el cumplimiento de las WCAG 2.2 AA.
- **No certificación**: la etiqueta *Lectura Fácil* describe un estilo de redacción claro y paso a paso dentro del prototipo, y no constituye una certificación oficial del contenido.

---

## 2. Umbral de referencia de tiempos de respuesta (Pre-piloto)
- **Umbral de referencia configurado**: `5000 ms` (`5 s`) configurable desde el panel administrativo (`/api/admin/config`).
- **Tiempos límite de red (`AbortController`)**: chat `25 000 ms`, generación de pautas `18 000 ms`, API general `12 000 ms`, supresión controlada `20 000 ms`.
- **Registro y UX**: el servidor registra `[metrics] /api/chat/message latencyMs=... thresholdMs=... withinThreshold=...`; si una consulta supera el umbral, el tutor muestra un aviso comprensible sin imponer límites de tiempo para escribir, leer ni revisar respuestas.

---

## 3. Registro de modificaciones, pruebas y pendientes

| Fecha | Componente / Área | Cambio o verificación | Estado | Pendientes conocidos |
|---|---|---|---|---|
| 2026-11-16 | Arquitectura en 4 componentes | Separación en Presentación (`components/`), Lógica (`applicationLogic.ts`), IA Backend (`server.ts` + `aiPromptBuilder.ts` + `arasaacRepository.ts`) y Gobernanza (`dataGovernanceService.ts`, Ley 1581). | Verificado | — |
| 2026-11-16 | Accesibilidad WCAG 2.2 AA | Alturas tipográficas `16 px / 18,5 px / 21 px`, alto contraste opcional con bordes `2 px` en tarjetas y controles, fuente `Atkinson Hyperlegible` opcional y reversible, botón «Restablecer predeterminado» y regiones `aria-live`. | Verificado | Validar manualmente con lector NVDA instalado en Windows durante sesión de prueba piloto. |
| 2026-11-16 | Modalidades pendientes de backend | Marcado explícito con `aria-disabled="true"` y etiqueta «No disponible · Sin backend» para **Video LSC**, **Audio MP3 descargable** y **generación pagada de pictogramas/video** (`ENABLE_PAID_MEDIA=false`). | Verificado | Conectar microservicio de interpretación LSC, TTS descargable y cuota pagada de imagen/video si se habilita en producción. |
| 2026-11-16 | Administración y canales oficiales | Endpoints `/api/config` y `/api/admin/config` + panel en `Recursos` para editar umbral de latencia, perfil predeterminado y canales institucionales verificados. | Verificado | — |
