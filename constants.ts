
export interface GLSLFunction {
  name: string;
  signature: string;
  category: string;
  desc: string;
}

export const INITIAL_SHADER = `#version 300 es
precision mediump float;
uniform float iTime;
uniform vec3 iResolution;
out vec4 fragColor;

// "The Neon Orbit" (WebGL 2.0 Edition)
// A clean slate for your creative coding.

void main() {
    // 1. Main Visuals (Centered UVs)
    vec2 uv = (gl_FragCoord.xy - 0.5 * iResolution.xy) / iResolution.y;
    
    // Procedural Rings
    float d = length(uv);
    vec3 col = 0.5 + 0.5 * cos(iTime + uv.xyx + vec3(0, 2, 4));
    
    float rings = sin(d * 20.0 - iTime * 2.0);
    float glow = 0.02 / abs(rings);
    col *= glow;
    
    // Output
    fragColor = vec4(col, 1.0);
}`;

export const MINIMAL_BLACK_SHADER = `#version 300 es
precision mediump float;
uniform float iTime;
uniform vec3 iResolution;
out vec4 fragColor;

void main() {
    fragColor = vec4(0.0, 0.0, 0.0, 1.0);
}`;

export const GEMINI_MODEL_FAST = 'gemini-3-flash-preview';
export const GEMINI_MODEL_SMART = 'gemini-3-pro-preview';

export const VERTEX_SHADER = `
attribute vec2 position;
void main() {
  gl_Position = vec4(position, 0.0, 1.0);
}
`;

export const VERTEX_SHADER_ES3 = `#version 300 es
in vec2 position;
void main() {
  gl_Position = vec4(position, 0.0, 1.0);
}
`;

// Local Autocomplete Dictionary for Instant Feedback
export const GLSL_KEYWORDS = [
    // Types
    'float', 'vec2', 'vec3', 'vec4', 'int', 'bool', 'mat2', 'mat3', 'mat4', 'sampler2D',
    // Storage
    'uniform', 'attribute', 'varying', 'const', 'in', 'out',
    // Built-in Vars
    'gl_FragCoord', 'gl_FragColor', 'gl_Position', 'iTime', 'iResolution', 'iMouse', 
    'iChannel0', 'iChannel1', 'iChannel2', 'iChannel3', 'fragColor',
    // Math
    'sin', 'cos', 'tan', 'atan', 'pow', 'exp', 'log', 'sqrt', 'abs', 'sign', 
    'floor', 'ceil', 'fract', 'mod', 'min', 'max', 'clamp', 'mix', 'step', 
    'smoothstep', 'length', 'distance', 'dot', 'cross', 'normalize', 'reflect', 
    'refract', 'texture', 'texture2D'
];

// Shared Documentation for Tooltips and Reference Panel
export const GLSL_DOCS: GLSLFunction[] = [
  // --- Math ---
  { name: 'sin', signature: 'float sin(float angle)', category: 'Math', desc: 'Sine of an angle (radians)' },
  { name: 'cos', signature: 'float cos(float angle)', category: 'Math', desc: 'Cosine of an angle (radians)' },
  { name: 'tan', signature: 'float tan(float angle)', category: 'Math', desc: 'Tangent of an angle (radians)' },
  { name: 'asin', signature: 'float asin(float x)', category: 'Math', desc: 'Arc sine' },
  { name: 'acos', signature: 'float acos(float x)', category: 'Math', desc: 'Arc cosine' },
  { name: 'atan', signature: 'float atan(float y, float x)', category: 'Math', desc: 'Arc tangent' },
  { name: 'sinh', signature: 'float sinh(float x)', category: 'Math', desc: 'Hyperbolic sine' },
  { name: 'cosh', signature: 'float cosh(float x)', category: 'Math', desc: 'Hyperbolic cosine' },
  { name: 'tanh', signature: 'float tanh(float x)', category: 'Math', desc: 'Hyperbolic tangent' },
  { name: 'pow', signature: 'float pow(float x, float y)', category: 'Math', desc: 'Power of x to y' },
  { name: 'exp', signature: 'float exp(float x)', category: 'Math', desc: 'Exponential (e^x)' },
  { name: 'log', signature: 'float log(float x)', category: 'Math', desc: 'Natural logarithm' },
  { name: 'sqrt', signature: 'float sqrt(float x)', category: 'Math', desc: 'Square root' },
  { name: 'inversesqrt', signature: 'float inversesqrt(float x)', category: 'Math', desc: 'Inverse square root (1/√x)' },
  { name: 'abs', signature: 'float abs(float x)', category: 'Math', desc: 'Absolute value' },
  { name: 'sign', signature: 'float sign(float x)', category: 'Math', desc: 'Sign of x (-1, 0, 1)' },
  { name: 'floor', signature: 'float floor(float x)', category: 'Math', desc: 'Nearest integer <= x' },
  { name: 'ceil', signature: 'float ceil(float x)', category: 'Math', desc: 'Nearest integer >= x' },
  { name: 'trunc', signature: 'float trunc(float x)', category: 'Math', desc: 'Nearest integer towards 0' },
  { name: 'round', signature: 'float round(float x)', category: 'Math', desc: 'Round to nearest integer' },
  { name: 'fract', signature: 'float fract(float x)', category: 'Math', desc: 'Fractional part (x - floor(x))' },
  { name: 'mod', signature: 'float mod(float x, float y)', category: 'Math', desc: 'Modulo (x - y * floor(x/y))' },
  { name: 'min', signature: 'float min(float x, float y)', category: 'Math', desc: 'Minimum value' },
  { name: 'max', signature: 'float max(float x, float y)', category: 'Math', desc: 'Maximum value' },
  { name: 'clamp', signature: 'float clamp(x, min, max)', category: 'Math', desc: 'Constrain x between min and max' },
  { name: 'mix', signature: 'T mix(T x, T y, float a)', category: 'Math', desc: 'Linear interpolation (lerp)' },
  { name: 'step', signature: 'float step(float edge, float x)', category: 'Math', desc: '0.0 if x < edge, else 1.0' },
  { name: 'smoothstep', signature: 'float smoothstep(e0, e1, x)', category: 'Math', desc: 'Hermite interpolation between edges' },
  { name: 'radians', signature: 'float radians(float degrees)', category: 'Math', desc: 'Convert degrees to radians' },
  { name: 'degrees', signature: 'float degrees(float radians)', category: 'Math', desc: 'Convert radians to degrees' },

  // --- Geometric ---
  { name: 'length', signature: 'float length(vec x)', category: 'Geometric', desc: 'Length of vector' },
  { name: 'distance', signature: 'float distance(p0, p1)', category: 'Geometric', desc: 'Distance between points' },
  { name: 'dot', signature: 'float dot(vec x, vec y)', category: 'Geometric', desc: 'Dot product' },
  { name: 'cross', signature: 'vec3 cross(vec3 x, vec3 y)', category: 'Geometric', desc: 'Cross product' },
  { name: 'normalize', signature: 'vec normalize(vec x)', category: 'Geometric', desc: 'Direction vector (length 1)' },
  { name: 'faceforward', signature: 'vec faceforward(N, I, Nref)', category: 'Geometric', desc: 'Orient normal to point away from I' },
  { name: 'reflect', signature: 'vec reflect(vec I, vec N)', category: 'Geometric', desc: 'Reflection direction' },
  { name: 'refract', signature: 'vec refract(vec I, vec N, eta)', category: 'Geometric', desc: 'Refraction direction' },

  // --- Matrix ---
  { name: 'matrixCompMult', signature: 'mat matrixCompMult(mat x, mat y)', category: 'Matrix', desc: 'Component-wise multiplication' },
  { name: 'outerProduct', signature: 'mat outerProduct(vec c, vec r)', category: 'Matrix', desc: 'Outer product (tensor product)' },
  { name: 'transpose', signature: 'mat transpose(mat m)', category: 'Matrix', desc: 'Transpose of a matrix' },
  { name: 'determinant', signature: 'float determinant(mat m)', category: 'Matrix', desc: 'Determinant of a matrix' },
  { name: 'inverse', signature: 'mat inverse(mat m)', category: 'Matrix', desc: 'Inverse of a matrix' },

  // --- Vector Relational ---
  { name: 'lessThan', signature: 'bvec lessThan(vec x, vec y)', category: 'Relational', desc: 'Component-wise x < y' },
  { name: 'greaterThan', signature: 'bvec greaterThan(vec x, vec y)', category: 'Relational', desc: 'Component-wise x > y' },
  { name: 'equal', signature: 'bvec equal(vec x, vec y)', category: 'Relational', desc: 'Component-wise x == y' },
  { name: 'notEqual', signature: 'bvec notEqual(vec x, vec y)', category: 'Relational', desc: 'Component-wise x != y' },
  { name: 'any', signature: 'bool any(bvec x)', category: 'Relational', desc: 'True if any component is true' },
  { name: 'all', signature: 'bool all(bvec x)', category: 'Relational', desc: 'True if all components are true' },
  { name: 'not', signature: 'bvec not(bvec x)', category: 'Relational', desc: 'Component-wise logical not' },

  // --- Texture ---
  { name: 'texture', signature: 'vec4 texture(sampler, coord)', category: 'Texture', desc: 'Sample texture (WebGL 2)' },
  { name: 'texture2D', signature: 'vec4 texture2D(s, coord)', category: 'Texture', desc: 'Sample texture (Legacy)' },
  { name: 'textureSize', signature: 'ivec textureSize(sampler, lod)', category: 'Texture', desc: 'Get size of texture' },
  { name: 'texelFetch', signature: 'vec4 texelFetch(sampler, ivec coord, lod)', category: 'Texture', desc: 'Fetch single texel by index' },

  // --- Derivative ---
  { name: 'dFdx', signature: 'genType dFdx(genType p)', category: 'Derivative', desc: 'Partial derivative w.r.t. x' },
  { name: 'dFdy', signature: 'genType dFdy(genType p)', category: 'Derivative', desc: 'Partial derivative w.r.t. y' },
  { name: 'fwidth', signature: 'genType fwidth(genType p)', category: 'Derivative', desc: 'Sum of absolute derivatives' },

  // --- Types ---
  { name: 'vec2', signature: 'vec2(float x, float y)', category: 'Type', desc: '2-component vector' },
  { name: 'vec3', signature: 'vec3(x, y, z)', category: 'Type', desc: '3-component vector' },
  { name: 'vec4', signature: 'vec4(x, y, z, w)', category: 'Type', desc: '4-component vector' },
  { name: 'mat2', signature: 'mat2(...)', category: 'Type', desc: '2x2 Matrix' },
  { name: 'mat3', signature: 'mat3(...)', category: 'Type', desc: '3x3 Matrix' },
  { name: 'mat4', signature: 'mat4(...)', category: 'Type', desc: '4x4 Matrix' },

  // --- Keywords ---
  { name: 'discard', signature: 'discard;', category: 'Keyword', desc: 'Discard the current fragment' },
  { name: 'return', signature: 'return [value];', category: 'Keyword', desc: 'Return from function' },
  { name: 'break', signature: 'break;', category: 'Keyword', desc: 'Break from loop' },
  { name: 'continue', signature: 'continue;', category: 'Keyword', desc: 'Continue to next loop iteration' },
  { name: 'struct', signature: 'struct Name { ... };', category: 'Keyword', desc: 'Define a structure' },
  { name: 'uniform', signature: 'uniform type name;', category: 'Keyword', desc: 'Global variable passed from app' },
  { name: 'in', signature: 'in type name;', category: 'Keyword', desc: 'Input variable' },
  { name: 'out', signature: 'out type name;', category: 'Keyword', desc: 'Output variable' },
  { name: 'const', signature: 'const type name = value;', category: 'Keyword', desc: 'Compile-time constant' },
];