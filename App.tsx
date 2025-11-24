import React, { useState } from 'react';
import { CanvasEditor } from './components/CanvasEditor';
import { fileToBase64 } from './utils/imageProcessing';
import { Upload, Sliders, Scissors, Layers } from 'lucide-react';

const App: React.FC = () => {
  const [imageSrc, setImageSrc] = useState<string | null>(null);

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      try {
        const base64 = await fileToBase64(file);
        setImageSrc(base64);
      } catch (error) {
        console.error("Error reading file:", error);
        alert("Could not read file.");
      }
    }
  };

  const handleReset = () => {
    if (confirm("Are you sure? All changes will be lost.")) {
      setImageSrc(null);
    }
  };

  return (
    <div className="h-screen w-screen flex flex-col bg-gray-900 text-gray-100 overflow-hidden">
      {!imageSrc ? (
        <div className="flex-1 flex flex-col items-center justify-center p-4">
          <div className="max-w-2xl w-full text-center space-y-8">
            <div className="space-y-2">
              <h1 className="text-4xl md:text-6xl font-black tracking-tighter text-white">
                PRO <span className="bg-gradient-to-r from-pink-500 to-violet-500 bg-clip-text text-transparent">EDITOR</span>
              </h1>
              <p className="text-gray-400 text-lg">
                Privacy-first, browser-based image editing. No cloud uploads.
              </p>
            </div>

            <div className="bg-gray-800/50 border-2 border-dashed border-gray-700 rounded-3xl p-12 hover:border-pink-500 hover:bg-gray-800 transition-all duration-300 group cursor-pointer relative shadow-2xl">
              <input 
                type="file" 
                accept="image/*" 
                onChange={handleFileUpload} 
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
              />
              <div className="flex flex-col items-center gap-4">
                <div className="h-20 w-20 bg-gray-700 rounded-2xl flex items-center justify-center group-hover:scale-110 transition-transform duration-300 shadow-xl border border-gray-600">
                  <Upload className="h-10 w-10 text-pink-400" />
                </div>
                <div>
                  <h3 className="text-xl font-semibold text-white">Click or Drag Image</h3>
                  <p className="text-sm text-gray-500 mt-2">Process High-Res Locally</p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-left">
                <div className="p-4 bg-gray-800/50 rounded-xl border border-gray-700 hover:border-gray-600 transition-colors">
                    <div className="flex items-center gap-3 mb-2">
                        <div className="p-2 bg-pink-500/10 rounded-lg">
                            <Layers className="h-5 w-5 text-pink-400" />
                        </div>
                        <h4 className="font-semibold">Isolation Mask</h4>
                    </div>
                    <p className="text-xs text-gray-400">Paint over subjects to protect them, then remove the background color.</p>
                </div>
                <div className="p-4 bg-gray-800/50 rounded-xl border border-gray-700 hover:border-gray-600 transition-colors">
                    <div className="flex items-center gap-3 mb-2">
                         <div className="p-2 bg-violet-500/10 rounded-lg">
                            <Sliders className="h-5 w-5 text-violet-400" />
                        </div>
                        <h4 className="font-semibold">Magic Wand</h4>
                    </div>
                    <p className="text-xs text-gray-400">Smart color removal with adjustable tolerance settings.</p>
                </div>
                <div className="p-4 bg-gray-800/50 rounded-xl border border-gray-700 hover:border-gray-600 transition-colors">
                    <div className="flex items-center gap-3 mb-2">
                         <div className="p-2 bg-blue-500/10 rounded-lg">
                            <Scissors className="h-5 w-5 text-blue-400" />
                        </div>
                        <h4 className="font-semibold">Crop & Upscale</h4>
                    </div>
                    <p className="text-xs text-gray-400">Resize composition and increase resolution instantly.</p>
                </div>
            </div>
          </div>
        </div>
      ) : (
        <CanvasEditor initialImageSrc={imageSrc} onReset={handleReset} />
      )}
    </div>
  );
};

export default App;
