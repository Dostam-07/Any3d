// Check the actual geometry labels, never the prompt echoed in the title.
// Require identifying details for common subjects even when the model returns
// well-formed JSON. This is a coarse filter, not a visual similarity score.
const features = [
  [
    /\b(rocket|spaceship|spacecraft|shuttle)\b/,
    /hull|fuselage|tank|body/,
    /nozzle|engine|thruster|exhaust|booster/,
  ],
  [/\b(airplane|plane|jet|aircraft)\b/, /wing/, /cockpit|engine|fuselage|tail/],
  [/\b(bicycle|motorcycle|bike)\b/, /wheel|tire|tyre/, /bar|frame|pedal|saddle/],
  [/\b(car|truck|bus|van|train|tractor)\b/, /wheel|tire|tyre|track/, /cab|wind|door|body|chassis/],
  [/\b(helicopter|drone)\b/, /rotor|blade|propeller/],
  [
    /\b(person|man|woman|boy|girl|people|human|player|child|dancer)s?\b/,
    /head|face/,
    /leg|trouser|foot|shoe/,
    /hand|arm/,
  ],
  [
    /\b(cat|dog|bear|lion|tiger|elephant|horse|bunny|rabbit|panda|fox|giraffe|dinosaur|dragon|monkey)s?\b/,
    /head|snout|ear/,
    /leg|paw|foot|feet|tail/,
  ],
  [/\b(bird|penguin|eagle|parrot|owl|duck)s?\b/, /wing|flipper/, /beak|bill/],
  [/\b(guitar|violin|ukulele)\b/, /neck|fret/, /string|bridge|peg/],
  [/\b(telescope|microscope|binoculars)\b/, /optic|lens|eyepiece|mirror/],
  [/\b(tree|palm)\b/, /trunk|bark/, /branch|leav|leaf|crown|canopy|frond/],
  [/\b(boat|ship|yacht)\b/, /hull|deck|bow/, /mast|sail|cabin|motor|bridge/],
];
// Turn a label pattern like /nozzle|engine|thruster/ into words a prompt can name.
const examples = (pattern) =>
  pattern.source
    .replace(/\\b/g, '')
    .split('|')
    .join(', ');

// Every finding carries a fix the model can act on in a repair turn.
// repairable:false means the request itself cannot be answered with static parts.
export function partIssues(parts, text) {
  const issues = [];
  const names = parts.map(([n]) => n.toLowerCase());
  const distinctive = new Set(
    names
      .map((n) => n.replace(/[\d_-]+/g, ' ').trim())
      .filter(
        (n) =>
          n &&
          !/^(left|right|top|bottom|base|center|main|box|block|sphere|cube|ball|shape|part|cone|cylinder|torus|object|detail|component|roundbox)( \w{0,2})?$/.test(
            n,
          ),
      ),
  );
  if (distinctive.size < 3)
    issues.push({
      message: 'Too few identifying parts.',
      fix: 'Name each part after what it is (wheel, roof, handle, wing), never box1 or part2.',
    });
  for (const [subject, ...tests] of features) {
    if (!subject.test(text.toLowerCase())) continue;
    const missing = tests.filter((pattern) => !names.some((n) => pattern.test(n)));
    if (missing.length)
      issues.push({
        message: 'Missing identifying parts for ' + text.toLowerCase().match(subject)[0] + '.',
        fix: 'Include parts named for: ' + missing.map(examples).join('; ') + '.',
      });
  }
  if (
    /\b(playing|dancing|working|fighting|swimming|walking|running|riding|singing|cooking|chasing|throwing|kicking)\b/i.test(
      text,
    )
  )
    issues.push({ message: 'This action needs an animated scene.', repairable: false });
  const centers = new Set(parts.map((p) => p.slice(3, 6).join(',')));
  if (centers.size < 3)
    issues.push({
      message: 'Overlapping parts.',
      fix: 'Place the parts apart from each other so at least three sit at different centers.',
    });
  return issues;
}

export function checkParts(parts, text) {
  const [issue] = partIssues(parts, text);
  if (issue) throw Error(issue.message);
}
