'use client';

import { useRef, useState } from 'react';
import { Upload, X } from 'lucide-react';
import { Panel, Field, Notice, buttonClass, inputClass, textareaClass, cx } from '@/components/ui/primitives';

export interface BlogFormValues {
  title: string;
  slug: string;
  excerpt: string;
  content: string;
}

export interface BlogSubmit {
  values: BlogFormValues;
  published: boolean;
  imageFile: File | null;
  removeImage: boolean;
}

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export function slugify(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/**
 * Shared editor for creating and editing blog posts.
 * - New posts: "Save draft" and "Publish".
 * - Existing posts: "Save" keeps the current status; a second button changes it.
 */
export default function BlogForm({
  mode,
  initial,
  initialPublished = false,
  initialImageUrl = null,
  saving,
  error,
  onSubmit,
}: {
  mode: 'create' | 'edit';
  initial: BlogFormValues;
  initialPublished?: boolean;
  initialImageUrl?: string | null;
  saving: boolean;
  error?: string;
  onSubmit: (data: BlogSubmit) => void;
}) {
  const [values, setValues] = useState<BlogFormValues>(initial);
  const [slugEdited, setSlugEdited] = useState(mode === 'edit');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(initialImageUrl);
  const [removeImage, setRemoveImage] = useState(false);
  const [localError, setLocalError] = useState('');
  const [touched, setTouched] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const missing = {
    title: !values.title.trim(),
    slug: !values.slug.trim(),
    excerpt: !values.excerpt.trim(),
    content: !values.content.trim(),
  };
  const invalid = Object.values(missing).some(Boolean);

  const set = (key: keyof BlogFormValues, value: string) => {
    setValues((v) => {
      const next = { ...v, [key]: value };
      if (key === 'title' && !slugEdited) next.slug = slugify(value);
      return next;
    });
  };

  const onImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setLocalError('Choose an image file (PNG, JPG, WebP or GIF).');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setLocalError('Image must be 5 MB or smaller.');
      return;
    }
    setLocalError('');
    setImageFile(file);
    setRemoveImage(false);
    const reader = new FileReader();
    reader.onloadend = () => setImagePreview(reader.result as string);
    reader.readAsDataURL(file);
  };

  const clearImage = () => {
    setImageFile(null);
    setImagePreview(null);
    setRemoveImage(true);
  };

  const submit = (published: boolean) => {
    setTouched(true);
    if (invalid) {
      setLocalError('Fill in the title, URL slug, summary and content.');
      return;
    }
    setLocalError('');
    onSubmit({ values: { ...values, slug: slugify(values.slug) || values.slug }, published, imageFile, removeImage });
  };

  const fieldError = (key: keyof typeof missing) => touched && missing[key];
  const shownError = localError || error;

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        submit(mode === 'edit' ? initialPublished : false);
      }}
      noValidate
    >
      {shownError && <Notice tone="error">{shownError}</Notice>}

      <Panel>
        <div className="space-y-4">
          <Field label="Title" htmlFor="blog-title" required>
            <input
              id="blog-title"
              type="text"
              value={values.title}
              onChange={(e) => set('title', e.target.value)}
              placeholder="What is this post about?"
              aria-invalid={fieldError('title') || undefined}
              className={cx(inputClass, fieldError('title') && 'border-red-500')}
            />
          </Field>

          <Field
            label="URL slug"
            htmlFor="blog-slug"
            required
            hint={<>Public URL: <span className="font-mono">/blog/{values.slug || 'your-post'}</span></>}
          >
            <input
              id="blog-slug"
              type="text"
              value={values.slug}
              onChange={(e) => {
                setSlugEdited(true);
                set('slug', e.target.value);
              }}
              placeholder="your-post"
              aria-invalid={fieldError('slug') || undefined}
              className={cx(inputClass, 'font-mono', fieldError('slug') && 'border-red-500')}
            />
          </Field>

          <Field label="Summary" htmlFor="blog-excerpt" required hint="Shown on the blog index and in link previews.">
            <textarea
              id="blog-excerpt"
              value={values.excerpt}
              onChange={(e) => set('excerpt', e.target.value)}
              rows={2}
              aria-invalid={fieldError('excerpt') || undefined}
              className={cx(textareaClass, fieldError('excerpt') && 'border-red-500')}
            />
          </Field>

          <div>
            <span className="block mb-1.5 text-sm font-medium text-slate-700 dark:text-slate-200">Cover image</span>
            <input ref={fileInput} type="file" accept="image/*" onChange={onImage} className="sr-only" id="blog-cover" />
            {imagePreview ? (
              <div className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={imagePreview} alt="Cover preview" className="w-full aspect-[1.91/1] object-cover rounded-lg border border-slate-200 dark:border-slate-800" />
                <div className="absolute top-2 right-2 flex gap-2">
                  <button type="button" onClick={() => fileInput.current?.click()} className={cx(buttonClass('secondary', 'sm'), 'shadow-sm')}>
                    Replace
                  </button>
                  <button
                    type="button"
                    onClick={clearImage}
                    className={cx(buttonClass('secondary', 'sm'), 'shadow-sm')}
                    aria-label="Remove cover image"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : (
              <label
                htmlFor="blog-cover"
                className="flex items-center justify-center gap-3 w-full h-28 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-sm text-slate-500 dark:text-slate-400 hover:border-[#0a66c2] hover:text-[#0a66c2] cursor-pointer transition-colors"
              >
                <Upload className="w-4 h-4" aria-hidden />
                Upload an image · up to 5 MB · 1200×628 works best
              </label>
            )}
          </div>

          <Field label="Content" htmlFor="blog-content" required hint="Markdown is supported.">
            <textarea
              id="blog-content"
              value={values.content}
              onChange={(e) => set('content', e.target.value)}
              rows={18}
              aria-invalid={fieldError('content') || undefined}
              className={cx(textareaClass, 'font-mono text-[13px] leading-relaxed', fieldError('content') && 'border-red-500')}
            />
          </Field>
        </div>
      </Panel>

      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
        {mode === 'create' ? (
          <>
            <button type="button" onClick={() => submit(false)} disabled={saving} className={buttonClass('secondary')}>
              {saving ? 'Saving…' : 'Save draft'}
            </button>
            <button type="button" onClick={() => submit(true)} disabled={saving} className={buttonClass('primary')}>
              {saving ? 'Saving…' : 'Publish'}
            </button>
          </>
        ) : (
          <>
            <button type="button" onClick={() => submit(!initialPublished)} disabled={saving} className={buttonClass('secondary')}>
              {initialPublished ? 'Save and unpublish' : 'Save and publish'}
            </button>
            <button type="submit" disabled={saving} className={buttonClass('primary')}>
              {saving ? 'Saving…' : 'Save'}
            </button>
          </>
        )}
      </div>
    </form>
  );
}
