import { GoogleGenAI, Modality, Type, GenerateContentResponse, VideoGenerationReferenceType } from "@google/genai";

export interface GlobalLocks {
  character: string;
  world: string;
  videoStyle: string;
  audioStyle: string;
}

export type VideoModel = 'veo-3.1-fast-generate-preview' | 'veo-3.1-generate-preview';
export type VideoResolution = '720p' | '1080p';
export type AspectRatio = '16:9' | '9:16' | '1:1' | '4:3' | '3:4' | '1:4' | '1:8' | '4:1' | '8:1';
export type ImageModel = 'gemini-3.1-flash-image-preview' | 'gemini-2.5-flash-image';
export type ImageSize = '512px' | '1K' | '2K' | '4K';

export interface Scene {
  id: string;
  scenePrompt: string;
  imagePrompt: string;
  startFramePrompt: string;
  endFramePrompt: string;
  videoPrompt: string;
  audioPrompt: string;
  
  // Image Configs
  startFrameModel: ImageModel;
  startFrameAspectRatio: AspectRatio;
  startFrameSize: ImageSize;
  
  endFrameModel: ImageModel;
  endFrameAspectRatio: AspectRatio;
  endFrameSize: ImageSize;

  // Video Configs
  model: VideoModel;
  aspectRatio: AspectRatio;
  videoResolution: VideoResolution;
  referenceImages: (string | undefined)[]; // 3 reference slots
  startFrame?: string; // base64
  endFrame?: string; // base64
  videoUrl?: string;
  audioUrl?: string;
  
  // Independent statuses
  status: {
    startFrame: 'idle' | 'generating' | 'completed' | 'error';
    endFrame: 'idle' | 'generating' | 'completed' | 'error';
    video: 'idle' | 'generating' | 'completed' | 'error';
    audio: 'idle' | 'generating' | 'completed' | 'error';
  };
  
  errors: {
    startFrame?: string;
    endFrame?: string;
    video?: string;
    audio?: string;
  };
  
  createdAt: number;
}

export class GeminiService {
  private ai: GoogleGenAI;

  constructor(apiKey: string) {
    this.ai = new GoogleGenAI({ apiKey });
  }

  async generateImage(
    scenePrompt: string, 
    imagePrompt: string, 
    framePrompt: string, 
    locks: GlobalLocks, 
    type: 'start' | 'end', 
    referenceImages: (string | undefined)[],
    model: ImageModel,
    aspectRatio: AspectRatio,
    size: ImageSize
  ): Promise<string> {
    const fullPrompt = `Generate a high-quality cinematic ${type} frame for a video. 
    Base Scene Context: ${scenePrompt}
    Visual Style/Content: ${imagePrompt}
    Frame Specific Details: ${framePrompt}
    Character Lock: ${locks.character}
    World Lock: ${locks.world}
    Style Lock: ${locks.videoStyle}`;

    const parts: any[] = [{ text: fullPrompt }];

    // Add valid reference images as parts
    referenceImages.forEach(img => {
      if (img && img.startsWith('data:')) {
        const [mime, data] = img.split(';base64,');
        parts.push({
          inlineData: {
            mimeType: mime.split(':')[1],
            data: data
          }
        });
      }
    });

    const config: any = {
      imageConfig: {
        aspectRatio: aspectRatio,
      }
    };

    // Only gemini-3.1-flash-image-preview supports imageSize
    if (model === 'gemini-3.1-flash-image-preview') {
      config.imageConfig.imageSize = size;
    }

    const response = await this.ai.models.generateContent({
      model: model,
      contents: [{ parts }],
      config: config
    });

    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        return `data:image/png;base64,${part.inlineData.data}`;
      }
    }
    throw new Error("No image data returned from Gemini");
  }

  async generateVideo(scene: Scene, locks: GlobalLocks): Promise<string> {
    const fullPrompt = `Cinematic video synthesis.
    Base Scene Context: ${scene.scenePrompt}
    Visual Style/Content: ${scene.imagePrompt}
    Motion & Camera: ${scene.videoPrompt}
    Style Lock: ${locks.videoStyle}
    Character Lock: ${locks.character}
    World Lock: ${locks.world}`;

    const videoConfig: any = {
      numberOfVideos: 1,
      resolution: scene.videoResolution,
      aspectRatio: scene.aspectRatio,
    };

    // Add reference images if using the pro model and conditions are met
    if (scene.model === 'veo-3.1-generate-preview' && scene.referenceImages.some(img => img)) {
      const referenceImagesPayload: any[] = [];
      scene.referenceImages.forEach(img => {
        if (img && img.startsWith('data:')) {
          referenceImagesPayload.push({
            image: {
              imageBytes: img.split(',')[1],
              mimeType: img.split(';')[0].split(':')[1]
            },
            referenceType: VideoGenerationReferenceType.ASSET,
          });
        }
      });
      
      if (referenceImagesPayload.length > 0) {
        // API supports up to 3 reference images
        videoConfig.referenceImages = referenceImagesPayload.slice(0, 3);
      }
    }

    const payload: any = {
      model: scene.model,
      prompt: fullPrompt,
      config: videoConfig
    };

    if (scene.startFrame) {
      payload.image = {
        imageBytes: scene.startFrame.split(',')[1],
        mimeType: 'image/png'
      };
    }

    if (scene.endFrame) {
      videoConfig.lastFrame = {
        imageBytes: scene.endFrame.split(',')[1],
        mimeType: 'image/png'
      };
    }

    let operation = await this.ai.models.generateVideos(payload);

    while (!operation.done) {
      await new Promise(resolve => setTimeout(resolve, 10000));
      operation = await this.ai.operations.getVideosOperation({ operation: operation });
    }

    const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
    if (!downloadLink) throw new Error("Video generation failed - no URI");

    const response = await fetch(downloadLink, {
      method: 'GET',
      headers: {
        'x-goog-api-key': process.env.GEMINI_API_KEY || '',
      },
    });
    
    const blob = await response.blob();
    return URL.createObjectURL(blob);
  }

  async generateAudio(scenePrompt: string, imagePrompt: string, audioPrompt: string, locks: GlobalLocks): Promise<string> {
    const fullPrompt = `Generate audio/soundscape.
    Base Scene Context: ${scenePrompt}
    Visual Context: ${imagePrompt}
    Audio Details: ${audioPrompt}
    Audio Style Lock: ${locks.audioStyle}`;

    const response = await this.ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text: fullPrompt }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Zephyr' },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (base64Audio) {
      const audioBlob = await (await fetch(`data:audio/mp3;base64,${base64Audio}`)).blob();
      return URL.createObjectURL(audioBlob);
    }
    throw new Error("No audio data returned");
  }
}
