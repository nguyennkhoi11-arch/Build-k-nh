import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  Plus, 
  Trash2, 
  Play, 
  Image as ImageIcon, 
  Video, 
  Music, 
  Lock, 
  ChevronRight, 
  ChevronDown,
  Loader2,
  Download,
  Copy,
  AlertCircle,
  CheckCircle2,
  Settings,
  X,
  RefreshCw,
  Clock,
  LayoutGrid,
  List as ListIcon,
  Upload,
  FileVideo,
  ExternalLink,
  Film,
  Layers,
  Sparkles,
  Zap,
  Volume2,
  ArrowRight
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { 
  GeminiService, 
  GlobalLocks, 
  Scene,
  VideoModel,
  AspectRatio
} from './services/geminiService';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

declare global {
  interface Window {
    aistudio: {
      hasSelectedApiKey: () => Promise<boolean>;
      openSelectKey: () => Promise<void>;
    };
  }
}

export default function App() {
  const [locks, setLocks] = useState<GlobalLocks>({
    character: 'A futuristic samurai with neon blue accents on his armor',
    world: 'Cyberpunk Tokyo at night, raining, neon lights reflecting on puddles',
    videoStyle: 'Cinematic, high contrast, slow motion, 4k, hyper-realistic',
    audioStyle: 'Deep synthwave, atmospheric, rain sounds in background'
  });

  const [scenes, setScenes] = useState<Scene[]>([]);
  const [apiKeySelected, setApiKeySelected] = useState(false);
  const [showLocks, setShowLocks] = useState(true);
  const [zoomMedia, setZoomMedia] = useState<{ type: 'image' | 'video', url: string } | null>(null);

  useEffect(() => {
    checkApiKey();
  }, []);

  const checkApiKey = async () => {
    if (window.aistudio) {
      const hasKey = await window.aistudio.hasSelectedApiKey();
      setApiKeySelected(hasKey);
    }
  };

  const handleOpenKeyDialog = async () => {
    if (window.aistudio) {
      await window.aistudio.openSelectKey();
      setApiKeySelected(true);
    }
  };

  const addScene = () => {
    const newScene: Scene = {
      id: crypto.randomUUID(),
      scenePrompt: '',
      imagePrompt: '',
      startFramePrompt: '',
      endFramePrompt: '',
      videoPrompt: '',
      audioPrompt: '',
      startFrameModel: 'gemini-3.1-flash-image-preview',
      startFrameAspectRatio: '16:9',
      startFrameSize: '1K',
      endFrameModel: 'gemini-3.1-flash-image-preview',
      endFrameAspectRatio: '16:9',
      endFrameSize: '1K',
      model: 'veo-3.1-fast-generate-preview',
      aspectRatio: '16:9',
      videoResolution: '720p',
      referenceImages: [undefined],
      status: {
        startFrame: 'idle',
        endFrame: 'idle',
        video: 'idle',
        audio: 'idle'
      },
      errors: {},
      createdAt: Date.now()
    };
    setScenes(prev => [...prev, newScene]);
  };

  const removeScene = (id: string) => {
    setScenes(prev => prev.filter(s => s.id !== id));
  };

  const updateScene = (id: string, updates: Partial<Scene>) => {
    setScenes(prev => prev.map(s => s.id === id ? { ...s, ...updates } : s));
  };

  const handleReferenceUpload = (sceneId: string, index: number, file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      setScenes(prev => prev.map(s => {
        if (s.id === sceneId) {
          const newRefs = [...s.referenceImages];
          newRefs[index] = e.target?.result as string;
          return { ...s, referenceImages: newRefs };
        }
        return s;
      }));
    };
    reader.readAsDataURL(file);
  };

  const addReferenceSlot = (sceneId: string) => {
    setScenes(prev => prev.map(s => {
      if (s.id === sceneId && s.referenceImages.length < 4) {
        return { ...s, referenceImages: [...s.referenceImages, undefined] };
      }
      return s;
    }));
  };

  const removeReferenceSlot = (sceneId: string, index: number) => {
    setScenes(prev => prev.map(s => {
      if (s.id === sceneId && s.referenceImages.length > 1) {
        const newRefs = s.referenceImages.filter((_, i) => i !== index);
        return { ...s, referenceImages: newRefs };
      }
      return s;
    }));
  };

  const updateSceneStatus = (id: string, layer: keyof Scene['status'], status: Scene['status'][keyof Scene['status']], error?: string) => {
    setScenes(prev => prev.map(s => {
      if (s.id === id) {
        return {
          ...s,
          status: { ...s.status, [layer]: status },
          errors: { ...s.errors, [layer]: error }
        };
      }
      return s;
    }));
  };

  const renderStartFrame = async (sceneId: string) => {
    const scene = scenes.find(s => s.id === sceneId);
    if (!scene) return;
    const service = new GeminiService(process.env.GEMINI_API_KEY || '');
    try {
      updateSceneStatus(sceneId, 'startFrame', 'generating');
      const startFrame = await service.generateImage(
        scene.scenePrompt, 
        scene.imagePrompt, 
        scene.startFramePrompt, 
        locks, 
        'start', 
        scene.referenceImages,
        scene.startFrameModel,
        scene.startFrameAspectRatio,
        scene.startFrameSize
      );
      updateScene(sceneId, { startFrame });
      updateSceneStatus(sceneId, 'startFrame', 'completed');
    } catch (err: any) {
      updateSceneStatus(sceneId, 'startFrame', 'error', err.message);
    }
  };

  const renderEndFrame = async (sceneId: string) => {
    const scene = scenes.find(s => s.id === sceneId);
    if (!scene) return;
    const service = new GeminiService(process.env.GEMINI_API_KEY || '');
    try {
      updateSceneStatus(sceneId, 'endFrame', 'generating');
      const endFrame = await service.generateImage(
        scene.scenePrompt, 
        scene.imagePrompt, 
        scene.endFramePrompt, 
        locks, 
        'end', 
        scene.referenceImages,
        scene.endFrameModel,
        scene.endFrameAspectRatio,
        scene.endFrameSize
      );
      updateScene(sceneId, { endFrame });
      updateSceneStatus(sceneId, 'endFrame', 'completed');
    } catch (err: any) {
      updateSceneStatus(sceneId, 'endFrame', 'error', err.message);
    }
  };

  const renderVideo = async (sceneId: string) => {
    const scene = scenes.find(s => s.id === sceneId);
    if (!scene) return;
    const service = new GeminiService(process.env.GEMINI_API_KEY || '');
    try {
      updateSceneStatus(sceneId, 'video', 'generating');
      const videoUrl = await service.generateVideo(scene, locks);
      updateScene(sceneId, { videoUrl });
      updateSceneStatus(sceneId, 'video', 'completed');
    } catch (err: any) {
      updateSceneStatus(sceneId, 'video', 'error', err.message);
    }
  };

  const renderAudio = async (sceneId: string) => {
    const scene = scenes.find(s => s.id === sceneId);
    if (!scene) return;
    const service = new GeminiService(process.env.GEMINI_API_KEY || '');
    try {
      updateSceneStatus(sceneId, 'audio', 'generating');
      const audioUrl = await service.generateAudio(scene.scenePrompt, scene.imagePrompt, scene.audioPrompt, locks);
      updateScene(sceneId, { audioUrl });
      updateSceneStatus(sceneId, 'audio', 'completed');
    } catch (err: any) {
      updateSceneStatus(sceneId, 'audio', 'error', err.message);
    }
  };

  const downloadIntegrationGuide = () => {
    const content = `CÔNG THỨC TÍCH HỢP GOOGLE GEMINI VEO 3.1 (VIDEO GENERATION)
==========================================================

1. CÀI ĐẶT THƯ VIỆN (DEPENDENCIES)
----------------------------------
Chạy lệnh sau trong terminal của bạn:
npm install @google/genai

2. CẤU HÌNH BIẾN MÔI TRƯỜNG (.env)
----------------------------------
Tạo file .env ở thư mục gốc và thêm khóa API của bạn:
VITE_GEMINI_API_KEY=your_api_key_here

* Lưu ý: Veo yêu cầu API Key từ một dự án Google Cloud đã bật thanh toán (Paid Project).

3. LOGIC GỌI API VIDEO (VEO 3.1)
--------------------------------
Đây là mã nguồn TypeScript để gửi yêu cầu và kiểm tra trạng thái (Polling):

import { GoogleGenAI } from "@google/genai";

// Khởi tạo AI
const ai = new GoogleGenAI({ apiKey: import.meta.env.VITE_GEMINI_API_KEY });

async function generateAiVideo(prompt: string, config: any) {
  try {
    // Gửi yêu cầu tạo Video
    let operation = await ai.models.generateVideos({
      model: 'veo-3.1-fast-generate-preview',
      prompt: prompt,
      config: {
        numberOfVideos: 1,
        resolution: config.resolution || '720p', // '720p' hoặc '1080p'
        aspectRatio: config.aspectRatio || '16:9', // '16:9' hoặc '9:16'
      }
    });

    // Vòng lặp Polling (Kiểm tra trạng thái cho đến khi hoàn thành)
    while (!operation.done) {
      // Đợi 10 giây trước khi kiểm tra lại
      await new Promise(resolve => setTimeout(resolve, 10000));
      
      // Cập nhật trạng thái operation
      operation = await ai.operations.getVideosOperation({ operation: operation });
    }

    // Lấy link tải video
    const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
    
    if (downloadLink) {
      // Khi fetch video từ URI này, bạn phải đính kèm API Key vào Header
      const videoResponse = await fetch(downloadLink, {
        headers: { 'x-goog-api-key': import.meta.env.VITE_GEMINI_API_KEY }
      });
      const videoBlob = await videoResponse.blob();
      return URL.createObjectURL(videoBlob);
    }
  } catch (error) {
    console.error("Lỗi tạo video:", error);
    throw error;
  }
}

4. CẤU TRÚC GIAO DIỆN (REACT + TAILWIND)
----------------------------------------
Gợi ý cấu trúc Component để có giao diện chuyên nghiệp:

// Component nhập liệu (Scene Header)
const SceneInput = () => (
  <div className="bg-[#1a1a1a] p-6 rounded-2xl border border-white/10">
    <label className="text-xs font-mono uppercase text-zinc-500 mb-2 block">Prompt</label>
    <textarea 
      className="w-full bg-black/40 border border-white/5 rounded-xl p-4 text-white focus:border-emerald-500/50 outline-none transition-all"
      placeholder="Mô tả cảnh quay của bạn..."
      rows={4}
    />
  </div>
);

// Component chọn thông số (Motion Synthesis)
const MotionControls = () => (
  <div className="flex flex-wrap gap-4 p-4 bg-white/5 rounded-xl">
    <select className="bg-black border border-white/10 rounded-lg px-4 py-2 text-sm text-white">
      <option value="16:9">16:9 (Landscape)</option>
      <option value="9:16">9:16 (Portrait)</option>
    </select>
    <select className="bg-black border border-white/10 rounded-lg px-4 py-2 text-sm text-white">
      <option value="720p">720p</option>
      <option value="1080p">1080p</option>
    </select>
  </div>
);

5. LƯU Ý QUAN TRỌNG
-------------------
- Quyền hạn: Đảm bảo API Key có quyền truy cập model 'veo-3.1-fast-generate-preview'.
- CORS: Nếu gọi từ Frontend, hãy cấu hình domain được phép trong Google Cloud Console.
- Billing: Veo là model cao cấp, yêu cầu thiết lập thanh toán trên Google Cloud.
- Thời gian: Quá trình tạo video mất từ 1-3 phút, hãy thiết kế màn hình Loading tốt.
- Bảo mật: Luôn giữ API Key bí mật, không đẩy trực tiếp lên GitHub công khai.
`;
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'VEO_INTEGRATION_GUIDE.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  if (!apiKeySelected) {
    return (
      <div className="min-h-screen bg-[#0a0c10] text-white flex flex-col items-center justify-center p-6 text-center">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-md space-y-10"
        >
          <div className="w-24 h-24 bg-brand-primary rounded-[2.5rem] flex items-center justify-center mx-auto shadow-[0_0_60px_rgba(234,88,12,0.25)]">
            <Video className="w-12 h-12 text-white" />
          </div>
          <div className="space-y-4">
            <h1 className="text-6xl font-bold tracking-tight serif text-white">Bulk Studio</h1>
            <p className="text-zinc-500 text-lg leading-relaxed font-medium">
              Professional Layered AI Video Production.
            </p>
          </div>
          <button 
            onClick={handleOpenKeyDialog}
            className="w-full py-5 btn-primary text-lg flex items-center justify-center gap-3"
          >
            Get Started
            <ArrowRight className="w-5 h-5" />
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0a0c10] text-zinc-400 font-sans selection:bg-brand-primary/30">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-[#0a0c10]/80 backdrop-blur-2xl border-b border-white/5 px-8 py-5 flex items-center justify-between">
        <div className="flex items-center gap-5">
          <div className="w-12 h-12 bg-brand-primary rounded-2xl flex items-center justify-center shadow-lg shadow-orange-900/20">
            <Layers className="w-7 h-7 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white serif">Bulk Studio</h1>
            <p className="text-[10px] text-brand-primary uppercase tracking-[0.4em] font-black">Production Suite v4.5</p>
          </div>
        </div>
        
        <div className="flex items-center gap-4">
          <button 
            onClick={downloadIntegrationGuide}
            className="px-6 py-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-2xl text-xs font-black text-zinc-400 hover:text-white transition-all flex items-center gap-2"
          >
            <Download className="w-4 h-4" />
            Download Formula (TXT)
          </button>
          <button 
            onClick={addScene}
            className="px-8 py-3 btn-primary text-sm flex items-center gap-2"
          >
            <Plus className="w-5 h-5" />
            Create New Scene
          </button>
        </div>
      </header>

      <main className="max-w-[1800px] mx-auto p-8 grid grid-cols-1 xl:grid-cols-[400px_1fr] gap-12">
        {/* Sidebar: Global Consistency Rules */}
        <aside className="space-y-8">
          <div className="glass-panel rounded-5xl overflow-hidden">
            <div className="px-8 py-6 border-b border-white/5 bg-white/5">
              <div className="flex items-center gap-4 text-white font-bold text-lg serif">
                <div className="p-2.5 bg-brand-primary/10 rounded-xl">
                  <Lock className="w-5 h-5 text-brand-primary" />
                </div>
                Consistency Locks
              </div>
            </div>
            <div className="p-8 space-y-6">
              <LockField label="CHARACTER LOCK" value={locks.character} onChange={(v) => setLocks({...locks, character: v})} />
              <LockField label="WORLD LOCK" value={locks.world} onChange={(v) => setLocks({...locks, world: v})} />
              <LockField label="VIDEO STYLE LOCK" value={locks.videoStyle} onChange={(v) => setLocks({...locks, videoStyle: v})} />
              <LockField label="AUDIO STYLE LOCK" value={locks.audioStyle} onChange={(v) => setLocks({...locks, audioStyle: v})} />
            </div>
          </div>

          <div className="p-8 glass-panel rounded-5xl space-y-4">
            <h3 className="text-xs font-black text-zinc-500 uppercase tracking-widest flex items-center gap-3">
              <Zap className="w-5 h-5 text-brand-primary" />
              Engine Status
            </h3>
            <div className="text-sm text-zinc-400 leading-relaxed font-medium">
              All layers are independent. Start with the <b className="text-white">Scene Prompt</b>, then refine <b className="text-white">Start/End Frames</b> before synthesizing the final video.
            </div>
          </div>
        </aside>

        {/* Main Content: Layered Scene Packages */}
        <section className="space-y-12">
          <div className="flex items-center justify-between border-b border-white/5 pb-8">
            <h2 className="text-4xl font-bold text-white serif">Scene Packages <span className="text-zinc-600 font-sans text-base ml-4 font-medium">({scenes.length} active)</span></h2>
          </div>

          <div className="space-y-20">
            {scenes.length === 0 ? (
              <div className="h-[500px] flex flex-col items-center justify-center text-zinc-800 gap-6 border-2 border-dashed border-white/5 rounded-5xl">
                <Film className="w-16 h-16 opacity-20" />
                <p className="text-lg font-medium">No scenes created yet. Click "Create New Scene" to begin.</p>
              </div>
            ) : (
              scenes.map((scene, index) => (
                <SceneLayeredCard 
                  key={scene.id} 
                  scene={scene} 
                  index={index}
                  onUpdate={(updates) => updateScene(scene.id, updates)}
                  onRemove={() => removeScene(scene.id)}
                  onRenderStart={() => renderStartFrame(scene.id)}
                  onRenderEnd={() => renderEndFrame(scene.id)}
                  onRenderVideo={() => renderVideo(scene.id)}
                  onRenderAudio={() => renderAudio(scene.id)}
                  onReferenceUpload={(idx, file) => handleReferenceUpload(scene.id, idx, file)}
                  onZoom={(type, url) => setZoomMedia({ type, url })}
                  onAddReference={() => addReferenceSlot(scene.id)}
                  onRemoveReference={(idx) => removeReferenceSlot(scene.id, idx)}
                />
              ))
            )}
          </div>
        </section>
      </main>

      <AnimatePresence>
        {zoomMedia && (
          <div 
            className="fixed inset-0 z-[100] bg-black/95 flex items-center justify-center p-8"
            onClick={() => setZoomMedia(null)}
          >
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative max-w-full max-h-full"
              onClick={(e) => e.stopPropagation()}
            >
              <button 
                onClick={() => setZoomMedia(null)}
                className="absolute -top-12 right-0 text-white hover:text-orange-500 transition-colors"
              >
                <X className="w-8 h-8" />
              </button>
              {zoomMedia.type === 'image' ? (
                <img src={zoomMedia.url} className="max-w-full max-h-[80vh] rounded-2xl shadow-2xl" referrerPolicy="no-referrer" />
              ) : (
                <video src={zoomMedia.url} controls autoPlay className="max-w-full max-h-[80vh] rounded-2xl shadow-2xl" />
              )}
              <div className="mt-4 flex justify-center gap-4">
                <a 
                  href={zoomMedia.url} 
                  download={zoomMedia.type === 'image' ? 'image.png' : 'video.mp4'}
                  className="px-6 py-2 bg-white text-black rounded-full font-bold flex items-center gap-2 hover:bg-stone-200 transition-all"
                >
                  <Download className="w-4 h-4" />
                  DOWNLOAD
                </a>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

function LockField({ label, value, onChange }: { label: string, value: string, onChange: (v: string) => void }) {
  return (
    <div className="space-y-2">
      <label className="text-[10px] uppercase tracking-[0.2em] text-zinc-500 font-black">{label}</label>
      <textarea 
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full bg-black/40 border border-white/5 rounded-2xl p-4 text-sm focus:border-brand-primary/50 outline-none transition-all min-h-[100px] resize-none placeholder:text-zinc-800 font-medium"
      />
    </div>
  );
}

function SceneLayeredCard({ 
  scene, 
  index, 
  onUpdate, 
  onRemove, 
  onRenderStart,
  onRenderEnd,
  onRenderVideo,
  onRenderAudio,
  onReferenceUpload,
  onZoom,
  onAddReference,
  onRemoveReference
}: { 
  scene: Scene, 
  index: number, 
  onUpdate: (u: Partial<Scene>) => void,
  onRemove: () => void,
  onRenderStart: () => void,
  onRenderEnd: () => void,
  onRenderVideo: () => void,
  onRenderAudio: () => void,
  onReferenceUpload: (idx: number, file: File) => void,
  onZoom: (type: 'image' | 'video', url: string) => void,
  onAddReference: () => void,
  onRemoveReference: (idx: number) => void
}) {
  return (
    <motion.div 
      layout
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass-panel rounded-5xl overflow-hidden shadow-2xl"
    >
      {/* Scene Header */}
      <div className="px-12 py-10 bg-white/5 border-b border-white/5 flex flex-col gap-8 relative">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-brand-primary/10 rounded-2xl">
              <Film className="w-6 h-6 text-brand-primary" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-white serif">SCENE {String(index + 1).padStart(2, '0')}</h3>
              <p className="text-[10px] text-zinc-500 uppercase tracking-widest font-black">Production Unit</p>
            </div>
          </div>
          <button onClick={onRemove} className="p-3 text-zinc-700 hover:text-red-500 hover:bg-red-500/10 rounded-2xl transition-all group">
            <Trash2 className="w-6 h-6 group-hover:scale-110 transition-transform" />
          </button>
        </div>

        <div className="space-y-8">
          <div className="space-y-4">
            <label className="text-[10px] uppercase tracking-[0.3em] text-zinc-500 font-black flex items-center gap-2">
              <Sparkles className="w-3 h-3 text-brand-primary" />
              Global Scene Context
            </label>
            <textarea 
              value={scene.scenePrompt}
              onChange={(e) => onUpdate({ scenePrompt: e.target.value })}
              placeholder="The core story/action for this scene package..."
              className="w-full bg-black/20 border border-white/5 rounded-3xl p-6 text-white font-bold placeholder:text-zinc-800 text-xl serif focus:border-brand-primary/50 outline-none transition-all min-h-[80px] resize-none"
            />
          </div>
          <div className="space-y-4">
            <label className="text-[10px] uppercase tracking-[0.3em] text-zinc-500 font-black flex items-center gap-2">
              <ImageIcon className="w-3 h-3 text-brand-primary" />
              Visual Style & Art Direction
            </label>
            <textarea 
              value={scene.imagePrompt}
              onChange={(e) => onUpdate({ imagePrompt: e.target.value })}
              placeholder="Overall visual style, lighting, and common elements..."
              className="w-full bg-black/20 border border-white/5 rounded-3xl p-6 text-zinc-400 font-medium placeholder:text-zinc-800 text-lg focus:border-brand-primary/50 outline-none transition-all min-h-[80px] resize-none"
            />
          </div>
        </div>
      </div>

      <div className="p-12 space-y-16">
        {/* Layer 1: Image Foundation */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_450px] gap-16 items-start">
          <div className="space-y-10">
            <div className="flex items-center gap-4 text-brand-primary">
              <div className="p-3 bg-brand-primary/10 rounded-2xl">
                <ImageIcon className="w-6 h-6" />
              </div>
              <h4 className="text-sm uppercase tracking-[0.4em] font-black serif">Layer 1: Visual Foundation</h4>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-3">
                <label className="text-[10px] uppercase tracking-widest text-zinc-500 font-black">START FRAME PROMPT</label>
                <textarea 
                  value={scene.startFramePrompt}
                  onChange={(e) => onUpdate({ startFramePrompt: e.target.value })}
                  className="input-base w-full min-h-[140px] resize-none"
                  placeholder="Specific visual details for the START frame..."
                />
              </div>
              <div className="space-y-3">
                <label className="text-[10px] uppercase tracking-widest text-zinc-500 font-black">END FRAME PROMPT</label>
                <textarea 
                  value={scene.endFramePrompt}
                  onChange={(e) => onUpdate({ endFramePrompt: e.target.value })}
                  className="input-base w-full min-h-[140px] resize-none"
                  placeholder="Specific visual details for the END frame..."
                />
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <label className="text-[10px] uppercase tracking-widest text-zinc-500 font-black">REFERENCE IMAGES (OPTIONAL)</label>
                {scene.referenceImages.length < 4 && (
                  <button 
                    onClick={onAddReference}
                    className="flex items-center gap-2 text-[10px] font-black text-brand-primary hover:text-orange-400 transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    ADD SLOT
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-6">
                {scene.referenceImages.map((img, i) => (
                  <ReferenceSlot 
                    key={i} 
                    index={i} 
                    image={img} 
                    onUpload={(file) => onReferenceUpload(i, file)}
                    onClear={() => {
                      const newRefs = [...scene.referenceImages];
                      newRefs[i] = undefined;
                      onUpdate({ referenceImages: newRefs });
                    }}
                    onRemove={() => onRemoveReference(i)}
                    canRemove={scene.referenceImages.length > 1}
                  />
                ))}
              </div>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-8">
            <RenderLayer 
              label="START FRAME"
              status={scene.status.startFrame}
              error={scene.errors.startFrame}
              onRender={onRenderStart}
              preview={scene.startFrame}
              onZoom={() => scene.startFrame && onZoom('image', scene.startFrame)}
              model={scene.startFrameModel}
              aspectRatio={scene.startFrameAspectRatio}
              size={scene.startFrameSize}
              onUpdateModel={(m) => onUpdate({ startFrameModel: m })}
              onUpdateAspectRatio={(a) => onUpdate({ startFrameAspectRatio: a })}
              onUpdateSize={(s) => onUpdate({ startFrameSize: s })}
            />
            <RenderLayer 
              label="END FRAME"
              status={scene.status.endFrame}
              error={scene.errors.endFrame}
              onRender={onRenderEnd}
              preview={scene.endFrame}
              onZoom={() => scene.endFrame && onZoom('image', scene.endFrame)}
              model={scene.endFrameModel}
              aspectRatio={scene.endFrameAspectRatio}
              size={scene.endFrameSize}
              onUpdateModel={(m) => onUpdate({ endFrameModel: m })}
              onUpdateAspectRatio={(a) => onUpdate({ endFrameAspectRatio: a })}
              onUpdateSize={(s) => onUpdate({ endFrameSize: s })}
            />
          </div>
        </div>

        <div className="h-[1px] bg-white/5" />

        {/* Layer 2: Video Synthesis */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_450px] gap-16 items-start">
          <div className="space-y-10">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4 text-brand-secondary">
                <div className="p-3 bg-brand-secondary/10 rounded-2xl">
                  <Film className="w-6 h-6" />
                </div>
                <h4 className="text-sm uppercase tracking-[0.4em] font-black serif">Layer 2: Motion Synthesis</h4>
              </div>
              {scene.status.video === 'completed' && (
                <div className="flex items-center gap-2 px-4 py-1.5 bg-emerald-500/10 rounded-full border border-emerald-500/20">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  <span className="text-[10px] font-black text-emerald-500 uppercase tracking-widest">Ready</span>
                </div>
              )}
            </div>
            <div className="space-y-3">
              <label className="text-[10px] uppercase tracking-widest text-zinc-500 font-black">VIDEO PROMPT (MOTION & PHYSICS)</label>
              <textarea 
                value={scene.videoPrompt}
                onChange={(e) => onUpdate({ videoPrompt: e.target.value })}
                className="input-base w-full min-h-[120px] resize-none"
                placeholder="Describe camera movement, character action, and physics..."
              />
            </div>
            <div className="flex flex-wrap gap-6">
              <div className="flex-1 min-w-[180px] space-y-2">
                <label className="text-[10px] uppercase tracking-widest text-zinc-500 font-black">MODEL</label>
                <div className="relative">
                  <select 
                    value={scene.model}
                    onChange={(e) => onUpdate({ model: e.target.value as VideoModel })}
                    className="w-full bg-black/40 border border-white/5 rounded-2xl px-5 py-4 text-xs outline-none focus:border-brand-secondary/50 appearance-none cursor-pointer text-zinc-300 font-bold"
                  >
                    <option value="veo-3.1-fast-generate-preview">Veo 3 Fast</option>
                    <option value="veo-3.1-generate-preview">Veo 3 Pro</option>
                  </select>
                  <ChevronDown className="w-4 h-4 text-zinc-600 absolute right-5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>
              <div className="flex-1 min-w-[180px] space-y-2">
                <label className="text-[10px] uppercase tracking-widest text-zinc-500 font-black">ASPECT RATIO</label>
                <div className="relative">
                  <select 
                    value={scene.aspectRatio}
                    onChange={(e) => onUpdate({ aspectRatio: e.target.value as any })}
                    className="w-full bg-black/40 border border-white/5 rounded-2xl px-5 py-4 text-xs outline-none focus:border-brand-secondary/50 appearance-none cursor-pointer text-zinc-300 font-bold"
                  >
                    <option value="16:9">16:9 Landscape</option>
                    <option value="9:16">9:16 Portrait</option>
                    <option value="1:1">1:1 Square</option>
                    <option value="4:3">4:3 Standard</option>
                    <option value="3:4">3:4 Vertical</option>
                  </select>
                  <ChevronDown className="w-4 h-4 text-zinc-600 absolute right-5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>
              <div className="flex-1 min-w-[180px] space-y-2">
                <label className="text-[10px] uppercase tracking-widest text-zinc-500 font-black">RESOLUTION</label>
                <div className="relative">
                  <select 
                    value={scene.videoResolution}
                    onChange={(e) => onUpdate({ videoResolution: e.target.value as any })}
                    className="w-full bg-black/40 border border-white/5 rounded-2xl px-5 py-4 text-xs outline-none focus:border-brand-secondary/50 appearance-none cursor-pointer text-zinc-300 font-bold"
                  >
                    <option value="720p">720p HD</option>
                    <option value="1080p">1080p Full HD</option>
                  </select>
                  <ChevronDown className="w-4 h-4 text-zinc-600 absolute right-5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>
            </div>
          </div>
          <div className="space-y-6">
            <div className="aspect-video bg-black rounded-4xl border border-white/5 overflow-hidden relative group/video shadow-2xl">
              {scene.videoUrl ? (
                <>
                  <video src={scene.videoUrl} className="w-full h-full object-cover cursor-pointer" onClick={() => onZoom('video', scene.videoUrl!)} />
                  <div className="absolute top-5 right-5 flex gap-3">
                    <a 
                      href={scene.videoUrl} 
                      download={`scene-${index+1}.mp4`} 
                      className="p-3.5 bg-black/60 backdrop-blur-xl rounded-2xl text-white hover:bg-brand-secondary transition-all shadow-xl"
                      title="Download Video"
                    >
                      <Download className="w-6 h-6" />
                    </a>
                  </div>
                </>
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center text-zinc-900 gap-4">
                  <Film className="w-14 h-14 opacity-20" />
                  <span className="text-[10px] font-black uppercase tracking-[0.3em] opacity-20">Synthesis Output</span>
                </div>
              )}
              {scene.status.video === 'generating' && (
                <div className="absolute inset-0 bg-black/80 backdrop-blur-2xl flex flex-col items-center justify-center gap-4">
                  <Loader2 className="w-12 h-12 text-brand-secondary animate-spin" />
                  <span className="text-[10px] font-black text-white uppercase tracking-[0.4em]">Synthesizing...</span>
                </div>
              )}
              <div className="absolute inset-0 bg-black/20 opacity-0 group-hover/video:opacity-100 transition-all flex items-center justify-center pointer-events-none">
                {scene.videoUrl && (
                  <div className="flex flex-col items-center gap-3">
                    <div className="p-5 bg-white/10 backdrop-blur-md rounded-full text-white">
                      <ExternalLink className="w-10 h-10" />
                    </div>
                    <span className="text-[10px] font-black text-white uppercase tracking-widest bg-black/40 px-5 py-2 rounded-full backdrop-blur-xl">Click to Preview</span>
                  </div>
                )}
              </div>
            </div>
            <button 
              onClick={onRenderVideo}
              disabled={scene.status.video === 'generating'}
              className={cn(
                "w-full py-5 rounded-2xl text-xs font-black transition-all flex items-center justify-center gap-4 disabled:opacity-50 shadow-xl active:scale-[0.98]",
                scene.videoUrl 
                  ? "bg-zinc-800 text-zinc-400 hover:bg-zinc-700 hover:text-white shadow-zinc-900/20" 
                  : "bg-brand-secondary text-white hover:bg-blue-500 shadow-blue-900/30"
              )}
            >
              {scene.status.video === 'generating' ? <Loader2 className="w-6 h-6 animate-spin" /> : <Zap className="w-6 h-6" />}
              {scene.videoUrl ? 'RE-SYNTHESIZE VIDEO' : 'SYNTHESIZE VIDEO'}
            </button>
          </div>
        </div>

        <div className="h-[1px] bg-white/5" />

        {/* Layer 3: Audio Design */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_450px] gap-16 items-center">
          <div className="space-y-10">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4 text-brand-success">
                <div className="p-3 bg-brand-success/10 rounded-2xl">
                  <Volume2 className="w-6 h-6" />
                </div>
                <h4 className="text-sm uppercase tracking-[0.4em] font-black serif">Layer 3: Sonic Atmosphere</h4>
              </div>
              {scene.status.audio === 'completed' && (
                <div className="flex items-center gap-2 px-4 py-1.5 bg-emerald-500/10 rounded-full border border-emerald-500/20">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  <span className="text-[10px] font-black text-emerald-500 uppercase tracking-widest">Ready</span>
                </div>
              )}
            </div>
            <div className="space-y-3">
              <label className="text-[10px] uppercase tracking-widest text-zinc-500 font-black">AUDIO PROMPT (SOUNDSCAPE & VIBE)</label>
              <textarea 
                value={scene.audioPrompt}
                onChange={(e) => onUpdate({ audioPrompt: e.target.value })}
                className="input-base w-full min-h-[100px] resize-none"
                placeholder="Describe the sound effects, background music, or voiceover..."
              />
            </div>
          </div>
          <div className="space-y-6">
            <div className="h-24 glass-panel rounded-4xl flex items-center px-8 gap-8 shadow-2xl relative group/audio">
              {scene.audioUrl ? (
                <>
                  <audio src={scene.audioUrl} controls className="flex-1 h-12" />
                  <div className="absolute top-3 right-5 opacity-0 group-hover/audio:opacity-100 transition-opacity">
                    <a 
                      href={scene.audioUrl} 
                      download={`audio-${index+1}.mp3`} 
                      className="p-3 bg-black/60 backdrop-blur-xl rounded-2xl text-white hover:bg-brand-success transition-all shadow-xl flex items-center gap-3"
                      title="Download Audio"
                    >
                      <Download className="w-5 h-5" />
                      <span className="text-[10px] font-black uppercase tracking-widest">Download</span>
                    </a>
                  </div>
                </>
              ) : (
                <div className="flex items-center gap-4 opacity-10">
                  <Volume2 className="w-8 h-8" />
                  <span className="text-xs font-black uppercase tracking-widest">No Audio Generated</span>
                </div>
              )}
            </div>
            <button 
              onClick={onRenderAudio}
              disabled={scene.status.audio === 'generating'}
              className={cn(
                "w-full py-5 rounded-2xl text-xs font-black transition-all flex items-center justify-center gap-4 disabled:opacity-50 shadow-xl active:scale-[0.98]",
                scene.audioUrl 
                  ? "bg-zinc-800 text-zinc-400 hover:bg-zinc-700 hover:text-white shadow-zinc-900/20" 
                  : "bg-brand-success text-white hover:bg-emerald-500 shadow-emerald-900/30"
              )}
            >
              {scene.status.audio === 'generating' ? <Loader2 className="w-6 h-6 animate-spin" /> : <Music className="w-6 h-6" />}
              {scene.audioUrl ? 'RE-GENERATE AUDIO' : 'GENERATE AUDIO'}
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

function ReferenceSlot({ index, image, onUpload, onClear, onRemove, canRemove }: { 
  index: number, 
  image?: string, 
  onUpload: (f: File) => void, 
  onClear: () => void,
  onRemove: () => void,
  canRemove: boolean
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div 
      onClick={() => !image && inputRef.current?.click()}
      className={cn(
        "aspect-square rounded-3xl border-2 border-dashed flex items-center justify-center relative overflow-hidden transition-all cursor-pointer group",
        image ? "border-brand-primary/50 bg-brand-primary/5 shadow-inner" : "border-white/5 hover:border-white/10 hover:bg-white/5"
      )}
    >
      {image ? (
        <>
          <img src={image} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
          <div className="absolute top-3 right-3 flex gap-2">
            <button 
              onClick={(e) => { e.stopPropagation(); onClear(); }}
              className="p-2 bg-black/80 backdrop-blur-xl rounded-xl text-white hover:bg-brand-primary transition-all shadow-lg"
              title="Clear Image"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            {canRemove && (
              <button 
                onClick={(e) => { e.stopPropagation(); onRemove(); }}
                className="p-2 bg-black/80 backdrop-blur-xl rounded-xl text-white hover:bg-red-500 transition-all shadow-lg"
                title="Remove Slot"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </>
      ) : (
        <>
          <div className="flex flex-col items-center gap-3 opacity-10 group-hover:opacity-30 transition-opacity">
            <Upload className="w-6 h-6" />
            <span className="text-[10px] font-black uppercase tracking-widest">Slot {index + 1}</span>
          </div>
          {canRemove && (
            <button 
              onClick={(e) => { e.stopPropagation(); onRemove(); }}
              className="absolute top-3 right-3 p-2 bg-black/80 backdrop-blur-xl rounded-xl text-white hover:bg-red-500 opacity-0 group-hover:opacity-100 transition-all shadow-lg"
              title="Remove Slot"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </>
      )}
      <input 
        type="file" 
        ref={inputRef} 
        className="hidden" 
        accept="image/*" 
        onChange={(e) => e.target.files?.[0] && onUpload(e.target.files[0])} 
      />
    </div>
  );
}

function RenderLayer({ 
  label, 
  status, 
  error, 
  onRender, 
  preview,
  onZoom,
  model,
  aspectRatio,
  size,
  onUpdateModel,
  onUpdateAspectRatio,
  onUpdateSize
}: { 
  label: string, 
  status: Scene['status']['startFrame'],
  error?: string,
  onRender: () => void,
  preview?: string,
  onZoom: () => void,
  model: any,
  aspectRatio: any,
  size: any,
  onUpdateModel: (m: any) => void,
  onUpdateAspectRatio: (a: any) => void,
  onUpdateSize: (s: any) => void
}) {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <label className="text-[10px] uppercase tracking-[0.3em] text-zinc-500 font-black">{label}</label>
        {status === 'completed' && <CheckCircle2 className="w-4 h-4 text-emerald-500" />}
      </div>
      
      <div className="space-y-3">
        <div className="grid grid-cols-1 gap-3">
          <select 
            value={model}
            onChange={(e) => onUpdateModel(e.target.value)}
            className="w-full bg-black/40 border border-white/5 rounded-2xl px-4 py-3 text-[10px] outline-none focus:border-brand-primary/50 appearance-none cursor-pointer text-zinc-400 font-bold"
          >
            <option value="gemini-3.1-flash-image-preview">Gemini 3.1 Flash Image</option>
            <option value="gemini-2.5-flash-image">Gemini 2.5 Flash Image</option>
          </select>
          
          <div className="grid grid-cols-2 gap-3">
            <select 
              value={aspectRatio}
              onChange={(e) => onUpdateAspectRatio(e.target.value)}
              className="w-full bg-black/40 border border-white/5 rounded-2xl px-4 py-3 text-[10px] outline-none focus:border-brand-primary/50 appearance-none cursor-pointer text-zinc-400 font-bold"
            >
              <option value="16:9">16:9</option>
              <option value="9:16">9:16</option>
              <option value="1:1">1:1</option>
              <option value="4:3">4:3</option>
              <option value="3:4">3:4</option>
              {model === 'gemini-3.1-flash-image-preview' && (
                <>
                  <option value="1:4">1:4</option>
                  <option value="1:8">1:8</option>
                  <option value="4:1">4:1</option>
                  <option value="8:1">8:1</option>
                </>
              )}
            </select>
            
            <select 
              value={size}
              onChange={(e) => onUpdateSize(e.target.value)}
              disabled={model !== 'gemini-3.1-flash-image-preview'}
              className="w-full bg-black/40 border border-white/5 rounded-2xl px-4 py-3 text-[10px] outline-none focus:border-brand-primary/50 appearance-none cursor-pointer text-zinc-400 font-bold disabled:opacity-20"
            >
              <option value="512px">512px</option>
              <option value="1K">1K Quality</option>
              <option value="2K">2K Quality</option>
              <option value="4K">4K Quality</option>
            </select>
          </div>
        </div>
      </div>
      
      <div className="relative aspect-video bg-black rounded-4xl border border-white/5 overflow-hidden group/layer shadow-2xl">
        {preview ? (
          <>
            <img src={preview} className="w-full h-full object-cover cursor-pointer" referrerPolicy="no-referrer" onClick={onZoom} />
            <div className="absolute top-4 right-4 flex gap-2">
              <a 
                href={preview} 
                download={`${label.toLowerCase().replace(' ', '-')}.png`} 
                className="p-2.5 bg-black/60 backdrop-blur-xl rounded-2xl text-white hover:bg-brand-primary transition-all shadow-xl"
                title="Download Image"
              >
                <Download className="w-5 h-5" />
              </a>
            </div>
          </>
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <ImageIcon className="w-10 h-10 text-zinc-900" />
          </div>
        )}
        {status === 'generating' && (
          <div className="absolute inset-0 bg-black/80 backdrop-blur-2xl flex items-center justify-center">
            <Loader2 className="w-10 h-10 text-brand-primary animate-spin" />
          </div>
        )}
        <div className="absolute inset-0 bg-black/20 opacity-0 group-hover/layer:opacity-100 transition-all flex items-center justify-center pointer-events-none">
          {preview && (
            <div className="flex flex-col items-center gap-3">
              <div className="p-4 bg-white/10 backdrop-blur-md rounded-full text-white">
                <ExternalLink className="w-8 h-8" />
              </div>
              <span className="text-[10px] font-black text-white uppercase tracking-widest bg-black/40 px-4 py-1.5 rounded-full backdrop-blur-xl">Click to Preview</span>
            </div>
          )}
        </div>
      </div>
      
      <button 
        onClick={onRender}
        disabled={status === 'generating'}
        className={cn(
          "w-full py-4 text-[10px] font-black rounded-2xl transition-all flex items-center justify-center gap-3 disabled:opacity-50 border active:scale-[0.98]",
          preview 
            ? "bg-zinc-800/50 text-zinc-400 hover:bg-zinc-800 hover:text-white border-white/5" 
            : "bg-white/5 text-zinc-500 hover:bg-white/10 hover:text-white border-white/5"
        )}
      >
        {status === 'generating' ? <Loader2 className="w-5 h-5 animate-spin" /> : <RefreshCw className="w-5 h-5" />}
        {preview ? 'RE-RENDER' : 'RENDER'}
      </button>

      {error && (
        <p className="text-[10px] text-red-400 flex items-center gap-3 bg-red-500/10 p-3 rounded-2xl border border-red-500/10">
          <AlertCircle className="w-5 h-5 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}
