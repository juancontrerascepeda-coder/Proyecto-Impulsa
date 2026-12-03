import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ApplicationNetworkError,
  ApplicationTimeoutError,
  ApplicationValidationError,
  dispatchGenerateAutonomousVisual,
  dispatchGenerateExplanatoryVideo,
  dispatchTutorMessage,
  fetchWithTimeout,
  validateChatSubmission,
  validateMediaPromptInput,
  validateStudyResourceInput
} from './applicationLogic.ts';

test('validateChatSubmission rejects empty queries and excessive attachments', () => {
  assert.throws(() => validateChatSubmission('   ', []), ApplicationValidationError);
  assert.throws(
    () => validateChatSubmission('Hola', [{ id: '1' } as never, { id: '2' } as never, { id: '3' } as never, { id: '4' } as never]),
    ApplicationValidationError
  );
  assert.throws(() => validateChatSubmission('a'.repeat(4001), []), ApplicationValidationError);

  const valid = validateChatSubmission('  Ayúdame con historia  ', []);
  assert.equal(valid.prompt, 'Ayúdame con historia');
});

test('validateStudyResourceInput and validateMediaPromptInput enforce minimum required inputs', () => {
  assert.throws(
    () =>
      validateStudyResourceInput({
        titulo: 'ab',
        categoria: 'tarea',
        modalidad: 'texto',
        nivelLecturaFacil: 'basico',
        contenido: 'Instrucción suficientemente larga',
        fuente: 'Guía'
      }),
    ApplicationValidationError
  );

  assert.throws(() => validateMediaPromptInput('abc', false, false), ApplicationValidationError);
  assert.throws(() => validateMediaPromptInput('Anima esto', true, false), ApplicationValidationError);
  assert.equal(validateMediaPromptInput('  Anima el esquema  ', true, true), 'Anima el esquema');
});

test('fetchWithTimeout aborts slow requests with ApplicationTimeoutError', async () => {
  const hangingFetch = (_input: RequestInfo | URL, init?: RequestInit) =>
    new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => {
        reject(init.signal?.reason || new DOMException('Aborted', 'AbortError'));
      });
    });

  await assert.rejects(
    () => fetchWithTimeout('/api/test', {}, 25, 'Tiempo agotado de prueba', hangingFetch),
    (err: unknown) =>
      err instanceof ApplicationTimeoutError && err.message.includes('Tiempo agotado de prueba')
  );
});

test('dispatchTutorMessage returns validated payload and surfaces backend errors cleanly', async () => {
  const mockErrorFetch = async () =>
    new Response(JSON.stringify({ error: 'Cuota agotada' }), {
      status: 429,
      headers: { 'Content-Type': 'application/json' }
    });

  await assert.rejects(
    () =>
      dispatchTutorMessage(
        {
          rawPrompt: 'Explica los fraccionarios',
          attachments: [],
          history: [],
          modelId: 'gemini-4-hydrogen',
          pedagogicalNeed: 'lectura_facil',
          customResources: [],
          sessionId: null
        },
        mockErrorFetch
      ),
    (err: unknown) => err instanceof ApplicationNetworkError && err.status === 429
  );
});

test('dispatchGenerateAutonomousVisual falls back cleanly from raster 429 to free SVG diagram', async () => {
  const calls: string[] = [];
  const mockFetch = async (input: RequestInfo | URL) => {
    const url = String(input);
    calls.push(url);
    if (url === '/api/media/image') {
      return new Response(JSON.stringify({ error: 'Paid key required', requiresPaidKey: true }), {
        status: 429,
        headers: { 'Content-Type': 'application/json' }
      });
    }
    return new Response(
      JSON.stringify({
        imageUrl: 'data:image/svg+xml;charset=utf-8,%3Csvg%3E%3C/svg%3E',
        caption: 'Esquema APA',
        modelUsed: 'gemini-3.1-flash-lite',
        source: 'gemini'
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  };

  const result = await dispatchGenerateAutonomousVisual(
    { prompt: 'Cómo hacer referencias APA', preferRaster: true },
    mockFetch
  );
  assert.deepEqual(calls, ['/api/media/image', '/api/media/visual-diagram']);
  assert.equal(result.source, 'gemini');
  assert.ok(result.imageUrl.startsWith('data:image/svg+xml'));
});

test('dispatchGenerateExplanatoryVideo returns storyboard scenes cleanly', async () => {
  const mockFetch = async () =>
    new Response(
      JSON.stringify({
        title: 'Normas APA 7',
        scenes: [
          {
            numero: 1,
            titulo: 'Autor y fecha',
            guionVoz: 'Escribe el apellido y el año.',
            elementoVisual: 'Ejemplo visual',
            svgEscena: 'data:image/svg+xml;charset=utf-8,%3Csvg%3E%3C/svg%3E'
          }
        ],
        modelUsed: 'gemini-3.1-flash-lite'
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );

  const capsule = await dispatchGenerateExplanatoryVideo(
    { prompt: 'Cómo hacer referencias APA 7' },
    mockFetch
  );
  assert.equal(capsule.title, 'Normas APA 7');
  assert.equal(capsule.scenes.length, 1);
});
