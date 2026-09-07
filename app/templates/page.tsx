'use client';

import { useState, useRef } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { ImageIcon, Sparkles, ArrowRight, Upload, FileImage, X, Check } from 'lucide-react';

const templates = [
  {
    id: 'bold_statement',
    name: 'Bold Statement',
    description: 'Large impactful headline with optional subtitle',
    bestFor: 'Announcements, strong statements, key messages',
    example: 'Build Systems, Not Just Features',
    color: 'from-blue-500 to-indigo-600',
  },
  {
    id: 'minimal_quote',
    name: 'Minimal Quote',
    description: 'Centered quote with attribution',
    bestFor: 'Inspirational content, thought-provoking statements',
    example: '"Success is not final, failure is not fatal"',
    color: 'from-purple-500 to-pink-600',
  },
  {
    id: 'problem_solution',
    name: 'Problem → Solution',
    description: 'Two-column layout showing before/after',
    bestFor: 'Comparisons, transformations, solutions',
    example: 'Old Way vs New Way',
    color: 'from-emerald-500 to-teal-600',
  },
  {
    id: 'numbered_tips',
    name: 'Numbered Tips',
    description: 'List of numbered items (3-5 tips)',
    bestFor: 'Tips, steps, lessons, actionable advice',
    example: '5 Ways to Boost Productivity',
    color: 'from-amber-500 to-orange-600',
  },
  {
    id: 'checklist',
    name: 'Checklist',
    description: 'Checkmarked items in styled boxes',
    bestFor: 'Action items, requirements, to-do lists',
    example: '✓ Feature Launch Checklist',
    color: 'from-green-500 to-emerald-600',
  },
  {
    id: 'framework',
    name: 'Framework',
    description: 'Grid layout for models/acronyms',
    bestFor: 'Models, frameworks, acronyms, concepts',
    example: 'SMART Goals Framework',
    color: 'from-rose-500 to-pink-600',
  },
  {
    id: 'comparison',
    name: 'Comparison',
    description: 'Side-by-side comparison layout',
    bestFor: 'Myths vs Facts, Then vs Now, Old vs New',
    example: 'Myths vs Reality',
    color: 'from-cyan-500 to-blue-600',
  },
];

export default function TemplatesPage() {
  const [hoveredTemplate, setHoveredTemplate] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadedImages, setUploadedImages] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);

    const files = Array.from(e.dataTransfer.files).filter(file =>
      file.type.startsWith('image/')
    );

    if (files.length > 0) {
      await uploadImages(files);
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).filter(file =>
      file.type.startsWith('image/')
    );

    if (files.length > 0) {
      await uploadImages(files);
    }
  };

  const uploadImages = async (files: File[]) => {
    setUploading(true);

    // For now, just create local URLs (you can implement S3 upload later)
    const urls = files.map(file => URL.createObjectURL(file));
    setUploadedImages(prev => [...urls, ...prev]);

    // TODO: Implement actual upload to S3
    // const formData = new FormData();
    // files.forEach(file => formData.append('images', file));
    // await fetch('/api/media/upload', { method: 'POST', body: formData });

    setUploading(false);
  };

  const removeImage = (index: number) => {
    setUploadedImages(prev => prev.filter((_, i) => i !== index));
  };

  return (
    <DashboardLayout>
      <div className="min-h-screen bg-slate-50 dark:bg-[#0b0f17]">
        {/* Header */}
        <div className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161f30]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <div className="flex items-center gap-4 mb-4">
              <div className="p-3 rounded-xl bg-gradient-to-br from-pink-500 to-purple-600 shadow-lg">
                <ImageIcon className="w-7 h-7 text-white" />
              </div>
              <div>
                <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white">
                  Media & Templates
                </h1>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Upload custom images or generate AI-powered visual templates
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
          {/* Upload Section */}
          <div className="bg-white dark:bg-[#161f30] rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="p-6 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <Upload className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                  Upload Custom Media
                </h2>
              </div>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                Upload your own images to use with LinkedIn posts
              </p>
            </div>

            {/* Drag & Drop Area */}
            <div className="p-6">
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`
                  relative border-2 border-dashed rounded-xl p-12 text-center cursor-pointer
                  transition-all duration-300
                  ${isDragging
                    ? 'border-purple-500 bg-purple-50 dark:bg-purple-950/30'
                    : 'border-slate-300 dark:border-slate-700 hover:border-purple-400 dark:hover:border-purple-600 hover:bg-slate-50 dark:hover:bg-slate-900/50'
                  }
                `}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleFileSelect}
                  className="hidden"
                />

                <div className="flex flex-col items-center gap-4">
                  <div className={`
                    p-4 rounded-full transition-all
                    ${isDragging
                      ? 'bg-purple-100 dark:bg-purple-900'
                      : 'bg-slate-100 dark:bg-slate-800'
                    }
                  `}>
                    <Upload className={`
                      w-8 h-8 transition-colors
                      ${isDragging
                        ? 'text-purple-600 dark:text-purple-400'
                        : 'text-slate-400'
                      }
                    `} />
                  </div>

                  <div>
                    <p className="text-base font-bold text-slate-900 dark:text-white mb-1">
                      {isDragging ? 'Drop images here' : 'Click or drag images to upload'}
                    </p>
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      PNG, JPG, GIF up to 10MB • Recommended: 1200×1200px
                    </p>
                  </div>

                  {uploading && (
                    <div className="flex items-center gap-2 text-sm text-purple-600 dark:text-purple-400">
                      <div className="animate-spin rounded-full h-4 w-4 border-2 border-purple-600 dark:border-purple-400 border-t-transparent" />
                      <span className="font-semibold">Uploading...</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Uploaded Images Grid */}
              {uploadedImages.length > 0 && (
                <div className="mt-6">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
                    Uploaded Images ({uploadedImages.length})
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                    {uploadedImages.map((url, index) => (
                      <div key={index} className="group relative aspect-square rounded-xl overflow-hidden border-2 border-slate-200 dark:border-slate-800 hover:border-purple-500 dark:hover:border-purple-500 transition-all">
                        <img
                          src={url}
                          alt={`Uploaded ${index + 1}`}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              removeImage(index);
                            }}
                            className="p-2 rounded-full bg-rose-500 text-white hover:bg-rose-600 transition-colors"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                        <div className="absolute top-2 right-2 px-2 py-1 rounded-full bg-emerald-500 text-white text-xs font-bold flex items-center gap-1">
                          <Check className="w-3 h-3" />
                          <span>Ready</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* AI Templates Section */}
          <div className="bg-white dark:bg-[#161f30] rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="p-6 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-3">
                    <Sparkles className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                    <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                      AI-Generated Templates
                    </h2>
                  </div>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                    AI automatically selects and designs templates from your post content
                  </p>
                </div>
                <div className="px-3 py-1.5 rounded-full bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800">
                  <p className="text-xs font-bold text-blue-600 dark:text-blue-400">
                    {templates.length} Templates
                  </p>
                </div>
              </div>
            </div>

            {/* Templates Grid */}
            <div className="p-6">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {templates.map((template) => (
                  <div
                    key={template.id}
                    onMouseEnter={() => setHoveredTemplate(template.id)}
                    onMouseLeave={() => setHoveredTemplate(null)}
                    className="group relative bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden hover:shadow-lg hover:border-slate-300 dark:hover:border-slate-700 transition-all duration-300"
                  >
                    {/* Template Preview Area */}
                    <div className={`h-40 bg-gradient-to-br ${template.color} p-6 flex items-center justify-center text-white relative overflow-hidden`}>
                      <div className="absolute inset-0 bg-black/10" />
                      <div className="relative z-10 text-center">
                        <FileImage className="w-10 h-10 mx-auto mb-2 opacity-90" />
                        <p className="text-sm font-bold opacity-90">{template.example}</p>
                      </div>
                      
                      {/* Hover Effect */}
                      <div className={`absolute inset-0 bg-black/20 transition-opacity duration-300 ${hoveredTemplate === template.id ? 'opacity-100' : 'opacity-0'}`} />
                    </div>

                    {/* Template Info */}
                    <div className="p-4">
                      <h3 className="text-base font-bold text-slate-900 dark:text-white mb-1.5 group-hover:text-[#0a66c2] transition-colors">
                        {template.name}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mb-2">
                        {template.description}
                      </p>
                      
                      <div className="flex items-start gap-1.5 p-2 rounded-lg bg-white dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800">
                        <Sparkles className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400 flex-shrink-0 mt-0.5" />
                        <div>
                          <p className="text-[10px] font-bold text-slate-700 dark:text-slate-300 mb-0.5">
                            Best For:
                          </p>
                          <p className="text-[10px] text-slate-600 dark:text-slate-400 leading-tight">
                            {template.bestFor}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Action Hint (Visible on Hover) */}
                    <div className={`absolute bottom-4 right-4 transition-all duration-300 ${hoveredTemplate === template.id ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'}`}>
                      <div className="flex items-center gap-1 text-xs font-bold text-white bg-black/50 backdrop-blur-sm px-2 py-1 rounded-full">
                        <span>AI Selects</span>
                        <ArrowRight className="w-3 h-3" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* How to Use Section */}
          <div className="p-6 rounded-2xl bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800 border border-slate-200 dark:border-slate-700">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-4">
              How to Use Media with Posts
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="flex gap-4">
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-[#0a66c2] text-white flex items-center justify-center font-bold text-sm">
                  1
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-white mb-1">
                    Upload or Generate
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    Upload custom images or let AI generate templates from posts
                  </p>
                </div>
              </div>
              <div className="flex gap-4">
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-[#0a66c2] text-white flex items-center justify-center font-bold text-sm">
                  2
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-white mb-1">
                    Attach to Posts
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    Click ImagePlus on any post card to attach media
                  </p>
                </div>
              </div>
              <div className="flex gap-4">
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-[#0a66c2] text-white flex items-center justify-center font-bold text-sm">
                  3
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-white mb-1">
                    Publish with Media
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    Posts publish to LinkedIn with attached images
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
