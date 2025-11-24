import React, { useRef, useEffect, useState } from 'react';
import { ToolType, Point, Rect } from '../types';
import { removeColorWithProtection, loadImage, cropCanvas, upscaleCanvas } from '../utils/imageProcessing';
import { Button } from './Button';
import { Eraser, Move, Undo, Redo, Download, ZoomIn, ZoomOut, Trash2, Shield, Wand2, Crop, Maximize, Scissors } from 'lucide-react';

interface CanvasEditorProps {
  initialImageSrc: string | null;
  onReset: () => void;
}

export const CanvasEditor: React.FC<CanvasEditorProps> = ({ initialImageSrc, onReset }) => {
  // Canvases
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const maskCanvasRef = useRef<HTMLCanvasElement>(null); // For protection mask
  const containerRef = useRef<HTMLDivElement>(null);
  
  // State
  const [history, setHistory] = useState<ImageData[]>([]);
  const [historyStep, setHistoryStep] = useState(-1);
  const [scale, setScale] = useState(1);
  
  // Tool Config
  const [activeTool, setActiveTool] = useState<ToolType>(ToolType.MASK);
  const [brushSize, setBrushSize] = useState(30);
  const [tolerance, setTolerance] = useState(30);
  const [isDrawing, setIsDrawing] = useState(false);
  const [lastPos, setLastPos] = useState<Point | null>(null);

  // Crop State
  const [cropRect, setCropRect] = useState<Rect | null>(null);
  const [cropStart, setCropStart] = useState<Point | null>(null);

  // Initialize Canvas
  useEffect(() => {
    if (initialImageSrc && canvasRef.current && maskCanvasRef.current) {
      loadMainImage(initialImageSrc);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialImageSrc]);

  const loadMainImage = (src: string) => {
    if (!canvasRef.current || !maskCanvasRef.current) return;
    
    loadImage(src).then((img) => {
        const canvas = canvasRef.current!;
        const maskCanvas = maskCanvasRef.current!;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        
        // Limit max size
        const MAX_DIM = 3000;
        let w = img.width;
        let h = img.height;
        
        if (w > MAX_DIM || h > MAX_DIM) {
          const ratio = w / h;
          if (w > h) { w = MAX_DIM; h = MAX_DIM / ratio; } 
          else { h = MAX_DIM; w = MAX_DIM * ratio; }
        }

        canvas.width = w;
        canvas.height = h;
        maskCanvas.width = w;
        maskCanvas.height = h;

        if (ctx) {
            ctx.drawImage(img, 0, 0, w, h);
            saveToHistory();
        }
        
        // Initial fit
        if (containerRef.current) {
            const containerW = containerRef.current.clientWidth;
            const containerH = containerRef.current.clientHeight;
            const scaleX = (containerW - 80) / w;
            const scaleY = (containerH - 80) / h;
            setScale(Math.min(scaleX, scaleY, 1));
        }
    });
  }

  const saveToHistory = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const snapshot = ctx.getImageData(0, 0, canvas.width, canvas.height);
    
    setHistory((prev) => {
      const newHistory = prev.slice(0, historyStep + 1);
      return [...newHistory, snapshot];
    });
    setHistoryStep((prev) => prev + 1);
  };

  const undo = () => {
    if (historyStep > 0) {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        const prevData = history[historyStep - 1];
        canvas.width = prevData.width; // Resize if needed (undoing crop)
        canvas.height = prevData.height;
        if(maskCanvasRef.current) {
            maskCanvasRef.current.width = prevData.width;
            maskCanvasRef.current.height = prevData.height;
        }
        ctx.putImageData(prevData, 0, 0);
        setHistoryStep(historyStep - 1);
      }
    }
  };

  const redo = () => {
    if (historyStep < history.length - 1) {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        const nextData = history[historyStep + 1];
        canvas.width = nextData.width;
        canvas.height = nextData.height;
        if(maskCanvasRef.current) {
            maskCanvasRef.current.width = nextData.width;
            maskCanvasRef.current.height = nextData.height;
        }
        ctx.putImageData(nextData, 0, 0);
        setHistoryStep(historyStep + 1);
      }
    }
  };

  const getPointerPos = (e: React.MouseEvent | React.TouchEvent): Point => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    
    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : (e as React.MouseEvent).clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : (e as React.MouseEvent).clientY;

    return {
      x: (clientX - rect.left) / scale,
      y: (clientY - rect.top) / scale
    };
  };

  // --- Interaction Handlers ---

  const handleStart = (e: React.MouseEvent | React.TouchEvent) => {
    if (activeTool === ToolType.MOVE) return;
    
    const pos = getPointerPos(e);
    setIsDrawing(true);

    if (activeTool === ToolType.CROP) {
        setCropStart(pos);
        setCropRect({ x: pos.x, y: pos.y, w: 0, h: 0 });
    } else if (activeTool === ToolType.MAGIC_WAND) {
        handleMagicWand(pos);
        setIsDrawing(false); // Immediate action, no drag
    } else {
        setLastPos(pos);
        draw(pos);
    }
  };

  const handleMove = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing) return;
    const pos = getPointerPos(e);

    if (activeTool === ToolType.CROP && cropStart) {
        setCropRect({
            x: cropStart.x,
            y: cropStart.y,
            w: pos.x - cropStart.x,
            h: pos.y - cropStart.y
        });
    } else if (activeTool === ToolType.MAGIC_WAND) {
        // Do nothing on drag
    } else {
        draw(pos);
    }
  };

  const handleEnd = () => {
    if (isDrawing) {
      setIsDrawing(false);
      setLastPos(null);
      if (activeTool !== ToolType.CROP && activeTool !== ToolType.MAGIC_WAND && activeTool !== ToolType.MOVE) {
          saveToHistory();
      }
    }
  };

  // --- Tool Implementations ---

  const draw = (pos: Point) => {
    if (!lastPos) return;
    
    // Choose target canvas: Main or Mask
    const targetCanvas = activeTool === ToolType.MASK ? maskCanvasRef.current : canvasRef.current;
    if (!targetCanvas) return;
    
    const ctx = targetCanvas.getContext('2d');
    if (!ctx) return;

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = brushSize;

    if (activeTool === ToolType.MASK) {
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = 'rgba(255, 0, 0, 0.5)'; // Semi-transparent red
    } else if (activeTool === ToolType.ERASER) {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.strokeStyle = '#000';
    }

    ctx.beginPath();
    ctx.moveTo(lastPos.x, lastPos.y);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();

    setLastPos(pos);
  };

  const handleMagicWand = (pos: Point) => {
    const canvas = canvasRef.current;
    const maskCanvas = maskCanvasRef.current;
    if (!canvas || !maskCanvas) return;
    
    const ctx = canvas.getContext('2d');
    const maskCtx = maskCanvas.getContext('2d');
    
    if (ctx) {
        removeColorWithProtection(ctx, canvas.width, canvas.height, pos, tolerance, maskCtx);
        saveToHistory();
    }
  };

  const applyCrop = () => {
    if (!cropRect || !canvasRef.current || !maskCanvasRef.current) return;
    
    const imageData = cropCanvas(canvasRef.current, cropRect);
    if (imageData) {
        const canvas = canvasRef.current;
        const maskCanvas = maskCanvasRef.current;
        const ctx = canvas.getContext('2d');
        const maskCtx = maskCanvas.getContext('2d');

        canvas.width = imageData.width;
        canvas.height = imageData.height;
        maskCanvas.width = imageData.width;
        maskCanvas.height = imageData.height;

        ctx?.putImageData(imageData, 0, 0);
        maskCtx?.clearRect(0, 0, maskCanvas.width, maskCanvas.height); // Reset mask after crop
        
        saveToHistory();
        setCropRect(null);
        setCropStart(null);
        setActiveTool(ToolType.MOVE);
    }
  };

  const handleUpscale = () => {
      if(!canvasRef.current) return;
      const newDataUrl = upscaleCanvas(canvasRef.current, 2);
      loadMainImage(newDataUrl);
      // History will be saved by loadMainImage
  };

  const clearMask = () => {
      if (!maskCanvasRef.current) return;
      const ctx = maskCanvasRef.current.getContext('2d');
      ctx?.clearRect(0, 0, maskCanvasRef.current.width, maskCanvasRef.current.height);
  };

  const downloadImage = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const link = document.createElement('a');
    link.download = 'edited-image.png';
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  // If no image, don't render editor
  if (!initialImageSrc) return null;

  return (
    <div className="flex flex-col h-full w-full bg-gray-900">
      {/* Toolbar */}
      <div className="bg-gray-800 border-b border-gray-700 p-2 md:p-4 flex flex-wrap items-center justify-between gap-4 z-10 shadow-md">
        
        {/* Navigation & Tools */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0 scrollbar-hide">
             <Button 
                variant={activeTool === ToolType.MOVE ? 'primary' : 'secondary'} 
                onClick={() => { setActiveTool(ToolType.MOVE); setCropRect(null); }}
                icon={<Move size={18} />}
                title="Pan Mode"
            />
            
            <div className="w-px h-8 bg-gray-700 mx-1"></div>

             <Button 
                variant={activeTool === ToolType.MASK ? 'primary' : 'secondary'} 
                onClick={() => { setActiveTool(ToolType.MASK); setCropRect(null); }}
                icon={<Shield size={18} />}
                title="Isolate Area (Protect)"
            >
                Isolate
            </Button>

            <Button 
                variant={activeTool === ToolType.MAGIC_WAND ? 'primary' : 'secondary'} 
                onClick={() => { setActiveTool(ToolType.MAGIC_WAND); setCropRect(null); }}
                icon={<Wand2 size={18} />}
                title="Magic Wand (Remove Color)"
            >
                Color Rem.
            </Button>

             <Button 
                variant={activeTool === ToolType.ERASER ? 'primary' : 'secondary'} 
                onClick={() => { setActiveTool(ToolType.ERASER); setCropRect(null); }}
                icon={<Eraser size={18} />}
                title="Manual Eraser"
            />

            {/* Contextual Settings */}
            {(activeTool === ToolType.ERASER || activeTool === ToolType.MASK) && (
                 <div className="flex flex-col ml-2 bg-gray-700 p-1.5 rounded-lg w-32">
                    <div className="flex justify-between text-[10px] text-gray-300 mb-1">
                        <span>Brush</span>
                        <span>{brushSize}px</span>
                    </div>
                    <input 
                        type="range" min="5" max="200" 
                        value={brushSize} 
                        onChange={(e) => setBrushSize(Number(e.target.value))}
                        className="w-full h-1.5 bg-gray-600 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                    />
                 </div>
            )}

            {activeTool === ToolType.MAGIC_WAND && (
                 <div className="flex flex-col ml-2 bg-gray-700 p-1.5 rounded-lg w-32">
                    <div className="flex justify-between text-[10px] text-gray-300 mb-1">
                        <span>Tolerance</span>
                        <span>{tolerance}%</span>
                    </div>
                    <input 
                        type="range" min="1" max="100" 
                        value={tolerance} 
                        onChange={(e) => setTolerance(Number(e.target.value))}
                        className="w-full h-1.5 bg-gray-600 rounded-lg appearance-none cursor-pointer accent-pink-500"
                    />
                 </div>
            )}
        </div>

        {/* Global Actions */}
        <div className="flex items-center gap-2">
            <Button 
                variant={activeTool === ToolType.CROP ? 'primary' : 'secondary'}
                onClick={() => { setActiveTool(ToolType.CROP); setCropRect(null); }}
                icon={<Crop size={18} />}
                title="Crop Tool"
            />

            <Button 
                variant="secondary"
                onClick={handleUpscale}
                icon={<Maximize size={18} />}
                title="Upscale 2x"
            >
                2x
            </Button>
            
            <div className="w-px h-8 bg-gray-700 mx-1"></div>

            <Button variant="ghost" onClick={undo} disabled={historyStep <= 0} title="Undo">
                <Undo size={18} />
            </Button>
            <Button variant="ghost" onClick={redo} disabled={historyStep >= history.length - 1} title="Redo">
                <Redo size={18} />
            </Button>
            
            <div className="w-px h-8 bg-gray-700 mx-1"></div>

             <Button variant="ghost" onClick={() => setScale(s => Math.max(0.1, s - 0.1))} title="Zoom Out">
                <ZoomOut size={18} />
            </Button>
            <span className="text-xs w-8 text-center text-gray-400">{Math.round(scale * 100)}%</span>
            <Button variant="ghost" onClick={() => setScale(s => Math.min(3, s + 0.1))} title="Zoom In">
                <ZoomIn size={18} />
            </Button>
        </div>

        {/* Export/Reset */}
        <div className="flex items-center gap-2">
             <Button variant="secondary" onClick={onReset} className="text-red-400 hover:text-red-300 hover:bg-red-900/20 border-red-900/30">
                <Trash2 size={18} />
             </Button>
             <Button variant="primary" className="bg-green-600 hover:bg-green-500 border-green-500" onClick={downloadImage} icon={<Download size={18} />}>
                Save
             </Button>
        </div>
      </div>

      {/* Canvas Area */}
      <div 
        ref={containerRef}
        className={`flex-1 overflow-hidden bg-checkerboard relative flex items-center justify-center p-8 ${activeTool === ToolType.MOVE ? 'cursor-grab active:cursor-grabbing' : 'cursor-crosshair'}`}
        onMouseDown={handleStart}
        onMouseMove={handleMove}
        onMouseUp={handleEnd}
        onMouseLeave={handleEnd}
        onTouchStart={handleStart}
        onTouchMove={handleMove}
        onTouchEnd={handleEnd}
      >
        <div style={{ 
            transform: `scale(${scale})`, 
            transformOrigin: 'center center',
            position: 'relative',
            boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.5)' 
        }}>
            {/* Main Image Canvas */}
            <canvas
                ref={canvasRef}
                className="bg-transparent block"
            />
            
            {/* Protection Mask Canvas Overlay */}
            <canvas 
                ref={maskCanvasRef}
                className={`absolute inset-0 pointer-events-none opacity-50 transition-opacity duration-200 ${activeTool === ToolType.MASK || activeTool === ToolType.MAGIC_WAND ? 'opacity-50' : 'opacity-0'}`}
            />

            {/* Crop Overlay */}
            {activeTool === ToolType.CROP && cropRect && (
                <div 
                    className="absolute border-2 border-white shadow-[0_0_0_9999px_rgba(0,0,0,0.5)] pointer-events-none"
                    style={{
                        left: cropRect.w > 0 ? cropRect.x : cropRect.x + cropRect.w,
                        top: cropRect.h > 0 ? cropRect.y : cropRect.y + cropRect.h,
                        width: Math.abs(cropRect.w),
                        height: Math.abs(cropRect.h),
                    }}
                >
                    <div className="absolute -bottom-10 left-1/2 -translate-x-1/2 pointer-events-auto">
                        <Button variant="primary" onClick={(e) => { e.stopPropagation(); applyCrop(); }} icon={<Scissors size={14}/>}>
                            Crop
                        </Button>
                    </div>
                </div>
            )}
        </div>
        
        {/* Helper Hint */}
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-gray-800/90 text-white px-4 py-2 rounded-full text-sm backdrop-blur-sm pointer-events-none border border-gray-700 shadow-lg">
            {activeTool === ToolType.MASK && "Paint over the subject you want to keep (Protect)"}
            {activeTool === ToolType.MAGIC_WAND && "Click background color to remove. Protected areas are safe."}
            {activeTool === ToolType.CROP && "Drag to select crop area"}
            {activeTool === ToolType.ERASER && "Manually erase pixels"}
            {activeTool === ToolType.MOVE && "Drag to pan image"}
        </div>
        
        {/* Mask Actions */}
        {(activeTool === ToolType.MASK || activeTool === ToolType.MAGIC_WAND) && (
            <div className="absolute top-4 right-4 pointer-events-auto">
                 <Button variant="secondary" onClick={clearMask} className="text-xs py-1 px-3">
                    Clear Mask
                 </Button>
            </div>
        )}

      </div>
    </div>
  );
};
