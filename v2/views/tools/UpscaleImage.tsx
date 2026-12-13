/// <reference lib="dom" />
import React, { useState } from 'react';
import { GoogleGenAI } from "@google/genai";
import { ToolShell } from '../../components/ToolShell';
import {
    ToolWorkspace,
    ToolSidebar,
    ToolSidebarHeader,
    ToolStage,
    BeforeAfterSlider,
} from '../../components/WorkspaceLayout';
import { Button } from '../../components/ui/Button';
import { Select } from '../../components/ui/Select';
import { ApiKeyInput } from '../../components/ui/ApiKeyInput';
import { FileData } from '../../types';
import { Maximize2, Download, RefreshCcw, Sliders, Sparkles, AlertCircle, Settings } from 'lucide-react';
import { SectionLabel, SliderControl } from '../../components/EditorControls';
import { preprocessImageFileData } from '../../utils/imagePreprocess';

const GEMINI_MODELS = [
    { id: 'gemini-3-pro-image-preview', name: 'Gemini 3 Pro Image (Nano Banana Pro)' },
    { id: 'gemini-2.5-flash-image', name: 'Gemini 2.5 Flash Image (Nano Banana)' }
];

const UPSCALE_OPTIONS = [
    { id: '2x', name: '2x Upscale' },
    { id: '4x', name: '4x Upscale' },
    { id: 'enhance', name: 'Detail Enhancement (No Resize)' },
    { id: 'denoise', name: 'Noise Reduction' }
];

export const UpscaleImage: React.FC = () => {
    const [file, setFile] = useState<FileData | null>(null);
    const [isProcessing, setIsProcessing] = useState(false);

    const handleFileSelect = async (selectedFile: FileData) => {
        setIsProcessing(true);
        const processed = await preprocessImageFileData(selectedFile);
        setFile(processed);
        setIsProcessing(false);
    };

    const [resultImage, setResultImage] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [sliderPosition, setSliderPosition] = useState(50);
    const [apiKey, setApiKey] = useState('');

    const [selectedModel, setSelectedModel] = useState(GEMINI_MODELS[0].id);
    const [upscaleOption, setUpscaleOption] = useState(UPSCALE_OPTIONS[0].id);
    const [customPrompt, setCustomPrompt] = useState('');
    const [resultDims, setResultDims] = useState<{ w: number; h: number } | null>(null);
    const [usedFallback, setUsedFallback] = useState(false);

    const loadImage = (src: string): Promise<HTMLImageElement> => new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = src;
    });

    // High-quality canvas bicubic stepwise upscale: doubles in steps (2x each
    // pass) for smooth results, then applies one final fractional step.
    const stepwiseUpscale = (img: HTMLImageElement, factor: number): { url: string; w: number; h: number } => {
        const startW = img.width;
        const startH = img.height;
        let curCanvas: HTMLCanvasElement | null = null;
        let curW = startW;
        let curH = startH;

        const drawInto = (source: HTMLImageElement | HTMLCanvasElement, w: number, h: number): HTMLCanvasElement | null => {
            const c = document.createElement('canvas');
            c.width = w;
            c.height = h;
            const ctx = c.getContext('2d');
            if (!ctx) return null;
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(source, 0, 0, w, h);
            return c;
        };

        while (curW * 2 <= startW * factor + 0.5) {
            const c = drawInto(curCanvas ?? img, curW * 2, curH * 2);
            if (!c) break;
            curCanvas = c;
            curW = c.width;
            curH = c.height;
        }
        if (curW < startW * factor) {
            const c = drawInto(curCanvas ?? img, Math.round(startW * factor), Math.round(startH * factor));
            if (c) {
                curCanvas = c;
                curW = c.width;
                curH = c.height;
            }
        }
        if (!curCanvas) return { url: img.src, w: img.width, h: img.height };
        return { url: curCanvas.toDataURL('image/png'), w: curW, h: curH };
    };

    const handleReset = () => {
        setFile(null);
        setResultImage(null);
        setError(null);
        setIsProcessing(false);
    };

    const getBase64 = (file: File): Promise<string> => {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.readAsDataURL(file);
            reader.onload = () => {
                if (typeof reader.result === 'string') {
                    resolve(reader.result.split(',')[1]);
                } else {
                    reject(new Error("Failed to read file"));
                }
            };
            reader.onerror = reject;
        });
    };

    const generatePrompt = () => {
        let basePrompt = "Upscale and enhance this image. ";

        if (upscaleOption === '2x') basePrompt += "Increase the resolution by 2x. ";
        if (upscaleOption === '4x') basePrompt += "Increase the resolution by 4x. ";
        if (upscaleOption === 'enhance') basePrompt += "Sharpen all details, improve lighting, and bring out high frequency textures without increasing resolution. ";
        if (upscaleOption === 'denoise') basePrompt += "Remove all noise and grain, smoothing out flat surfaces while preserving edge sharpness. ";

        if (customPrompt.trim()) {
            basePrompt += `Additional instructions: ${customPrompt.trim()}`;
        } else {
            basePrompt += "Make it look highly detailed, crisp, and professional.";
        }

        return basePrompt;
    };

    const handleUpscale = async () => {
        if (!file) return;

        setIsProcessing(true);
        setError(null);

        try {
            if (!apiKey) throw new Error("Please enter your Gemini API Key first");

            const base64Data = await getBase64(file.file);
            const ai = new GoogleGenAI({
                apiKey,
                httpOptions: { apiVersion: 'v1alpha' }
            });

            const promptStr = generatePrompt();

            const response = await ai.models.generateContent({
                model: selectedModel,
                contents: {
                    parts: [
                        {
                            inlineData: {
                                data: base64Data,
                                mimeType: file.file.type,
                            },
                        },
                        {
                            text: promptStr,
                        },
                    ],
                },
                config: {
                    responseModalities: ["IMAGE"],
                }
            });

            // Extract image from response
            let foundImage = false;
            if (response.candidates && response.candidates[0].content && response.candidates[0].content.parts) {
                for (const part of response.candidates[0].content.parts) {
                    if (part.inlineData) {
                        const base64EncodeString = part.inlineData.data;
                        const imageUrl = `data:image/png;base64,${base64EncodeString}`;
                        let resultUrl = imageUrl;
                        let outW = 0;
                        let outH = 0;
                        const factor = upscaleOption === '2x' ? 2 : upscaleOption === '4x' ? 4 : 1;
                        setUsedFallback(false);
                        try {
                            const origImg = await loadImage(file.previewUrl ?? URL.createObjectURL(file.file));
                            const resultImg = await loadImage(imageUrl);
                            if (factor > 1) {
                                const targetW = Math.round(origImg.width * factor);
                                const targetH = Math.round(origImg.height * factor);
                                const roughTarget =
                                    Math.abs(resultImg.width - targetW) <= targetW * 0.12 &&
                                    Math.abs(resultImg.height - targetH) <= targetH * 0.12;
                                const largerThanInput = resultImg.width > origImg.width && resultImg.height > origImg.height;
                                if (roughTarget || largerThanInput) {
                                    // Accept the AI result as-is
                                    outW = resultImg.width;
                                    outH = resultImg.height;
                                } else {
                                    // AI didn't deliver a larger / promised size —
                                    // guarantee it with bicubic stepwise canvas upscaling.
                                    const up = stepwiseUpscale(origImg, factor);
                                    resultUrl = up.url;
                                    outW = up.w;
                                    outH = up.h;
                                    setUsedFallback(true);
                                }
                            } else {
                                outW = resultImg.width;
                                outH = resultImg.height;
                            }
                            setResultDims({ w: outW, h: outH });
                        } catch (dimErr) {
                            console.warn('Dimension verification failed:', dimErr);
                            setResultDims(null);
                        }
                        setResultImage(resultUrl);
                        foundImage = true;
                        break;
                    }
                }
            }

            if (!foundImage) {
                throw new Error("No image generated by the model. Try a different model or settings.");
            }

        } catch (err) {
            console.error(err);
            let message = (err as Error).message || "An error occurred while upscaling the image.";

            if (message.includes('429') || message.toLowerCase().includes('quota')) {
                message = "Usage limit exceeded. Please try again later or check your API quota.";
            } else if (message.includes('401') || message.toLowerCase().includes('key')) {
                message = "Invalid API Key. Please verify your credentials.";
            } else if (message.includes('{')) {
                try {
                    const jsonMatch = message.match(/\{[\s\S]*\}/);
                    if (jsonMatch) {
                        const errorObj = JSON.parse(jsonMatch[0]);
                        if (errorObj.error && errorObj.error.message) {
                            message = errorObj.error.message;
                        }
                    }
                } catch (e) { /* use original message */ }
            }

            setError(message);
        } finally {
            setIsProcessing(false);
        }
    };

    if (!file) {
        return (
            <ToolShell
                icon={Maximize2}
                title="AI Image Upscaler"
                description="Enhance and upscale your images with Gemini AI models."
                file={file}
                accept="image/*, .heic, .heif, .avif"
                uploadLabel="Add Image to Upscale"
                uploadDescription="Supports JPG, PNG, WEBP, AVIF, HEIC"
                onFileSelect={(f) => {
                    const selected = Array.isArray(f) ? f[0] : f;
                    if (selected) handleFileSelect(selected);
                }}
                features={[
                    { icon: Maximize2, label: 'Up to 4x', desc: 'Increase Resolution' },
                    { icon: Sparkles, label: 'Gemini Models', desc: 'Latest Gen AI' },
                    { icon: Sliders, label: 'Live Preview', desc: 'Compare before/after' },
                    { icon: RefreshCcw, label: 'Enhancement', desc: 'Noise Reduction' },
                ]}
            >
                <></>
            </ToolShell>
        );
    }

    return (
        <ToolWorkspace>
            <ToolSidebar>
                <ToolSidebarHeader
                    icon={Maximize2}
                    title="AI Upscaler"
                    onReset={handleReset}
                    resetTitle="Start over with a new image"
                />

                <div className="flex-1 min-h-0 overflow-y-auto p-4 md:p-5 custom-scrollbar">
                    <div className="space-y-5 animate-fade-in">
                        <div className="space-y-4">
                            <ApiKeyInput
                                serviceName="Gemini"
                                localStorageKey="gemini_api_key"
                                onKeyChange={setApiKey}
                                description="Required for AI processing"
                                models={GEMINI_MODELS}
                                selectedModel={selectedModel}
                                onModelChange={setSelectedModel}
                            />

                            <section className="space-y-2 relative z-10">
                                <SectionLabel>Upscale Mode</SectionLabel>
                                <Select<string>
                                    value={upscaleOption}
                                    onChange={setUpscaleOption}
                                    disabled={isProcessing}
                                    options={UPSCALE_OPTIONS.map(o => ({ value: o.id, label: o.name }))}
                                />
                            </section>

                            <section>
                                <SectionLabel>Custom Instructions (Optional)</SectionLabel>
                                <textarea
                                    value={customPrompt}
                                    onChange={(e) => setCustomPrompt((e.target as HTMLTextAreaElement).value)}
                                    placeholder='e.g., "Make textures more gritty" or "Soften the lighting"'
                                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-3.5 text-sm text-zinc-200 outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 min-h-[84px] resize-none placeholder:text-zinc-500 transition-colors font-medium"
                                    disabled={isProcessing}
                                />
                            </section>

                            {!resultImage ? (
                                <Button className="w-full h-11" onClick={handleUpscale} isLoading={isProcessing} disabled={isProcessing || !apiKey}>
                                    <Maximize2 size={16} className="mr-2" />
                                    {isProcessing ? 'Upscaling…' : 'Upscale Image'}
                                </Button>
                            ) : (
                                <div className="space-y-2.5 animate-slide-up">
                                    <Button
                                        className="w-full h-11"
                                        onClick={() => {
                                            const link = document.createElement('a');
                                            link.href = resultImage;
                                            const baseName = file.file.name.replace(/\.[^.]+$/, '') || 'image';
                                            const w = resultDims?.w ?? 0;
                                            const h = resultDims?.h ?? 0;
                                            link.download = `upscaled-${baseName}${w && h ? `_${w}x${h}` : ''}.png`;
                                            link.click();
                                        }}
                                    >
                                        <Download size={16} className="mr-2" /> Download Image
                                    </Button>
                                    <Button variant="secondary" className="w-full h-10" onClick={handleReset}>
                                        <RefreshCcw size={15} className="mr-2" /> Process Another
                                    </Button>
                                </div>
                            )}

                            {error && (
                                <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl flex items-start gap-3 text-red-400 text-xs">
                                    <AlertCircle size={14} className="shrink-0 mt-0.5" />
                                    <p>{error}</p>
                                </div>
                            )}
                        </div>

                        {resultImage && (
                            <section className="space-y-2">
                                <SliderControl
                                    label="Before / After View"
                                    value={sliderPosition}
                                    min={0}
                                    max={100}
                                    onChange={setSliderPosition}
                                    unit="%"
                                />
                                {resultDims && (
                                    <p className="text-xs text-zinc-400 font-mono tabular-nums">
                                        Output: {resultDims.w} × {resultDims.h}px
                                        {usedFallback && <span className="text-indigo-400 font-sans font-semibold ml-2">(canvas upscale fallback)</span>}
                                    </p>
                                )}
                            </section>
                        )}

                        <section className="bg-zinc-900/40 p-3.5 rounded-xl border border-white/[0.06]">
                            <SectionLabel>
                                <span className="inline-flex items-center gap-1.5"><Sparkles size={12} className="text-indigo-400" /> Pro Tip</span>
                            </SectionLabel>
                            <p className="text-xs text-zinc-400 leading-relaxed">
                                For best results on compressed photos, run Noise Reduction before a 4x upscale.
                            </p>
                        </section>
                    </div>
                </div>
            </ToolSidebar>

            <ToolStage>
                <div className="relative w-full h-full max-w-4xl max-h-[800px] border border-white/[0.08] bg-black/40 rounded-2xl overflow-hidden shadow-2xl">
                    <div className="relative w-full h-full bg-checkerboard flex items-center justify-center p-3">
                        {resultImage ? (
                            <BeforeAfterSlider
                                beforeSrc={file.previewUrl}
                                afterSrc={resultImage}
                                beforeAlt="Original"
                                afterAlt="Upscaled"
                                beforeLabel="Before"
                                afterLabel="After"
                                value={sliderPosition}
                                onChange={setSliderPosition}
                            />
                        ) : (
                            <div className="relative w-full h-full flex items-center justify-center">
                                <img src={file.previewUrl} alt="Original" className="max-w-full max-h-full object-contain" />
                                {isProcessing && (
                                    <div className="absolute inset-0 bg-black/65 backdrop-blur-sm flex flex-col items-center justify-center z-10 animate-fade-in">
                                        <div className="w-10 h-10 relative mb-3">
                                            <div className="absolute inset-0 border-2 border-zinc-700/40 rounded-full" />
                                            <div className="absolute inset-0 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin" />
                                        </div>
                                        <p className="text-zinc-200 font-semibold text-xs">Upscaling image…</p>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </ToolStage>
        </ToolWorkspace>
    );
};
