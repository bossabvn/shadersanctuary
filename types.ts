export enum AIMode {
  VERIFY = 'Verify',
  ITERATE = 'Iterate',
  AUTHOR = 'Author',
  INTERFACE = 'Interface'
}

export interface HistoryNode {
  id: string;
  timestamp: number;
  prompt: string;
  code: string;
  parentId: string | null;
}

export interface UniformControl {
  name: string;
  type: 'float' | 'vec2' | 'vec3' | 'color';
  value: any;
  min?: number;
  max?: number;
}

export interface ShaderState {
  code: string;
  isValid: boolean;
  error: string | null;
}

export interface GenerateControlsResponse {
  code?: string;
  controls?: UniformControl[];
  requiresMoreTime?: boolean;
  estimatedTime?: number;
}

export interface GeminiResponse {
  code?: string;
  explanation?: string;
  controls?: UniformControl[];
  suggestion?: string; // For Co-Pilot
}