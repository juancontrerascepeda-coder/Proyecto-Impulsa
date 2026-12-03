export interface VoiceWakeParseResult {
  matched: boolean;
  wakeOnly: boolean;
  query: string;
  rawTranscript: string;
}

function stripDiacritics(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

/**
 * Parses a Spanish voice transcript looking for the accessibility wake command:
 * "Impulsa, ayúdame a..." (also tolerating optional greeting, punctuation,
 * missing accents, or "ayúdame con...").
 */
export function parseVoiceWakeCommand(rawTranscript: string): VoiceWakeParseResult {
  const cleanedRaw = typeof rawTranscript === 'string' ? rawTranscript.trim() : '';
  if (!cleanedRaw) {
    return { matched: false, wakeOnly: false, query: '', rawTranscript: '' };
  }

  // Normalize accents for matching while preserving original characters in extracted query
  const normalized = stripDiacritics(cleanedRaw).toLowerCase();

  // Match optional greeting + "impulsa" + separator + "ayudame" (+ optional "a" / "con" / "para")
  const wakeRegex =
    /^(?:(?:hola|oye|hey|ok|por favor)\s+)*impulsa[\s,.:;!?-]*ayudame(?:\s+(?:a|con|para))?(?:[\s,.:;!?-]+|$)/i;

  const match = normalized.match(wakeRegex);
  if (!match) {
    return {
      matched: false,
      wakeOnly: false,
      query: '',
      rawTranscript: cleanedRaw
    };
  }

  // Because stripDiacritics can change codepoint length on decomposed input,
  // map the matched character index safely using normalized slices of raw codepoints.
  let rawStartIdx = 0;
  let normLen = 0;
  const targetNormLen = match[0].length;
  for (const ch of cleanedRaw) {
    if (normLen >= targetNormLen) break;
    normLen += stripDiacritics(ch).length;
    rawStartIdx += ch.length;
  }

  const extracted = cleanedRaw
    .slice(rawStartIdx)
    .replace(/^[\s,.:;!?-]+/, '')
    .trim();

  if (!extracted) {
    return {
      matched: true,
      wakeOnly: true,
      query: '',
      rawTranscript: cleanedRaw
    };
  }

  return {
    matched: true,
    wakeOnly: false,
    query: extracted,
    rawTranscript: cleanedRaw
  };
}

export function hasVoiceWakePrefix(rawTranscript: string): boolean {
  const res = parseVoiceWakeCommand(rawTranscript);
  return res.matched;
}
