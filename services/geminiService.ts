import { GoogleGenAI, Type } from "@google/genai";
import { GEMINI_MODEL_FAST, GEMINI_MODEL_SMART } from '../constants';
import { UniformControl, GenerateControlsResponse } from '../types';

let genAI: GoogleGenAI | null = null;

const getAI = () => {
  if (!genAI && process.env.API_KEY) {
    genAI = new GoogleGenAI({ apiKey: process.env.API_KEY });
  }
  return genAI;
};

export const generateShaderCode = async (currentCode: string, prompt: string): Promise<string> => {
  const ai = getAI();
  if (!ai) throw new Error("API Key missing or invalid");

  const systemInstruction = `You are a GLSL shader expert. 
  Your task is to modify the provided GLSL fragment shader based on the user's prompt.
  - ONLY return the raw GLSL code. Do not use Markdown blocks.
  - Keep 'uniform float iTime;' and 'uniform vec3 iResolution;' 
  - Ensure the code is valid GLSL ES 3.00 (WebGL 2 compatible).
  - Use '#version 300 es' at the top.
  - Use 'out vec4 fragColor;' output instead of gl_FragColor.
  - Use 'texture()' instead of 'texture2D()'.`;

  // Use Pro model for coding tasks (Complex Text Tasks)
  const response = await ai.models.generateContent({
    model: GEMINI_MODEL_SMART,
    contents: `
    CURRENT CODE:
    ${currentCode}

    USER PROMPT:
    ${prompt}
    `,
    config: {
      systemInstruction: systemInstruction,
      temperature: 0.7,
    }
  });

  // Clean up potential markdown formatting if the model disobeys slightly
  let code = response.text || "";
  code = code.replace(/```glsl/g, '').replace(/```/g, '').trim();
  
  if (!code) {
      throw new Error("AI returned empty response");
  }

  return code;
};

export const generateControls = async (currentCode: string, prompt: string, forceExtendedThinking = false): Promise<GenerateControlsResponse> => {
  const ai = getAI();
  if (!ai) throw new Error("API Key missing or invalid");

  // STRATEGY: 
  // If forceExtendedThinking is false, we set a MEDIUM budget to allow decent autonomy (up to 180s tasks).
  // If it needs more time (super-complex), it sets requiresMoreTime=true.
  // If forceExtendedThinking is true, we give it the MAX budget.
  
  const thinkingBudget = forceExtendedThinking ? 32768 : 8192;

  const response = await ai.models.generateContent({
    model: GEMINI_MODEL_SMART,
    contents: `
    CURRENT CODE:
    ${currentCode}

    USER REQUEST:
    ${prompt}
    
    TASK:
    1. Assess the complexity of the request.
    2. If the request is EXTREMELY complex and requires massive reasoning (taking > 180 seconds), AND 'requiresMoreTime' was not already granted:
       - Set 'requiresMoreTime' to true.
       - Set 'estimatedTime' to your best guess in seconds (e.g., 200, 300).
       - DO NOT generate code or controls yet.
    3. If the request is manageable (< 180s) OR 'forceExtendedThinking' is active:
       - Modify the shader code.
       - Define UI controls.
       - Set 'requiresMoreTime' to false.
       - Use GLSL ES 3.00 syntax.
    `,
    config: {
      thinkingConfig: { thinkingBudget: thinkingBudget },
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          requiresMoreTime: { type: Type.BOOLEAN, description: "True if task is complex and exceeds 180s estimate." },
          estimatedTime: { type: Type.NUMBER, description: "Estimated seconds to complete (if requiring more time)." },
          code: { type: Type.STRING, description: "The full modified GLSL code (only if requiresMoreTime is false)" },
          controls: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                type: { type: Type.STRING, enum: ["float", "vec2", "vec3", "color"] },
                value: { type: Type.ARRAY, items: { type: Type.NUMBER } },
                min: { type: Type.NUMBER },
                max: { type: Type.NUMBER }
              },
              required: ["name", "type", "value"]
            }
          }
        }
      }
    }
  });

  const text = response.text;
  if (!text) throw new Error("No response from AI");
  
  try {
    return JSON.parse(text);
  } catch (e) {
    console.error("Failed to parse JSON", text);
    throw new Error("AI returned invalid structure");
  }
};

export const generateCoPilotSuggestion = async (currentCode: string, cursorIndex: number): Promise<{ code: string, explanation: string } | null> => {
    const ai = getAI();
    if (!ai) return null;

    // Split code to give context
    const beforeCursor = currentCode.substring(0, cursorIndex);
    const afterCursor = currentCode.substring(cursorIndex);

    const response = await ai.models.generateContent({
        model: GEMINI_MODEL_FAST,
        contents: `You are an intelligent autocomplete engine for GLSL (WebGL 2.0 / ES 3.00).
        
        CONTEXT:
        ${beforeCursor}[CURSOR]${afterCursor}

        TASK:
        1. Provide the code completion starting exactly at [CURSOR].
        2. Provide a very brief (max 10 words) technical explanation of what this addition does.

        Return JSON.
        `,
        config: {
            temperature: 0.2,
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                code: { type: Type.STRING },
                explanation: { type: Type.STRING }
              }
            }
        }
    });

    const text = response.text;
    if (!text) return null;

    try {
      const json = JSON.parse(text);
      if (!json.code) return null;
      return json;
    } catch (e) {
      return null;
    }
}