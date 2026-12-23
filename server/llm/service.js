import { actorPlan, actorScene } from '../engine/actors.js';
import { splitComposition, placeObjects } from '../engine/composition.js';
import { racketScene } from '../engine/rally.js';
import { motionPlan } from '../engine/motion.js';
import { partIssues } from '../engine/grounding.js';
import { localParts, movingModel } from '../engine/parts.js';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { assemblyPrompt, geometryPrompt, geometrySchema } from './geometry.js';
import { compileParts, quickModel, parseParts, readAssembly } from '../engine/parts.js';
import { validateScene } from '../engine/validator.js';
import { synthesizeProceduralScene } from '../engine/procedural.js';
import { extractPromptSemantics, unwrapCorePrompt } from '../engine/semantics.js';

export async function getOllamaModels(host = 'http://localhost:11434') {
  try {
    const res = await fetch(`${host}/api/tags`, { signal: AbortSignal.timeout(4000) });
    if (!res.ok) throw new Error(`Ollama returned status ${res.status}`);
    const data = await res.json();
    return (data.models || []).map((m) => ({
      name: m.name,
      size: m.size,
      modified_at: m.modified_at,
      capabilities: Array.isArray(m.capabilities) ? m.capabilities : [],
    }));
  } catch (err) {
    return [];
  }
}

async function callOllamaWithFallback({
  host = 'http://localhost:11434',
  model,
  system,
  prompt,
  seed = null,
}) {
  // Preflight: fail fast (5s) if Ollama is not reachable, instead of hanging on every candidate.
  let installed = [];
  try {
    const tagsRes = await fetch(`${host}/api/tags`, { signal: AbortSignal.timeout(5000) });
    if (!tagsRes.ok) throw new Error(`Ollama returned status ${tagsRes.status}`);
    const tags = await tagsRes.json();
    installed = (tags.models || []).map((m) => m.name);
  } catch (err) {
    throw new Error(`Ollama is not reachable at ${host}. Is \`ollama serve\` running? (${err.message})`);
  }
  if (!installed.length) {
    throw new Error(`No Ollama models installed at ${host}. Run \`ollama pull qwen2.5-coder:1.5b\`.`);
  }

  // Ordered fallback models: user choice first, then lightweight models that fit in <= 2GB RAM.
  // Only try models that are actually installed, so we never wait on a model that will fail.
  const preferred = [
    model,
    'qwen2.5-coder:1.5b',
    'qwen2.5:1.5b',
    'deepseek-r1:1.5b',
    'qwen3:1.7b',
    'llama3.2:3b',
    'llama3.2:latest',
  ].filter(Boolean);

  const installedSet = new Set(installed);
  const candidates = preferred.filter((m) => installedSet.has(m));
  // If the preferred list matches nothing installed, try every installed model once.
  const uniqueCandidates = candidates.length ? [...new Set(candidates)] : installed;

  let lastErr = null;
  for (const candidate of uniqueCandidates) {
    try {
      console.log(`[Ollama] Attempting generation with ${candidate}...`);
      const res = await fetch(`${host}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // Local 7B code models need well over 90s for a full world on a CPU-only
        // machine; the old 90s cap made every real generation time out and land on
        // the procedural fallback. Override with OLLAMA_TIMEOUT_MS when needed.
        signal: AbortSignal.timeout(Number(process.env.OLLAMA_TIMEOUT_MS) || 240000),
        body: JSON.stringify({
          model: candidate,
          messages: [
            { role: 'system', content: system },
            { role: 'user', content: prompt },
          ],
          stream: false,
          format: geometrySchema,
          ...(candidate.startsWith('qwen3') ? { think: false } : {}),
          options: {
            // A locked seed has to reproduce: temperature 0 plus the seed makes the
            // sampler deterministic for a given model and prompt.
            temperature: seed == null ? 0.35 : 0,
            seed: seed == null ? undefined : seed,
            repeat_penalty: 1.12,
            num_ctx: 3072,
            num_predict: 1200,
          },
        }),
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Ollama error (${res.status}): ${errText}`);
      }

      const data = await res.json();
      return { text: data.message?.content || '', usedModel: candidate };
    } catch (err) {
      lastErr = err;
      const msg = err.message || '';
      // Detect memory allocation errors, buffer crashes, or llama-server termination
      const isOOM =
        msg.includes('failed to allocate buffer') ||
        msg.includes('CPU_REPACK buffer') ||
        msg.includes('llama-server process has terminated') ||
        msg.includes('out of memory') ||
        msg.includes('ggml_backend');

      if (isOOM && candidate !== uniqueCandidates[uniqueCandidates.length - 1]) {
        console.warn(
          `[Ollama] Model ${candidate} exceeded system RAM buffer limit. Falling back to lightweight candidate...`,
        );
        continue;
      }
      throw err;
    }
  }

  throw lastErr || new Error('Ollama generation failed.');
}

async function callGeminiWithFallback({ apiKey, model, system, prompt, seed = null }) {
  if (!apiKey) {
    throw new Error('Missing Gemini API Key. Please enter your Gemini API key in settings.');
  }

  // Ordered fallback list for Gemini models: user selection first, then current active Google models
  const candidates = [
    model,
    'gemini-2.5-flash',
    'gemini-2.5-pro',
    'gemini-1.5-flash',
    'gemini-1.5-pro',
  ].filter(Boolean);

  const uniqueCandidates = [...new Set(candidates)];
  const genAI = new GoogleGenerativeAI(apiKey);
  let lastErr = null;

  for (const candidate of uniqueCandidates) {
    try {
      console.log(`[Gemini] Attempting generation with ${candidate}...`);
      const generativeModel = genAI.getGenerativeModel({
        model: candidate,
        systemInstruction: system,
      });

      const result = await generativeModel.generateContent({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: 'OBJECT',
            properties: { parts: { type: 'ARRAY', items: { type: 'STRING' } } },
            required: ['parts'],
          },
          temperature: seed == null ? 0.3 : 0,
          ...(seed == null ? {} : { seed }),
        },
      });

      return { text: result.response.text(), usedModel: candidate };
    } catch (err) {
      lastErr = err;
      const msg = err.message || '';
      // Check for deprecated model, 404 not found, or unsupported model
      const isUnavailable =
        msg.includes('404') ||
        msg.includes('not found') ||
        msg.includes('no longer available') ||
        msg.includes('is not supported');

      if (isUnavailable && candidate !== uniqueCandidates[uniqueCandidates.length - 1]) {
        console.warn(
          `[Gemini] Model ${candidate} unavailable (${msg.slice(0, 100)}...). Trying active fallback model...`,
        );
        continue;
      }
      throw err;
    }
  }

  throw lastErr || new Error('All Gemini model candidates failed.');
}

// Parse one model reply into parts plus the findings that still need fixing.
// A non-repairable finding (an action that needs animation) is thrown at once.
function readAttempt(replyText, text) {
  let parts;
  try {
    parts = parseParts(replyText);
  } catch (error) {
    return {
      parts: null,
      issues: [
        {
          message: error.message,
          fix: 'Reply with valid JSON only: a "parts" list of 6 to 10 objects using the required fields.',
        },
      ],
    };
  }
  const issues = partIssues(parts, text);
  const blocker = issues.find((issue) => issue.repairable === false);
  if (blocker) throw Error(blocker.message);
  return { parts, issues };
}

export async function generateScene({
  provider = 'ollama',
  apiKey = '',
  ollamaHost = 'http://localhost:11434',
  model = '',
  format = 'worlds',
  size = 'card',
  prompt = '',
  seed = null,
  visualReferences = [],
  sourceCode = '',
}) {
  const text = unwrapCorePrompt(prompt).trim() || prompt.trim();
  const local = quickModel(text);
  const result = (code, source, notice = '') => ({
    code,
    format,
    provider,
    model: source,
    seed,
    fallbackNotice: notice,
    validation: validateScene(code, format, text),
  });
  if (sourceCode) {
    const parts = readAssembly(sourceCode);
    if (!parts) throw Error('The current model has no convertible geometry.');
    return result(compileParts(parts, text, format, size), 'Saved geometry');
  }
  if (
    /\b(badminton|tennis)\b/i.test(text) &&
    !/\btable tennis\b/i.test(text) &&
    (!/\b(racket|racquet|shuttlecock|ball|shoe)s?\b/i.test(text) ||
      /\b(player|playing|court|game|match|people|person|rally)\b/i.test(text))
  ) {
    return result(
      racketScene(text, size, format),
      'Court animation',
      'Built a ' +
        (/\b(doubles|four|4)\b/i.test(text) ? 'doubles' : 'singles') +
        ' rally with a marked court, net and moving players.',
    );
  }
  const performers = format === 'worlds' && actorPlan(text);
  if (performers)
    return result(
      actorScene(performers, size),
      'Character animation',
      'Animated ' +
        performers.count +
        (performers.count === 1 ? ' character.' : ' characters.') +
        ' The movement is a simplified loop.',
    );
  const motion = motionPlan(text);
  if (motion?.mode === 'launch' && !/\b(car|truck|bike|motorcycle|launcher|robot|guitar)\b/i.test(text)) {
    const ship = localParts(
      text.replace(/\b(spacecraft|space shuttle|starship|spaceship)\b/gi, 'rocket').split(/\brocket\b/i)[0] +
        ' rocket',
    );
    if (ship)
      return result(
        compileParts(ship, text, format, size),
        'Flight animation',
        motion.station
          ? 'Animated the rocket departing the space station.'
          : 'Animated liftoff from a launch pad.',
      );
  }
  const moving = movingModel(text);
  if ((local || moving) && !visualReferences.length)
    return result(compileParts(local || moving, text, format, size), 'Local geometry');

  const { category } = extractPromptSemantics(text);
  const environments = {
    transit_bus: /\bbus\b/i,
    classroom: /\b(classroom|teacher)\b/i,
    city: /\b(city|metropolis|cityscape)\b/i,
    farm: /\bfarm\b/i,
    campus: /\bcampus\b/i,
    park: /\bpark\b/i,
    office: /\boffice\b/i,
    harbor: /\b(harbou?r|marina|dock)\b/i,
    airport: /\bairport\b/i,
    lighthouse: /\blighthouse\b/i,
    castle: /\bcastle\b/i,
    bakery: /\b(bakery|baker)\b/i,
    kitchen: /\b(kitchen|chef)\b/i,
    blacksmith: /\bblacksmith\b/i,
    submarine: /\bsubmarine\b/i,
    nature_waterfall: /\bwaterfall\b/i,
    aviation: /\b(airplane|aeroplane|plane)\b/i,
    wizard: /\bwizard\b/i,
    racing: /\b(racing|racecar|race car)\b/i,
  };
  const environment = Object.hasOwn(environments, category) && environments[category].test(text);
  if (
    environment &&
    !visualReferences.length &&
    (text.split(/\s+/).length <= 5 ||
      /\b(baking|cooking|teaching|working|studying|rolling|kneading|writing|landing|flying|racing|forging|lifting)\b/i.test(
        text,
      ))
  )
    return result(
      synthesizeProceduralScene(text, format, null, size),
      'Local scene builder',
      'Built a local approximation. Some details may differ.',
    );

  // Resolve explicit spatial relationships before asking for individual meshes.
  const objects = !motion && !visualReferences.length && splitComposition(text);
  if (objects) {
    const sources = new Set();
    const built = [];
    for (const object of objects) {
      const output = await generateScene({
        provider,
        apiKey,
        ollamaHost,
        model,
        format: 'worlds',
        size,
        prompt: object.subject,
        seed,
      });
      const parts = readAssembly(output.code);
      if (!parts) throw Error('Try generating this environment as a standalone scene.');
      built.push({ ...object, parts });
      sources.add(output.model);
    }
    return result(compileParts(placeObjects(built), text, format, size), [...sources].join(' + '));
  }

  const request = {
    system: provider === 'ollama' ? assemblyPrompt : geometryPrompt,
    seed,
    model,
    prompt:
      text +
      visualReferences
        .slice(0, 4)
        .map((r) => '\nReference: ' + String(r.title || '').slice(0, 140))
        .join(''),
  };
  const ask = (promptText) =>
    provider === 'gemini'
      ? callGeminiWithFallback({ ...request, prompt: promptText, apiKey })
      : callOllamaWithFallback({ ...request, prompt: promptText, host: ollamaHost });
  try {
    let reply = await ask(request.prompt);
    let attempt = readAttempt(reply.text, text);
    if (attempt.issues.length) {
      // One repair turn: hand the model its rejected reply and the concrete fixes.
      const repair =
        request.prompt +
        '\n\nYour previous reply was rejected. ' +
        attempt.issues.map((issue) => issue.message + ' ' + (issue.fix || '')).join(' ') +
        '\nRewrite the whole model correctly. Previous reply: ' +
        reply.text.slice(0, 900);
      try {
        const fixedReply = await ask(repair);
        const fixed = readAttempt(fixedReply.text, text);
        if (fixed.parts && fixed.issues.length < attempt.issues.length) {
          reply = fixedReply;
          attempt = fixed;
        }
      } catch (error) {
        if (/needs an animated scene/.test(error.message)) throw error;
        // The repair turn itself failed; the first attempt still stands.
      }
    }
    if (!attempt.parts) throw Error(attempt.issues[0]?.message || 'No usable geometry.');
    // Still incomplete after the repair turn: report it rather than ship weak geometry.
    if (attempt.issues.length) throw Error(attempt.issues[0].message);
    return result(compileParts(attempt.parts, text, format, size), reply.usedModel);
  } catch (error) {
    const reason =
      provider === 'gemini'
        ? 'Gemini could not build the model. Check the key or choose another model.'
        : /not reachable|No Ollama/.test(error.message)
          ? 'Start Ollama with an installed chat model, or connect Gemini.'
          : 'Ollama could not produce usable geometry. Try a different model or describe the main parts.';
    if (/identifying parts|Overlapping parts|animated scene/.test(error.message))
      throw Error(
        error.message +
          ' The model could not match this request. Try a different model or a more specific description.',
      );
    throw new Error(reason, { cause: error });
  }
}
