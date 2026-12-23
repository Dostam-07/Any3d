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
export function checkParts(parts, text) {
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
  if (distinctive.size < 3) throw Error('Too few identifying parts.');
  for (const [subject, ...tests] of features) {
    if (subject.test(text.toLowerCase()) && tests.some((pattern) => !names.some((n) => pattern.test(n))))
      throw Error('Missing identifying parts for ' + text.toLowerCase().match(subject)[0] + '.');
  }
  if (
    /\b(playing|dancing|working|fighting|swimming|walking|running|riding|singing|cooking|chasing|throwing|kicking)\b/i.test(
      text,
    )
  )
    throw Error('This action needs an animated scene.');
  const centers = new Set(parts.map((p) => p.slice(3, 6).join(',')));
  if (centers.size < 3) throw Error('Overlapping parts.');
}
