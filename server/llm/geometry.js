// Small local models can describe parts much more reliably than writing a complete
// program against an unfamiliar rendering API. The reply is data, never code.
export const geometryPrompt = `You design recognizable 3D models by assembling colored solid parts. Output JSON only: {"parts":["name shape #rrggbb X Y Z width height depth rx ry rz", ...]}.
Each string is ONE physical part. One-word part name, shape (box, roundbox, sphere, cylinder, cone, torus), hex color, then 9 numbers separated by spaces. XYZ is CENTER. Y is up, floor Y=0. Positive Z is front. Size is FULL width height depth. Cylinder and cone stand upright. Torus faces front. Last 3 numbers are rotations in degrees, normally 0 0 0.
Example for a four-legged square stool:
{"parts":["seat roundbox #ee7832 0 4 0 5 1 5 0 0 0","leftFront cylinder #885533 -2 1.75 2 0.5 3.5 0.5 0 0 0","rightFront cylinder #885533 2 1.75 2 0.5 3.5 0.5 0 0 0","leftBack cylinder #885533 -2 1.75 -2 0.5 3.5 0.5 0 0 0","rightBack cylinder #885533 2 1.75 -2 0.5 3.5 0.5 0 0 0"]}
Build the USER's subject. Start with its main volume then attach distinctive smaller parts. Think about proportions, symmetry and contact. Use 8 to 22 parts, approximately 10 units total size. Respect requested quantities, materials and colors. Only include what was requested. No background or base unless requested.`;

// Constrain each field at decoding time. Tiny models otherwise often return
// prose, missing coordinates or examples copied verbatim from the prompt.
const fields = {
  name: { type: 'string' },
  shape: { enum: ['cylinder', 'sphere', 'box', 'cone', 'torus', 'roundbox'] },
  color: { type: 'string' },
  size: { type: 'array', items: { type: 'integer' }, minItems: 3, maxItems: 3 },
  placement: { enum: ['center', 'top', 'bottom', 'left', 'right', 'front', 'back', 'sides', 'corners'] },
  parent: { type: 'string' },
};
export const geometrySchema = {
  type: 'object',
  properties: {
    parts: {
      type: 'array',
      minItems: 4,
      maxItems: 14,
      items: { type: 'object', properties: fields, required: Object.keys(fields) },
    },
  },
  required: ['parts'],
};

export const assemblyPrompt = `Create the requested 3D object using JSON. Describe 6 to 10 real, physical components, including distinctive parts. Use unique one-word part names and basic color names. Size means [width, height, depth] in centimeters. Placement describes where this part attaches to the parent, the name of a previous part. First part is the main body, center root. Use sides for pairs and corners for four legs.`;
