import test from 'node:test';
import assert from 'node:assert/strict';
import { consultExternalAgent, validateExternalAgentUrl } from './externalAgentClient.ts';

test('validateExternalAgentUrl accepts public HTTPS URLs and blocks HTTP or private SSRF hosts', () => {
  const valid = validateExternalAgentUrl('https://api.openai.com/v1');
  assert.ok(valid);
  assert.equal(valid.hostname, 'api.openai.com');

  assert.equal(validateExternalAgentUrl('http://api.openai.com/v1'), null);
  assert.equal(validateExternalAgentUrl('https://localhost:8080/v1'), null);
  assert.equal(validateExternalAgentUrl('https://127.0.0.1/v1'), null);
  assert.equal(validateExternalAgentUrl('https://169.254.169.254/latest'), null);
  assert.equal(validateExternalAgentUrl('https://192.168.1.5/v1'), null);
  assert.equal(validateExternalAgentUrl('not-a-url'), null);
});

test('consultExternalAgent returns null when EXTERNAL_AGENT_API_KEY is not configured', async () => {
  const prev = process.env.EXTERNAL_AGENT_API_KEY;
  delete process.env.EXTERNAL_AGENT_API_KEY;
  try {
    const res = await consultExternalAgent({
      studentPrompt: 'Explica normas APA',
      primarySummary: 'Usa autor, año y título.'
    });
    assert.equal(res, null);
  } finally {
    if (prev !== undefined) process.env.EXTERNAL_AGENT_API_KEY = prev;
  }
});

test('consultExternalAgent parses complementary advice from mocked OpenAI-compatible response', async () => {
  const prevKey = process.env.EXTERNAL_AGENT_API_KEY;
  const prevUrl = process.env.EXTERNAL_AGENT_BASE_URL;
  const prevModel = process.env.EXTERNAL_AGENT_TEXT_MODEL;
  process.env.EXTERNAL_AGENT_API_KEY = 'test-key-placeholder';
  process.env.EXTERNAL_AGENT_BASE_URL = 'https://api.example-ai.org/v1';
  process.env.EXTERNAL_AGENT_TEXT_MODEL = 'agent-helper-1';

  try {
    const mockFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: 'Revisa siempre que el año esté entre paréntesis justo después del apellido.'
              }
            }
          ]
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );

    const res = await consultExternalAgent({
      studentPrompt: '¿Cómo cito en APA 7?',
      primarySummary: 'Autor (Año). Título.',
      fetchFn: mockFetch
    });

    assert.ok(res);
    assert.equal(res.agente, 'Agente Externo (agent-helper-1)');
    assert.ok(res.resumen.includes('año esté entre paréntesis'));
  } finally {
    if (prevKey === undefined) delete process.env.EXTERNAL_AGENT_API_KEY;
    else process.env.EXTERNAL_AGENT_API_KEY = prevKey;
    if (prevUrl === undefined) delete process.env.EXTERNAL_AGENT_BASE_URL;
    else process.env.EXTERNAL_AGENT_BASE_URL = prevUrl;
    if (prevModel === undefined) delete process.env.EXTERNAL_AGENT_TEXT_MODEL;
    else process.env.EXTERNAL_AGENT_TEXT_MODEL = prevModel;
  }
});
