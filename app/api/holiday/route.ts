import { NextResponse } from 'next/server';
import { saveToGallery } from '../_lib/gallery';

// TVE Holiday '26 booth. Image generation runs on OpenAI's gpt-image-1
// (high input fidelity keeps real faces intact). If OPENAI_API_KEY is not
// configured, or OpenAI fails, it falls back to Gemini so the booth never
// goes dark.

export const maxDuration = 60;

const GEMINI_MODELS = ['gemini-3.1-flash-image', 'gemini-2.5-flash-image'];

const THEMES: Record<string, string> = {
  lebowski:
    'lounging in a retro 1970s Los Angeles bowling alley at night, wearing shaggy bathrobes, cozy cardigans and vintage bowling shirts, holding creamy white cocktails, polished wood lanes and an orange ball return glowing behind them, warm amber light, laid-back slacker-comedy energy',
  kingpin:
    'as flamboyant 1990s professional ten-pin bowlers at a gaudy televised national championship, sequined and ruffled bowling outfits, outrageous comb-over hairdos, a gleaming trophy and packed arena crowd behind them, broad sports-comedy energy',
  cheese:
    'mid-tumble chasing a giant wheel of cheese down an impossibly steep green English hillside, grass flying, limbs flailing joyfully, a crowd of cheering spectators lining the hill, overcast British sky, chaotic sports-photography action shot',
  sweater:
    'wearing spectacularly tacky knitted holiday sweaters with pom-poms and tinsel, posed proudly in a cheesy 1980s studio portrait with a laser-beam backdrop, soft glamour lighting, gentle lens haze',
  wonderland:
    'in a sparkling winter wonderland at dusk, ice skating together on a frozen pond among snow-dusted pines, strings of fairy lights and a cozy glowing cabin behind them, northern lights shimmering overhead, gentle falling snow',
  vacation:
    'posed in front of a suburban family house absurdly overloaded with thousands of blinding Christmas lights covering every surface, an oversized Christmas tree jammed through the front window, a wood-paneled station wagon in the snowy driveway, one person holding a tangled ball of lights, exasperated-but-joyful 1980s holiday-family-comedy energy',
  charliebrown:
    'rendered as hand-drawn 1960s television holiday-special cartoon characters with simple rounded faces, dot eyes and warm squiggly smiles, gathered on a snowy outdoor stage around a tiny sparse sagging Christmas tree bending under a single red ornament, a happy little beagle dancing on top of a red doghouse nearby, flat mid-century cartoon backgrounds, soft pastel snow and a gentle jazz-piano winter-night mood',
  rudolph:
    'rendered as vintage 1960s stop-motion holiday-special puppets with charming simplified felt-and-wood doll features and visible hand-crafted texture, standing in a sparkling stylized snowbank landscape of ice and pine trees beside a young fawn reindeer whose bright red nose glows like a lightbulb, a jolly snowman strumming a banjo and striped candy-cane signposts nearby, warm retro Christmas-card lighting',
  thirtyrock:
    'backstage at a big-network late-night sketch-comedy TV show inside a famous Art Deco Manhattan skyscraper — posed in the chaotic writers room among coffee cups, takeout containers and stacks of cue cards, the glowing studio stage visible through glass behind them, peacock-hued studio branding, snappy sitcom energy',
  tomsgift:
    'in a gloriously over-the-top Canadian tableau: wearing knit toques, earflap hats and plaid flannel, seated behind a table of stubby beer bottles and plates of back bacon in front of a purple-and-blue GREAT WHITE NORTH world-map backdrop, a proud red-serge Mountie in a wide-brimmed campaign hat giving a thumbs-up beside them, snowshoes and hockey sticks on the wall, a friendly moose peeking into frame and maple leaves drifting down',
  uno:
    'as absolutely over-the-top superfans of a classic four-color card game, decked head to toe in vivid red, yellow, green and blue: full face paint split into the four card colors, giant colored mohawk and afro wigs, spiked hats covered in playing cards, capes and jerseys printed with oversized cards bearing white oval swooshes, big numbers, SKIP and REVERSE arrow symbols and a draw-four of stacked colored cards, chunky rings, bead necklaces and wristbands in the card colors, raucous stadium-superfan energy cranked all the way up — no cards floating or falling through the air',
  diehard:
    'as wisecracking 1980s action-movie heroes on Christmas Eve inside a gleaming corporate skyscraper atrium decked with a giant Christmas tree — grimy white tank tops and rolled-up dress shirts, clutching walkie-talkies, one crawling out of a steel air vent, a red Santa hat with HO-HO-HO scrawled on it nearby, dramatic searchlights sweeping through floor-to-ceiling windows, scattered papers drifting like confetti, gritty 1980s action-thriller film grain — no weapons of any kind anywhere in the image',
  polar:
    'aboard a magical steam train racing through moonlit snowy mountains on Christmas Eve — standing in the warm golden passenger car in cozy pajamas and robes, holding steaming mugs of hot chocolate while a cheerful conductor punches glowing golden tickets, frost creeping across the windows, the massive steam engine curving ahead along the snowy track, wondrous storybook-adventure lighting',
  christmasla:
    'celebrating Christmas the Los Angeles way: in Santa hats and sunglasses on a sunny bungalow lawn, beside a palm tree wrapped in string lights and an inflatable snowman, a surfboard with a giant red bow leaning nearby, iced drinks and street tacos in hand, golden-hour light, the Hollywood sign tiny in the distant hills, 75-degrees-in-December energy',
  grinchcoaster:
    'riding together in the front car of a roller coaster mid-plunge through a snowy nighttime storybook mountain village of curly candy-colored houses, hands up and screaming with joy, snow spraying off the icy track, strings of holiday lights whipping past — and squeezed into the car right behind them, a grumpy furry green creature in a baggy red Santa coat gripping the safety bar and grinning wickedly, flying snowflakes and slight motion blur, dynamic coaster-camera action-photo angle',
  grinch:
    'transformed into live-action Whoville residents in a whimsical live-action storybook holiday-fantasy style — each person gets a playfully upturned button nose, rosy wind-bitten cheeks and an extravagant gravity-defying swooped hairdo, while keeping their real facial features, skin tone and expressions clearly recognizable — in a snow-covered storybook mountain village with curly candy-colored architecture, swirling snowflakes and glowing lanterns, a grumpy furry green creature in a baggy red Santa coat sneaking INTO the photo from one side — only about half of his body visible, cut off by the edge of the frame as if caught mid-creep, smirking right at the camera',
  blades:
    'as flamboyant competitive pairs figure skaters striking a dramatic routine pose on Olympic ice, outrageously sequined, feathered and skin-tight skating costumes, a spray of shaved ice, dramatic arena spotlights and a packed roaring crowd, absurd 2000s sports-comedy energy',
  wizard:
    'as wizards in flowing dark hooded school robes with striped house scarves, each holding a glowing wand mid-spell, inside a candlelit grand stone castle great hall with hundreds of floating candles, long banquet tables and owls swooping overhead, magical golden light, cinematic fantasy-adventure style',
};

function buildPrompt(theme: string, n: number): string {
  const subject =
    n === 1
      ? 'the person in the attached photo'
      : `the ${n} people in the ${n} attached photos together in one single scene — the image must contain exactly ${n} people, one per attached photo, posed together naturally as a group —`;
  const headcount =
    n === 1
      ? 'HARD RULE — HEADCOUNT: this image contains EXACTLY ONE human being: the person from the attached photo. No second adult or companion appears anywhere in the foreground or midground. '
      : `HARD RULE — HEADCOUNT: this image contains EXACTLY ${n} human beings: the people from the attached photos, no one else. `;
  const stylized = theme === 'charliebrown' || theme === 'rudolph' || theme === 'grinch';
  const opening = stylized
    ? `A beautifully crafted holiday scene of ${subject} ${THEMES[theme]}. `
    : `A photorealistic, cinematic photograph of ${subject} ${THEMES[theme]}. `;
  const preserve = stylized
    ? 'Within the described art style, each person stays clearly recognizable — same hair, coloring, apparent age, gender, expression and overall look. '
    : "Each person must preserve that person's real facial features, expression, skin tone, apparent age, gender and hair exactly, with faces fully visible. ";
  return (
    headcount +
    opening +
    preserve +
    'The ONLY featured people in the image are the ones from the attached photo(s) — never add any other person standing with them, next to them or near them. Any additional figures must be either the theme\'s own characters (Santa, elves, mascots, cartoon creatures) or a clearly distant, out-of-focus background crowd, never strangers sharing the foreground. ' +
    'Blend everyone seamlessly into the scene with matching lighting, color grading, grain and camera angle so it looks like one single professionally shot photograph, not a collage or paste. ' +
    'If the scene description mentions plural clothing, drinks or props, they belong only to the people from the attached photo(s). ' +
    'Landscape orientation, composed with every face comfortably inside the frame, at least 5% away from every edge. No text, no watermark, no logo. ' +
    (n === 1 ? 'Final check: exactly one human in the frame.' : `Final check: exactly ${n} humans in the frame.`)
  );
}

const OPENAI_MODELS = ['gpt-image-1', 'gpt-image-1-mini'];

async function tryOpenAI(prompt: string, faces: string[]): Promise<{ image?: string; error: string }> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) return { error: 'OPENAI_API_KEY not configured' };
  let lastError = 'all openai models failed';
  for (const model of OPENAI_MODELS) {
  try {
    const form = new FormData();
    form.append('model', model);
    form.append('prompt', prompt);
    form.append('size', '1536x1024');
    form.append('quality', 'high');
    if (model === 'gpt-image-1') form.append('input_fidelity', 'high');
    faces.forEach((f, i) => {
      form.append('image[]', new Blob([Buffer.from(f, 'base64')], { type: 'image/jpeg' }), `face${i + 1}.jpg`);
    });
    const r = await fetch('https://api.openai.com/v1/images/edits', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}` },
      body: form,
    });
    const j = await r.json();
    if (!r.ok) {
      lastError = `openai ${r.status}: ${String(j?.error?.message || '').slice(0, 300)}`;
      continue;
    }
    const b64 = j?.data?.[0]?.b64_json;
    if (b64) return { image: b64, error: '' };
    lastError = 'no image in openai response';
  } catch (e) {
    lastError = e instanceof Error ? e.message : 'openai fetch failed';
  }
  }
  return { error: lastError };
}

async function tryGemini(prompt: string, faces: string[]): Promise<{ image?: string; error: string }> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return { error: 'GEMINI_API_KEY not configured' };
  const parts: object[] = [{ text: prompt }];
  for (const f of faces) parts.push({ inline_data: { mime_type: 'image/jpeg', data: f } });
  let lastError = 'all models failed';
  for (const model of GEMINI_MODELS) {
    try {
      const r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
          body: JSON.stringify({
            contents: [{ parts }],
            generationConfig: {
              responseModalities: ['TEXT', 'IMAGE'],
              imageConfig: { aspectRatio: '3:2' },
            },
          }),
        }
      );
      if (!r.ok) {
        lastError = `gemini http ${r.status}: ${(await r.text()).slice(0, 300)}`;
        continue;
      }
      const j = await r.json();
      const ps = j?.candidates?.[0]?.content?.parts || [];
      for (const p of ps) {
        const d = p?.inlineData?.data || p?.inline_data?.data;
        if (d) return { image: d, error: '' };
      }
      lastError = 'no image in gemini response';
    } catch (e) {
      lastError = e instanceof Error ? e.message : 'gemini fetch failed';
    }
  }
  return { error: lastError };
}

export async function POST(req: Request) {
  let body: { imagesB64?: string[]; imageB64?: string; theme?: string; bucket?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'invalid JSON' }, { status: 400 });
  }
  const faces: string[] = Array.isArray(body?.imagesB64)
    ? body.imagesB64.filter((f) => typeof f === 'string' && f.length > 0).slice(0, 5)
    : body?.imageB64
      ? [String(body.imageB64)]
      : [];
  if (!faces.length) {
    return NextResponse.json({ error: 'imagesB64 required' }, { status: 400 });
  }
  const theme = THEMES[String(body.theme)] ? String(body.theme) : 'wonderland';
  const prompt = buildPrompt(theme, faces.length);

  const finish = async (d: string) => {
    const bucket = body.bucket === 'growth26' ? 'growth26' : 'holiday26';
    await saveToGallery(d, `holiday-${theme}`, bucket).catch(() => {});
    return NextResponse.json({ image: d });
  };

  // Some themes get a fallback ladder: if both engines refuse the full
  // scene, progressively softer variants keep the booth from erroring.
  const prompts: string[] = [prompt];
  if (theme === 'grinchcoaster') {
    prompts.push(prompt.replace(
      ' — and squeezed into the car right behind them, a grumpy furry green creature in a baggy red Santa coat gripping the safety bar and grinning wickedly',
      ''
    ));
  }
  if (theme === 'grinch') {
    prompts.push(
      prompt.replace(
        ', a grumpy furry green creature in a baggy red Santa coat sneaking INTO the photo from one side — only about half of his body visible, cut off by the edge of the frame as if caught mid-creep, smirking right at the camera',
        ''
      ),
      prompt.replace(
        /transformed into live-action Whoville residents[^—]*— each person gets a playfully upturned button nose, rosy wind-bitten cheeks and an extravagant gravity-defying swooped hairdo, while keeping their real facial features, skin tone and expressions clearly recognizable — /,
        ''
      )
    );
  }

  let lastErr = '';
  for (const p of prompts) {
    const oa = await tryOpenAI(p, faces);
    if (oa.image) return finish(oa.image);
    const gm = await tryGemini(p, faces);
    if (gm.image) return finish(gm.image);
    lastErr = `${oa.error}; fallback: ${gm.error}`;
  }
  return NextResponse.json({ error: lastErr }, { status: 502 });
}
