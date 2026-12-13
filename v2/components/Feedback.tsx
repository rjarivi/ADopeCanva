import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { MessageSquare, X, Send, CheckCircle2, Rocket, Layers, Bug } from 'lucide-react';
import { Button } from './ui/Button';
import { SegmentedControl } from './ui/SegmentedControl';
import { FeatureBoard } from './FeatureBoard';
import { Changelog } from './Changelog';
import { submitFeedback } from '../utils/feedbackApi';

interface FeedbackProps {
    variant?: 'floating' | 'header';
}

export const Feedback: React.FC<FeedbackProps> = ({ variant = 'floating' }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [type, setType] = useState<'feedback' | 'feature' | 'bug' | 'changelog'>('feedback');
    const [message, setMessage] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [email, setEmail] = useState('');
    const [showSuccess, setShowSuccess] = useState(false);

    useEffect(() => {
        if (!isOpen) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setIsOpen(false);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [isOpen]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSubmitting(true);

        await submitFeedback(type as any, message, email);

        setIsSubmitting(false);
        setShowSuccess(true);
        setMessage('');
        setEmail('');

        setTimeout(() => {
            setShowSuccess(false);
            setIsOpen(false);
        }, 2000);
    };

    return (
        <>
            {variant === 'header' ? (
                <button
                    type="button"
                    onClick={() => setIsOpen(true)}
                    aria-label="Open feedback, roadmap, and changelog"
                    title="Feedback, Roadmap & Changelog"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-900/80 border border-white/[0.08] hover:border-indigo-500/35 text-xs font-medium text-zinc-400 hover:text-zinc-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                >
                    <MessageSquare size={13} className="text-indigo-400" aria-hidden="true" />
                    <span className="hidden 2xl:inline">Feedback</span>
                </button>
            ) : (
                <button
                    type="button"
                    onClick={() => setIsOpen(true)}
                    aria-label="Open feedback, roadmap, and changelog"
                    className={`
                        fixed bottom-24 right-4 sm:bottom-5 sm:right-5 z-[60]
                        flex items-center gap-2 px-3.5 py-2.5
                        bg-zinc-900/95 hover:bg-zinc-800 active:scale-[0.98]
                        text-zinc-200 hover:text-white text-xs font-semibold rounded-full
                        border border-white/10 hover:border-indigo-500/40
                        shadow-[0_8px_24px_rgba(0,0,0,0.45)] backdrop-blur-md
                        transition-[transform,opacity,background-color,border-color,color] duration-150 ease-out
                        focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500
                        ${isOpen ? 'scale-95 opacity-0 pointer-events-none' : 'scale-100 opacity-100'}
                    `}
                >
                    <MessageSquare size={15} className="text-indigo-400" aria-hidden="true" />
                    <span className="hidden sm:inline">Feedback</span>
                </button>
            )}

            {/* Modal Overlay portaled to body so header backdrop-filter never clips fixed positioning */}
            {isOpen && typeof document !== 'undefined' && createPortal(
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="feedback-modal-title"
                    className="fixed inset-0 z-[100] flex items-center justify-center p-4"
                >
                    {/* Backdrop */}
                    <div
                        className="absolute inset-0 bg-black/70 backdrop-blur-sm animate-fade-in"
                        onClick={() => setIsOpen(false)}
                    />

                    {/* Modal Content */}
                    <div
                        className={`
                            relative w-full bg-zinc-900 border border-white/10 rounded-2xl shadow-[0_24px_64px_rgba(0,0,0,0.75)] p-6 animate-scale-in transition-[max-width] duration-200 flex flex-col overflow-hidden overscroll-contain
                            ${type === 'feature' || type === 'changelog' ? 'max-w-4xl h-[85vh]' : 'max-w-md'}
                        `}
                    >
                        {/* Header: Title, Icon, Close */}
                        <div className="flex items-start justify-between w-full mb-3 shrink-0">
                            <div className="flex items-center gap-3">
                                <div className="p-2.5 bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 rounded-xl shrink-0">
                                    {type === 'bug' ? <Bug size={18} /> : type === 'feature' ? <Layers size={18} /> : type === 'changelog' ? <Rocket size={18} /> : <MessageSquare size={18} />}
                                </div>
                                <h3 id="feedback-modal-title" className="text-lg font-bold text-white tracking-tight">
                                    {type === 'bug' ? 'Report a Bug' : type === 'feature' ? 'Feature Roadmap' : type === 'changelog' ? "What's New" : 'Send Feedback'}
                                </h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsOpen(false)}
                                className="flex-shrink-0 p-2 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                                aria-label="Close modal"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        {/* Details */}
                        <p className="text-sm text-zinc-400 mb-5 px-1">
                            {type === 'bug' ? 'Found an issue? Let us know so we can squash it!' :
                                type === 'feature' ? 'Suggest and vote on new features for AdopeCanva.' :
                                    type === 'changelog' ? 'View the latest updates and improvements.' :
                                        'Tell us about your experience or suggest improvements.'}
                        </p>

                        {/* Tabs */}
                        <SegmentedControl<'feedback' | 'bug' | 'feature' | 'changelog'>
                            ariaLabel="Feedback section"
                            value={type}
                            onChange={setType}
                            hideLabelOnMobile
                            className="w-full sm:w-fit mb-5 shrink-0 bg-zinc-950/70"
                            itemClassName="flex-1 sm:flex-none px-3 py-2"
                            options={[
                                { id: 'feedback', label: 'Feedback', icon: MessageSquare },
                                { id: 'bug', label: 'Bug', icon: Bug },
                                { id: 'feature', label: 'Roadmap', icon: Layers },
                                { id: 'changelog', label: 'Updates', icon: Rocket },
                            ]}
                        />

                        {type === 'feature' ? (
                            <FeatureBoard />
                        ) : type === 'changelog' ? (
                            <Changelog />
                        ) : !showSuccess ? (
                            <form onSubmit={handleSubmit} className="space-y-5">

                                <div className="space-y-4">
                                    <div className="space-y-1.5">
                                        <label htmlFor="feedback-message" className="text-xs font-semibold text-zinc-400 uppercase tracking-wider ml-0.5 block">
                                            Message
                                        </label>
                                        <textarea
                                            id="feedback-message"
                                            required
                                            value={message}
                                            onChange={(e) => setMessage(e.target.value)}
                                            placeholder={
                                                type === 'bug' ? "Describe the bug and how to reproduce it…" :
                                                    "Tell us what you think…"
                                            }
                                            className="w-full bg-zinc-950 border border-white/10 rounded-xl p-3 text-zinc-200 placeholder:text-zinc-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 focus-visible:border-indigo-500/50 resize-none h-32 text-sm"
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <label htmlFor="feedback-email" className="text-xs font-semibold text-zinc-400 uppercase tracking-wider ml-0.5 block">
                                            Email (Optional)
                                        </label>
                                        <input
                                            id="feedback-email"
                                            type="email"
                                            autoComplete="email"
                                            spellCheck={false}
                                            value={email}
                                            onChange={(e) => setEmail(e.target.value)}
                                            placeholder="contact@example.com"
                                            className="w-full bg-zinc-950 border border-white/10 rounded-xl p-3 text-zinc-200 placeholder:text-zinc-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 focus-visible:border-indigo-500/50 text-sm"
                                        />
                                    </div>
                                </div>

                                <Button isLoading={isSubmitting} type="submit" className="w-full" >
                                    <Send size={15} />
                                    Send
                                </Button>
                            </form>
                        ) : (
                            <div className="py-12 flex flex-col items-center text-center space-y-4 animate-fade-in">
                                <div className="w-16 h-16 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-full flex items-center justify-center mb-2">
                                    <CheckCircle2 size={32} />
                                </div>
                                <h3 className="text-xl font-bold text-white">Thank You!</h3>
                                <p className="text-zinc-400 max-w-[220px] text-sm">
                                    Your input has been received. We appreciate your help!
                                </p>
                            </div>
                        )}
                    </div>
                </div>,
                document.body,
            )}
        </>
    );
};
