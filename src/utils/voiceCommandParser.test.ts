import test from 'node:test';
import assert from 'node:assert/strict';
import { hasVoiceWakePrefix, parseVoiceWakeCommand } from './voiceCommandParser.ts';

test('parseVoiceWakeCommand extracts query from "Impulsa, ayúdame a..." with punctuation and accents', () => {
  const res = parseVoiceWakeCommand('Impulsa, ayúdame a dividir mi tarea de historia en pasos');
  assert.equal(res.matched, true);
  assert.equal(res.wakeOnly, false);
  assert.equal(res.query, 'dividir mi tarea de historia en pasos');
});

test('parseVoiceWakeCommand handles unaccented transcripts, optional greetings, and "ayúdame con"', () => {
  const r1 = parseVoiceWakeCommand('impulsa ayudame a organizar mi horario de estudio');
  assert.equal(r1.matched, true);
  assert.equal(r1.query, 'organizar mi horario de estudio');

  const r2 = parseVoiceWakeCommand('Hola Impulsa, ayúdame con las fracciones equivalentes');
  assert.equal(r2.matched, true);
  assert.equal(r2.query, 'las fracciones equivalentes');

  const r3 = parseVoiceWakeCommand('Oye impulsa ayudame para resumir un texto largo');
  assert.equal(r3.matched, true);
  assert.equal(r3.query, 'resumir un texto largo');
});

test('parseVoiceWakeCommand detects wake-only trigger when user has not spoken the query yet', () => {
  const res = parseVoiceWakeCommand('Impulsa, ayúdame a');
  assert.equal(res.matched, true);
  assert.equal(res.wakeOnly, true);
  assert.equal(res.query, '');
});

test('parseVoiceWakeCommand ignores normal speech without the wake phrase', () => {
  const r1 = parseVoiceWakeCommand('Necesito ayuda con mi tarea de ciencias');
  assert.equal(r1.matched, false);
  assert.equal(hasVoiceWakePrefix('Impulsa es una herramienta educativa'), false);
  assert.equal(parseVoiceWakeCommand('   ').matched, false);
});
