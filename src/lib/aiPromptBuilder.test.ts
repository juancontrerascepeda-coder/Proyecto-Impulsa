import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeParagraphInstruction,
  buildFallbackStrategyFromChat,
  buildParagraphInstructionUserContext,
  buildPersonalizedSystemInstruction,
  CHAT_MODELS,
  getFallbackFreeTierModel,
  isAdministrativeOrNormativeQuery,
  parseGeneratedStudyStrategy,
  parseStructuredInteractiveReply,
  resolveFreeTierGeminiModel,
  sanitizeGeminiChatHistory
} from './aiPromptBuilder.ts';
import { classifyAttachmentKind, formatFileSize } from './attachmentUtils.ts';

test('buildPersonalizedSystemInstruction injects accessibility need, custom resources, and ARASAAC context', () => {
  const prompt = buildPersonalizedSystemInstruction(
    'lectura_facil',
    [
      {
        titulo: 'Regla de 10 palabras',
        categoria: 'instruccion',
        nivelLecturaFacil: 'basico',
        contenido: 'Siempre usa ejemplos de cocina o compras diarias.'
      }
    ],
    'REPOSITORIO PEDAGÓGICO CATEGORIZADO ARASAAC:\n- [ARASAAC #2480] Subrayar el verbo'
  );

  assert.ok(prompt.includes('UNE 153101'));
  assert.ok(prompt.includes('Regla de 10 palabras'));
  assert.ok(prompt.includes('ejemplos de cocina'));
  assert.ok(prompt.includes('ARASAAC #2480'));
  assert.ok(!prompt.includes('TDAH'));
});

test('parseStructuredInteractiveReply parses valid JSON and normalizes missing optional fields', () => {
  const raw = JSON.stringify({
    resumenLecturaFacil: 'Divide tu tarea en 2 pasos cortos.',
    explicacionPrincipal: 'Vamos a hacerlo juntos sin prisas.',
    pasosInteractivos: [
      { numero: 1, emoji: '📖', accion: 'Lee el título', detalle: 'Busca la palabra clave' },
      { numero: 2, emoji: '✍️', accion: 'Anota una idea', detalle: '' }
    ],
    preguntaComprobacion: {
      pregunta: '¿Qué hacemos primero?',
      opciones: ['Leer el título', 'Cerrar el cuaderno'],
      respuestaCorrectaIndex: 0,
      retroalimentacionPositiva: '¡Exacto! Primero leemos el título.'
    },
    sugerenciaVisual: 'Un estudiante leyendo un título con lupa.'
  });

  const parsed = parseStructuredInteractiveReply(raw);
  assert.ok(parsed);
  assert.equal(parsed.pasosInteractivos.length, 2);
  assert.equal(parsed.pasosInteractivos[0].accion, 'Lee el título');
  assert.equal(parsed.preguntaComprobacion.respuestaCorrectaIndex, 0);
  assert.equal(parsed.preguntaAdaptacion, '¿Cómo entiendes mejor para seguir avanzando?');
  assert.ok(parsed.opcionesAdaptacion.length >= 3);

  const withCustomAdapt = parseStructuredInteractiveReply(
    JSON.stringify({
      resumenLecturaFacil: 'Idea corta',
      explicacionPrincipal: 'Texto claro',
      pasosInteractivos: [],
      preguntaComprobacion: {
        pregunta: '¿Listo?',
        opciones: ['Sí', 'Aún no'],
        respuestaCorrectaIndex: 0,
        retroalimentacionPositiva: 'Bien'
      },
      sugerenciaVisual: 'Dibujo',
      preguntaAdaptacion: '¿Prefieres verlo con un ejemplo o en pasos más cortos?',
      opcionesAdaptacion: [
        {
          id: 'a1',
          emoji: '🖼️',
          etiqueta: 'Con un dibujo o ejemplo',
          estiloSugerido: 'apoyo_visual',
          siguienteMensaje: 'Muéstramelo con un ejemplo visual.'
        },
        {
          id: 'a2',
          emoji: '📝',
          etiqueta: 'Con palabras más simples',
          estiloSugerido: 'lectura_facil',
          siguienteMensaje: 'Explícamelo con frases más simples.'
        }
      ]
    })
  );
  assert.ok(withCustomAdapt);
  assert.equal(withCustomAdapt.preguntaAdaptacion, '¿Prefieres verlo con un ejemplo o en pasos más cortos?');
  assert.equal(withCustomAdapt.opcionesAdaptacion.length, 2);
  assert.equal(withCustomAdapt.opcionesAdaptacion[0].estiloSugerido, 'apoyo_visual');
});

test('parseStructuredInteractiveReply returns null on invalid JSON', () => {
  assert.equal(parseStructuredInteractiveReply('not valid json'), null);
  assert.equal(parseStructuredInteractiveReply(undefined), null);
});

test('parseGeneratedStudyStrategy parses valid strategy JSON and clamps categoria fallback', () => {
  const raw = JSON.stringify({
    titulo: 'Pauta visual para fracciones',
    descripcion: 'Organiza el estudio de fracciones con dibujos de pizza.',
    categoria: 'tarea',
    formato: 'Pauta DUA · Apoyo Visual',
    pasosClave: ['Dibuja un círculo', 'Divídelo en partes iguales', 'Colorea la parte usada']
  });
  const parsed = parseGeneratedStudyStrategy(raw);
  assert.ok(parsed);
  assert.equal(parsed.categoria, 'tarea');
  assert.equal(parsed.pasosClave.length, 3);

  const unknownCat = parseGeneratedStudyStrategy(
    JSON.stringify({
      titulo: 'Pauta libre',
      descripcion: 'Descansa entre bloques.',
      categoria: 'invalida',
      formato: 'DUA',
      pasosClave: []
    })
  );
  assert.ok(unknownCat);
  assert.equal(unknownCat.categoria, 'autonomo');
  assert.equal(unknownCat.pasosClave.length, 2);
});

test('buildFallbackStrategyFromChat classifies time/instruction/task topics and tailors steps', () => {
  const strat = buildFallbackStrategyFromChat(
    [{ role: 'user', content: 'Ayúdame a organizar mi horario de estudio con descansos' }],
    'tdah_estructura'
  );
  assert.equal(strat.categoria, 'tiempo');
  assert.ok(strat.formato.includes('Bloques cortos de concentración'));
  assert.ok(!strat.formato.includes('TDAH'));
  assert.equal(strat.pasosClave.length, 3);
});

test('classifyAttachmentKind identifies documents, images, videos, and audios accurately', () => {
  assert.equal(classifyAttachmentKind('application/pdf', 'guia.pdf'), 'document');
  assert.equal(classifyAttachmentKind('', 'apuntes.md'), 'document');
  assert.equal(classifyAttachmentKind('image/png', 'esquema.png'), 'image');
  assert.equal(classifyAttachmentKind('video/mp4', 'clase.mp4'), 'video');
  assert.equal(classifyAttachmentKind('audio/mpeg', 'resumen.mp3'), 'audio');
  assert.equal(classifyAttachmentKind('application/x-msdownload', 'app.exe'), null);
  assert.equal(formatFileSize(1536), '2 KB');
});

test('isAdministrativeOrNormativeQuery detects administrative or normative requests while ignoring pure study queries', () => {
  assert.equal(
    isAdministrativeOrNormativeQuery('¿Cómo tramito una beca o certificado de matrícula?'),
    true
  );
  assert.equal(
    isAdministrativeOrNormativeQuery('¿Qué dice el reglamento estudiantil sobre homologación?'),
    true
  );
  assert.equal(
    isAdministrativeOrNormativeQuery('Ayúdame a dividir mi tarea de biología en 3 pasos'),
    false
  );
});

test('buildPersonalizedSystemInstruction enforces non-diagnostic role, clarifications, and official channel referral', () => {
  const prompt = buildPersonalizedSystemInstruction('tdah_estructura', []);
  assert.ok(prompt.includes('nunca emites diagnósticos clínicos'));
  assert.ok(prompt.includes('Si la pregunta es ambigua'));
  assert.ok(prompt.includes('canales institucionales verificados'));
});

test('CHAT_MODELS and free-tier resolvers restrict chat strictly to Gemini Free Tier models', () => {
  const ids = CHAT_MODELS.map((m) => m.id);
  assert.deepEqual(ids, ['gemini-3.1-flash-lite', 'gemini-4-hydrogen']);
  assert.equal(resolveFreeTierGeminiModel('gemini-3.1-flash-lite'), 'gemini-3.1-flash-lite');
  assert.equal(resolveFreeTierGeminiModel('gemini-4-hydrogen'), 'gemini-4-hydrogen');
  assert.equal(resolveFreeTierGeminiModel('gemini-4-argon'), 'gemini-3.1-flash-lite');
  assert.equal(resolveFreeTierGeminiModel('gemini-4-carbon'), 'gemini-3.1-flash-lite');
  assert.equal(resolveFreeTierGeminiModel(undefined), 'gemini-3.1-flash-lite');
  assert.equal(getFallbackFreeTierModel('gemini-3.1-flash-lite'), 'gemini-4-hydrogen');
  assert.equal(getFallbackFreeTierModel('gemini-4-hydrogen'), 'gemini-3.1-flash-lite');
});

test('sanitizeGeminiChatHistory enforces alternating user/model turns and strips trailing unanswered user turns', () => {
  assert.deepEqual(
    sanitizeGeminiChatHistory([
      { role: 'assistant', content: 'Saludo inicial sin pregunta previa' },
      { role: 'user', content: 'Primera duda' },
      { role: 'user', content: 'Duda repetida' },
      { role: 'assistant', content: 'Respuesta clara' },
      { role: 'user', content: 'Última pregunta fallida sin respuesta' }
    ]),
    [
      { role: 'user', parts: [{ text: 'Primera duda\nDuda repetida' }] },
      { role: 'model', parts: [{ text: 'Respuesta clara' }] }
    ]
  );

  assert.deepEqual(
    sanitizeGeminiChatHistory([{ role: 'user', content: 'Solo pregunta huérfana' }]),
    []
  );
});

test('analyzeParagraphInstruction distinguishes short questions from multi-condition paragraph instructions', () => {
  const shortAnalysis = analyzeParagraphInstruction('¿Cómo organizo mi tarde?');
  assert.equal(shortAnalysis.isParagraphInstruction, false);

  const paragraph =
    'Para el próximo viernes deben leer el capítulo 3 sobre energías renovables, comparar la energía solar con la eólica en un cuadro y redactar un texto reflexivo de mínimo dos páginas en formato PDF. Además, asegúrense de incluir al menos dos fuentes confiables citadas con normas APA y subir el archivo antes de las 6:00 p. m.';

  const longAnalysis = analyzeParagraphInstruction(paragraph);
  assert.equal(longAnalysis.isParagraphInstruction, true);
  assert.equal(longAnalysis.hasMultipleConditions, true);
  assert.ok(longAnalysis.sentenceCount >= 2);
  assert.ok(longAnalysis.detectedActionVerbs.includes('leer'));
  assert.ok(longAnalysis.detectedActionVerbs.includes('comparar'));
  assert.ok(longAnalysis.detectedActionVerbs.includes('redactar'));
  assert.ok(longAnalysis.detectedActionVerbs.includes('incluir'));
  assert.ok(longAnalysis.detectedActionVerbs.includes('citar'));
  assert.ok(longAnalysis.detectedActionVerbs.includes('subir'));
});

test('buildParagraphInstructionUserContext preserves short prompts and enriches paragraph instructions', () => {
  const shortPrompt = 'Explícame las fracciones';
  assert.equal(buildParagraphInstructionUserContext(shortPrompt), shortPrompt);

  const paragraph =
    'Analiza el artículo asignado sobre cambio climático, identifica tres causas principales y elabora una presentación breve con ejemplos cotidianos. Recuerda incluir una conclusión personal y entregarla el jueves en formato PDF.';
  const enriched = buildParagraphInstructionUserContext(paragraph);
  assert.ok(enriched.includes('ANÁLISIS DE INDICACIÓN EN PÁRRAFO COMPLETO'));
  assert.ok(enriched.includes('requisitosDetectados'));
  assert.ok(enriched.includes(paragraph));
});

test('parseStructuredInteractiveReply extracts requisitosDetectados and recovers JSON wrapped in extra prose', () => {
  const wrapped = `Aquí tienes la respuesta:\n\`\`\`json\n${JSON.stringify({
    resumenLecturaFacil: 'Debes leer el tema, comparar dos energías y entregar un PDF.',
    explicacionPrincipal: 'Tu indicación tiene tres partes claras que puedes hacer paso a paso.',
    requisitosDetectados: [
      'Leer el capítulo 3 sobre energías renovables',
      'Comparar energía solar y eólica en un cuadro',
      'Entregar en PDF con 2 fuentes en normas APA el viernes'
    ],
    pasosInteractivos: [
      { numero: 1, emoji: '📖', accion: 'Lee el capítulo 3', detalle: 'Subraya 3 ideas clave.' }
    ],
    preguntaComprobacion: {
      pregunta: '¿Qué formato pide la entrega?',
      opciones: ['PDF', 'Audio', 'Video'],
      respuestaCorrectaIndex: 0,
      retroalimentacionPositiva: '¡Correcto! La indicación pide archivo PDF.'
    },
    sugerenciaVisual: 'Lista de verificación con 3 pasos.'
  })}\n\`\`\`\nEspero que te sirva.`;

  const parsed = parseStructuredInteractiveReply(wrapped);
  assert.ok(parsed);
  assert.equal(parsed.requisitosDetectados?.length, 3);
  assert.equal(parsed.requisitosDetectados?.[0], 'Leer el capítulo 3 sobre energías renovables');
  assert.equal(parsed.pasosInteractivos.length, 1);
});




