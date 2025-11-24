export enum ToolType {
  MOVE = 'MOVE',
  ERASER = 'ERASER',
  MASK = 'MASK', // Protects an area
  MAGIC_WAND = 'MAGIC_WAND', // Selects color to remove
  CROP = 'CROP',
}

export interface Point {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface AppState {
  imageLoaded: boolean;
  isProcessing: boolean;
  currentTool: ToolType;
  brushSize: number;
  tolerance: number; // For magic wand
  historyIndex: number;
  canUndo: boolean;
  canRedo: boolean;
}