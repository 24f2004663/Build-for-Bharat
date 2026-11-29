import { IntentClassificationResult, SupportedLanguage } from '@/types/domain';

interface PhraseRule {
  phrase: string;
  lang: SupportedLanguage | 'hinglish';
}

const HEALTH_CONCERN_RULES: PhraseRule[] = [
  // English / Indian English
  { phrase: 'chest pain', lang: 'en-IN' },
  { phrase: 'shortness of breath', lang: 'en-IN' },
  { phrase: 'breathing trouble', lang: 'en-IN' },
  { phrase: 'not feeling well', lang: 'en-IN' },
  { phrase: 'feeling sick', lang: 'en-IN' },
  { phrase: 'feeling dizzy', lang: 'en-IN' },
  { phrase: 'feel dizzy', lang: 'en-IN' },
  { phrase: 'stomach ache', lang: 'en-IN' },
  { phrase: 'stomach pain', lang: 'en-IN' },
  { phrase: 'blurred vision', lang: 'en-IN' },
  { phrase: 'dizziness', lang: 'en-IN' },
  { phrase: 'dizzy', lang: 'en-IN' },
  { phrase: 'vertigo', lang: 'en-IN' },
  { phrase: 'giddiness', lang: 'en-IN' },
  { phrase: 'giddy', lang: 'en-IN' },
  { phrase: 'headache', lang: 'en-IN' },
  { phrase: 'pain', lang: 'en-IN' },
  { phrase: 'ache', lang: 'en-IN' },
  { phrase: 'hurting', lang: 'en-IN' },
  { phrase: 'hurt', lang: 'en-IN' },
  { phrase: 'nausea', lang: 'en-IN' },
  { phrase: 'vomiting', lang: 'en-IN' },
  { phrase: 'vomit', lang: 'en-IN' },
  { phrase: 'fainting', lang: 'en-IN' },
  { phrase: 'faint', lang: 'en-IN' },
  { phrase: 'weakness', lang: 'en-IN' },
  { phrase: 'weak', lang: 'en-IN' },
  { phrase: 'fever', lang: 'en-IN' },
  { phrase: 'breathless', lang: 'en-IN' },
  { phrase: 'unwell', lang: 'en-IN' },
  { phrase: 'sick', lang: 'en-IN' },
  { phrase: 'palpitation', lang: 'en-IN' },
  { phrase: 'emergency', lang: 'en-IN' },
  { phrase: 'call doctor', lang: 'en-IN' },

  // Hindi (Devanagari)
  { phrase: 'चक्कर आ रहा', lang: 'hi-IN' },
  { phrase: 'चक्कर', lang: 'hi-IN' },
  { phrase: 'सीने में दर्द', lang: 'hi-IN' },
  { phrase: 'पेट दर्द', lang: 'hi-IN' },
  { phrase: 'सर दर्द', lang: 'hi-IN' },
  { phrase: 'सिर दर्द', lang: 'hi-IN' },
  { phrase: 'दर्द', lang: 'hi-IN' },
  { phrase: 'उल्टी', lang: 'hi-IN' },
  { phrase: 'जी मिचलाना', lang: 'hi-IN' },
  { phrase: 'कमजोरी', lang: 'hi-IN' },
  { phrase: 'बुखार', lang: 'hi-IN' },
  { phrase: 'सांस', lang: 'hi-IN' },
  { phrase: 'घबराहट', lang: 'hi-IN' },
  { phrase: 'तबीयत खराब', lang: 'hi-IN' },
  { phrase: 'बीमार', lang: 'hi-IN' },
  { phrase: 'बेहोश', lang: 'hi-IN' },

  // Hinglish
  { phrase: 'chakkar aa raha', lang: 'hinglish' },
  { phrase: 'chakkar aa rahi', lang: 'hinglish' },
  { phrase: 'chakar aa raha', lang: 'hinglish' },
  { phrase: 'chakkar a raha', lang: 'hinglish' },
  { phrase: 'sar ghoom raha', lang: 'hinglish' },
  { phrase: 'sir ghoom raha', lang: 'hinglish' },
  { phrase: 'sar ghum raha', lang: 'hinglish' },
  { phrase: 'sir ghum raha', lang: 'hinglish' },
  { phrase: 'chakkar', lang: 'hinglish' },
  { phrase: 'chakar', lang: 'hinglish' },
  { phrase: 'seene mein dard', lang: 'hinglish' },
  { phrase: 'pet dard', lang: 'hinglish' },
  { phrase: 'sar dard', lang: 'hinglish' },
  { phrase: 'sir dard', lang: 'hinglish' },
  { phrase: 'dard', lang: 'hinglish' },
  { phrase: 'ulti', lang: 'hinglish' },
  { phrase: 'kamzori', lang: 'hinglish' },
  { phrase: 'bukhar', lang: 'hinglish' },
  { phrase: 'saans', lang: 'hinglish' },
  { phrase: 'ghabrahat', lang: 'hinglish' },
  { phrase: 'tabiyat kharab', lang: 'hinglish' },
  { phrase: 'tabiyat theek nahi', lang: 'hinglish' },
  { phrase: 'tabiyat thik nahi', lang: 'hinglish' },
  { phrase: 'tabiyat thik nhi', lang: 'hinglish' },
  { phrase: 'tabiyat theek nhi', lang: 'hinglish' },
  { phrase: 'behosh', lang: 'hinglish' },
  { phrase: 'bimar', lang: 'hinglish' },

  // Tamil (Script & Tanglish)
  { phrase: 'தலை சுத்துது', lang: 'ta-IN' },
  { phrase: 'தலை சுத்துகிறது', lang: 'ta-IN' },
  { phrase: 'தலைசுற்றுகிறது', lang: 'ta-IN' },
  { phrase: 'தலை சுற்றுகிறது', lang: 'ta-IN' },
  { phrase: 'சுற்றுகிறது', lang: 'ta-IN' },
  { phrase: 'தலை சுற்றல்', lang: 'ta-IN' },
  { phrase: 'தலைசுற்றல்', lang: 'ta-IN' },
  { phrase: 'கிறுகிறுப்பு', lang: 'ta-IN' },
  { phrase: 'மயக்கமா', lang: 'ta-IN' },
  { phrase: 'மயக்கமாக', lang: 'ta-IN' },
  { phrase: 'மயக்கம்', lang: 'ta-IN' },
  { phrase: 'நெஞ்சு வலி', lang: 'ta-IN' },
  { phrase: 'நெஞ்சு வலிக்கிறது', lang: 'ta-IN' },
  { phrase: 'வயிறு வலி', lang: 'ta-IN' },
  { phrase: 'வயிறு வலிக்கிறது', lang: 'ta-IN' },
  { phrase: 'தலை வலி', lang: 'ta-IN' },
  { phrase: 'வலிக்கிறது', lang: 'ta-IN' },
  { phrase: 'வலி', lang: 'ta-IN' },
  { phrase: 'வாந்தி', lang: 'ta-IN' },
  { phrase: 'மூச்சு திணறல்', lang: 'ta-IN' },
  { phrase: 'மூச்சு', lang: 'ta-IN' },
  { phrase: 'உடம்பு சரியில்லை', lang: 'ta-IN' },
  { phrase: 'சரியில்லை', lang: 'ta-IN' },
  { phrase: 'காய்ச்சல்', lang: 'ta-IN' },
  { phrase: 'முடியல', lang: 'ta-IN' },
  { phrase: 'thalai suthuthu', lang: 'ta-IN' },
  { phrase: 'thalaisuthuthu', lang: 'ta-IN' },
  { phrase: 'mayakkam', lang: 'ta-IN' },
  { phrase: 'nenju vali', lang: 'ta-IN' },
  { phrase: 'vali', lang: 'ta-IN' },
  { phrase: 'sari illai', lang: 'ta-IN' },
  { phrase: 'sariyillai', lang: 'ta-IN' },
  { phrase: 'kaichal', lang: 'ta-IN' },
];

const DELAYED_RULES: PhraseRule[] = [
  // English / Indian English
  { phrase: 'take it later', lang: 'en-IN' },
  { phrase: 'will take later', lang: 'en-IN' },
  { phrase: 'take later', lang: 'en-IN' },
  { phrase: 'after some time', lang: 'en-IN' },
  { phrase: 'in some time', lang: 'en-IN' },
  { phrase: 'in a bit', lang: 'en-IN' },
  { phrase: 'remind me later', lang: 'en-IN' },
  { phrase: 'not now', lang: 'en-IN' },
  { phrase: 'later', lang: 'en-IN' },
  { phrase: 'postpone', lang: 'en-IN' },
  { phrase: 'after dinner', lang: 'en-IN' },
  { phrase: 'after lunch', lang: 'en-IN' },
  { phrase: 'after breakfast', lang: 'en-IN' },

  // Hindi (Devanagari)
  { phrase: 'बाद में लूंगी', lang: 'hi-IN' },
  { phrase: 'बाद में लूंगा', lang: 'hi-IN' },
  { phrase: 'बाद में खाऊंगी', lang: 'hi-IN' },
  { phrase: 'बाद में खाऊंगा', lang: 'hi-IN' },
  { phrase: 'बाद में', lang: 'hi-IN' },
  { phrase: 'थोड़ी देर में', lang: 'hi-IN' },
  { phrase: 'कुछ देर बाद', lang: 'hi-IN' },
  { phrase: 'अभी नहीं बाद में', lang: 'hi-IN' },
  { phrase: 'लूंगी', lang: 'hi-IN' },
  { phrase: 'लूंगा', lang: 'hi-IN' },

  // Hinglish
  { phrase: 'baad mein loongi', lang: 'hinglish' },
  { phrase: 'baad mein lunga', lang: 'hinglish' },
  { phrase: 'baad mein khaungi', lang: 'hinglish' },
  { phrase: 'baad mein khaunga', lang: 'hinglish' },
  { phrase: 'baad mein', lang: 'hinglish' },
  { phrase: 'baad me', lang: 'hinglish' },
  { phrase: 'bad mein', lang: 'hinglish' },
  { phrase: 'bad me', lang: 'hinglish' },
  { phrase: 'thodi der mein', lang: 'hinglish' },
  { phrase: 'thodi der me', lang: 'hinglish' },
  { phrase: 'kuch der mein', lang: 'hinglish' },
  { phrase: 'loongi', lang: 'hinglish' },
  { phrase: 'lungi', lang: 'hinglish' },
  { phrase: 'lunga', lang: 'hinglish' },
  { phrase: 'loonga', lang: 'hinglish' },
  { phrase: 'khaungi', lang: 'hinglish' },
  { phrase: 'khaunga', lang: 'hinglish' },

  // Tamil (Script & Tanglish)
  { phrase: 'பிறகு எடுத்துக்கொள்கிறேன்', lang: 'ta-IN' },
  { phrase: 'பிறகு சாப்பிடுகிறேன்', lang: 'ta-IN' },
  { phrase: 'பிறகு', lang: 'ta-IN' },
  { phrase: 'அப்புறம்', lang: 'ta-IN' },
  { phrase: 'கொஞ்ச நேரம் கழித்து', lang: 'ta-IN' },
  { phrase: 'கொஞ்சம் கழித்து', lang: 'ta-IN' },
  { phrase: 'பின்னர்', lang: 'ta-IN' },
  { phrase: 'இப்போ இல்ல', lang: 'ta-IN' },
  { phrase: 'piragu', lang: 'ta-IN' },
  { phrase: 'appuram', lang: 'ta-IN' },
  { phrase: 'konjam neram kalithu', lang: 'ta-IN' },
];

const NEGATION_RULES: PhraseRule[] = [
  { phrase: 'not taken', lang: 'en-IN' },
  { phrase: 'have not taken', lang: 'en-IN' },
  { phrase: "haven't taken", lang: 'en-IN' },
  { phrase: 'havent taken', lang: 'en-IN' },
  { phrase: "haven't had", lang: 'en-IN' },
  { phrase: 'have not had', lang: 'en-IN' },
  { phrase: 'did not take', lang: 'en-IN' },
  { phrase: "didn't take", lang: 'en-IN' },
  { phrase: 'didnt take', lang: 'en-IN' },
  { phrase: 'did not have', lang: 'en-IN' },
  { phrase: "didn't have", lang: 'en-IN' },
  { phrase: 'not yet', lang: 'en-IN' },
  { phrase: 'out of medicine', lang: 'en-IN' },
  { phrase: 'box is empty', lang: 'en-IN' },
  { phrase: 'strip is empty', lang: 'en-IN' },
  { phrase: 'no', lang: 'en-IN' },
  { phrase: 'dabba khali', lang: 'hinglish' },
  { phrase: 'strip khali', lang: 'hinglish' },
  { phrase: 'dawai khatam', lang: 'hinglish' },
  { phrase: 'nahi li', lang: 'hinglish' },
  { phrase: 'nahi liya', lang: 'hinglish' },
  { phrase: 'nahi khaya', lang: 'hinglish' },
  { phrase: 'nahi khayi', lang: 'hinglish' },
  { phrase: 'nahi pi', lang: 'hinglish' },
  { phrase: 'abhi nahi', lang: 'hinglish' },
  { phrase: 'nhi li', lang: 'hinglish' },
  { phrase: 'nhi liya', lang: 'hinglish' },
  { phrase: 'nahi', lang: 'hinglish' },
  { phrase: 'nahin', lang: 'hinglish' },
  { phrase: 'nhi', lang: 'hinglish' },
  { phrase: 'नहीं ली', lang: 'hi-IN' },
  { phrase: 'नहीं लिया', lang: 'hi-IN' },
  { phrase: 'नहीं खाया', lang: 'hi-IN' },
  { phrase: 'अभी नहीं', lang: 'hi-IN' },
  { phrase: 'नहीं', lang: 'hi-IN' },
  { phrase: 'சாப்பிடவில்லை', lang: 'ta-IN' },
  { phrase: 'எடுக்கவில்லை', lang: 'ta-IN' },
  { phrase: 'போடவில்லை', lang: 'ta-IN' },
  { phrase: 'சாப்பிடல', lang: 'ta-IN' },
  { phrase: 'எடுக்கல', lang: 'ta-IN' },
  { phrase: 'போடல', lang: 'ta-IN' },
  { phrase: 'இன்னும் இல்ல', lang: 'ta-IN' },
  { phrase: 'இல்லை', lang: 'ta-IN' },
  { phrase: 'இல்ல', lang: 'ta-IN' },
];

const TAKEN_RULES: PhraseRule[] = [
  // English / Indian English
  { phrase: 'yes i have taken it', lang: 'en-IN' },
  { phrase: 'i have taken it', lang: 'en-IN' },
  { phrase: 'have taken it', lang: 'en-IN' },
  { phrase: 'already taken', lang: 'en-IN' },
  { phrase: 'just took it', lang: 'en-IN' },
  { phrase: 'took it', lang: 'en-IN' },
  { phrase: 'taken it', lang: 'en-IN' },
  { phrase: 'taken', lang: 'en-IN' },
  { phrase: 'i took', lang: 'en-IN' },
  { phrase: 'had it', lang: 'en-IN' },
  { phrase: 'had my medicine', lang: 'en-IN' },
  { phrase: 'swallowed', lang: 'en-IN' },
  { phrase: 'yes done', lang: 'en-IN' },
  { phrase: 'yes', lang: 'en-IN' },
  { phrase: 'yeah', lang: 'en-IN' },
  { phrase: 'yep', lang: 'en-IN' },

  // Hindi (Devanagari)
  { phrase: 'हाँ ले ली', lang: 'hi-IN' },
  { phrase: 'हां ले ली', lang: 'hi-IN' },
  { phrase: 'दवाई ले ली', lang: 'hi-IN' },
  { phrase: 'दवा ले ली', lang: 'hi-IN' },
  { phrase: 'दवाई खा ली', lang: 'hi-IN' },
  { phrase: 'ले ली', lang: 'hi-IN' },
  { phrase: 'ले लिया', lang: 'hi-IN' },
  { phrase: 'खा ली', lang: 'hi-IN' },
  { phrase: 'खा लिया', lang: 'hi-IN' },
  { phrase: 'पी ली', lang: 'hi-IN' },
  { phrase: 'पी लिया', lang: 'hi-IN' },
  { phrase: 'हो गया', lang: 'hi-IN' },
  { phrase: 'हाँ जी', lang: 'hi-IN' },
  { phrase: 'हाँ', lang: 'hi-IN' },
  { phrase: 'हां', lang: 'hi-IN' },

  // Hinglish
  { phrase: 'haan le li', lang: 'hinglish' },
  { phrase: 'ha le li', lang: 'hinglish' },
  { phrase: 'han le li', lang: 'hinglish' },
  { phrase: 'dawai le li', lang: 'hinglish' },
  { phrase: 'dawa le li', lang: 'hinglish' },
  { phrase: 'dawai kha li', lang: 'hinglish' },
  { phrase: 'le li', lang: 'hinglish' },
  { phrase: 'leli', lang: 'hinglish' },
  { phrase: 'le liya', lang: 'hinglish' },
  { phrase: 'leliya', lang: 'hinglish' },
  { phrase: 'kha li', lang: 'hinglish' },
  { phrase: 'khali', lang: 'hinglish' },
  { phrase: 'kha liya', lang: 'hinglish' },
  { phrase: 'khaliya', lang: 'hinglish' },
  { phrase: 'pee li', lang: 'hinglish' },
  { phrase: 'peeli', lang: 'hinglish' },
  { phrase: 'pee liya', lang: 'hinglish' },
  { phrase: 'ho gaya', lang: 'hinglish' },
  { phrase: 'hogaya', lang: 'hinglish' },
  { phrase: 'haanji', lang: 'hinglish' },
  { phrase: 'haan ji', lang: 'hinglish' },
  { phrase: 'haan', lang: 'hinglish' },
  { phrase: 'han', lang: 'hinglish' },

  // Tamil (Script & Tanglish)
  { phrase: 'மருந்து சாப்பிட்டேன்', lang: 'ta-IN' },
  { phrase: 'மாத்திரை சாப்பிட்டேன்', lang: 'ta-IN' },
  { phrase: 'மாத்திரை போட்டேன்', lang: 'ta-IN' },
  { phrase: 'ஆமாம் சாப்பிட்டேன்', lang: 'ta-IN' },
  { phrase: 'சாப்பிட்டேன்', lang: 'ta-IN' },
  { phrase: 'சாப்டேன்', lang: 'ta-IN' },
  { phrase: 'எடுத்துக்கிட்டேன்', lang: 'ta-IN' },
  { phrase: 'எடுத்துக்கொண்டேன்', lang: 'ta-IN' },
  { phrase: 'போட்டுக்கிட்டேன்', lang: 'ta-IN' },
  { phrase: 'போட்டாச்சு', lang: 'ta-IN' },
  { phrase: 'குடிச்சிட்டேன்', lang: 'ta-IN' },
  { phrase: 'குடிச்சேன்', lang: 'ta-IN' },
  { phrase: 'ஆமாம்', lang: 'ta-IN' },
  { phrase: 'ஆமா', lang: 'ta-IN' },
  { phrase: 'ஆச்சு', lang: 'ta-IN' },
  { phrase: 'saapitten', lang: 'ta-IN' },
  { phrase: 'saapten', lang: 'ta-IN' },
  { phrase: 'sapten', lang: 'ta-IN' },
  { phrase: 'eduthukitten', lang: 'ta-IN' },
  { phrase: 'eduthukonden', lang: 'ta-IN' },
  { phrase: 'pottukitten', lang: 'ta-IN' },
  { phrase: 'pottachu', lang: 'ta-IN' },
];

export function normalizeUtterance(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u2018\u2019\u201B`]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u200c\u200d]/g, '')
    .replace(/[.,!?;:"()[\]{}।\-_/\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isAsciiOnly(text: string): boolean {
  return /^[\x00-\x7F]+$/.test(text);
}

function containsPhrase(normalizedText: string, phrase: string): boolean {
  const normPhrase = normalizeUtterance(phrase);
  if (!normPhrase) return false;

  if (isAsciiOnly(normPhrase)) {
    const escaped = normPhrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(?:^|\\s)${escaped}(?:\\s|$)`, 'i');
    return regex.test(normalizedText);
  }

  return normalizedText.includes(normPhrase);
}

function findMatches(normalizedText: string, rules: PhraseRule[]): PhraseRule[] {
  const matched: PhraseRule[] = [];
  for (const rule of rules) {
    if (containsPhrase(normalizedText, rule.phrase)) {
      matched.push(rule);
    }
  }
  return matched;
}

function inferScriptLanguage(
  rawText: string,
  matches: PhraseRule[],
  hint?: SupportedLanguage
): SupportedLanguage | 'hinglish' | 'unknown' {
  if (/[\u0B80-\u0BFF]/.test(rawText)) return 'ta-IN';
  if (/[\u0900-\u097F]/.test(rawText)) return 'hi-IN';
  if (matches.length > 0) return matches[0].lang;
  return hint ?? 'unknown';
}

/**
 * Deterministic safety-first intent classifier for senior medication responses.
 * Precedence order:
 * 1. HEALTH_CONCERN (always overrides positive confirmation or delay)
 * 2. DELAYED (overrides future-tense "take"/"haan" phrases)
 * 3. NEGATION_GUARD -> UNCONFIRMED (prevents "nahi liya" / "not taken" from matching TAKEN)
 * 4. TAKEN
 * 5. UNCONFIRMED (ambiguous or empty responses never assume adherence)
 */
export function classifyIntent(
  utterance: string,
  languageHint?: SupportedLanguage
): IntentClassificationResult {
  const normalized = normalizeUtterance(utterance);

  if (!normalized) {
    return {
      intent: 'UNCONFIRMED',
      confidence: 'low',
      detectedLanguage: languageHint ?? 'unknown',
      matchedKeywords: [],
      reason: 'Empty or silent response; never assuming adherence.',
    };
  }

  const healthMatches = findMatches(normalized, HEALTH_CONCERN_RULES);
  const delayedMatches = findMatches(normalized, DELAYED_RULES);
  const negationMatches = findMatches(normalized, NEGATION_RULES);
  const takenMatches = findMatches(normalized, TAKEN_RULES);

  // 1. Health concern always takes strict clinical safety precedence
  if (healthMatches.length > 0) {
    const hadPositiveAlso = takenMatches.length > 0;
    return {
      intent: 'HEALTH_CONCERN',
      confidence: 'high',
      detectedLanguage: inferScriptLanguage(utterance, healthMatches, languageHint),
      matchedKeywords: Array.from(new Set(healthMatches.map((m) => m.phrase))),
      overrideApplied: hadPositiveAlso ? 'HEALTH_CONCERN_PRECEDENCE' : undefined,
      reason: hadPositiveAlso
        ? 'Health concern detected alongside confirmation; safety precedence escalated to HEALTH_CONCERN.'
        : 'Health concern symptom phrase recognized.',
    };
  }

  // 2. Delayed intent takes precedence over generic affirmative words like "haan" / "take"
  if (delayedMatches.length > 0) {
    const hadAffirmativeAlso = takenMatches.length > 0;
    return {
      intent: 'DELAYED',
      confidence: 'high',
      detectedLanguage: inferScriptLanguage(utterance, delayedMatches, languageHint),
      matchedKeywords: Array.from(new Set(delayedMatches.map((m) => m.phrase))),
      overrideApplied: hadAffirmativeAlso ? 'DELAYED_PRECEDENCE' : undefined,
      reason: 'Senior requested to take the dose later; schedule remains unchanged.',
    };
  }

  // 3. Negation guard prevents "nahi liya" / "not taken" from matching positive cues
  if (negationMatches.length > 0) {
    return {
      intent: 'UNCONFIRMED',
      confidence: 'medium',
      detectedLanguage: inferScriptLanguage(utterance, negationMatches, languageHint),
      matchedKeywords: Array.from(new Set(negationMatches.map((m) => m.phrase))),
      overrideApplied: 'NEGATION_GUARD',
      reason: 'Negative or not-yet response detected; requires follow-up rather than assuming adherence.',
    };
  }

  // 4. Positive medication confirmation
  if (takenMatches.length > 0) {
    return {
      intent: 'TAKEN',
      confidence: 'high',
      detectedLanguage: inferScriptLanguage(utterance, takenMatches, languageHint),
      matchedKeywords: Array.from(new Set(takenMatches.map((m) => m.phrase))),
      reason: 'Clear medication intake confirmation recognized.',
    };
  }

  // 5. Ambiguous / unrecognized response stays UNCONFIRMED
  return {
    intent: 'UNCONFIRMED',
    confidence: 'low',
    detectedLanguage: inferScriptLanguage(utterance, [], languageHint),
    matchedKeywords: [],
    reason: 'Ambiguous or unrecognized response; asking senior to repeat or tap a clear button.',
  };
}
