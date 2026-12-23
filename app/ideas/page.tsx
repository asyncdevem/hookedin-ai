'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Trash2, PenSquare, CalendarDays, Search } from 'lucide-react';
import DashboardLayout from '@/components/DashboardLayout';
import { Modal, Notice, Field, Tabs, buttonClass, inputClass, textareaClass, cx } from '@/components/ui/primitives';
import { useFeedback } from '@/components/ui/feedback';

interface ContentIdea {
  id: string;
  topic: string;
  notes: string | null;
  tags: string[];
  priority: string;
  status: string;
  scheduled_for: string | null;
  generated_post_id: string | null;
  created_at: string;
  updated_at: string;
}

type PriorityFilter = 'all' | 'high' | 'medium' | 'low';

const PRIORITY_STYLE: Record<string, string> = {
  high: 'bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300',
  medium: 'bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300',
  low: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
};

const EMPTY_FORM = { topic: '', notes: '', tags: '', priority: 'medium', scheduledFor: '' };

export default function IdeasPage() {
  const router = useRouter();
  const { toast, confirm } = useFeedback();
  const [ideas, setIdeas] = useState<ContentIdea[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [filter, setFilter] = useState<PriorityFilter>('all');
  const [query, setQuery] = useState('');

  const fetchIdeas = async () => {
    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/login');
      return;
    }
    setLoading(true);
    setLoadError(false);
    try {
      const response = await fetch('/api/ideas', { headers: { Authorization: `Bearer ${token}` } });
      if (response.status === 401) {
        router.push('/login');
        return;
      }
      if (!response.ok) throw new Error();
      const data = await response.json();
      setIdeas(data.ideas || []);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchIdeas();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const closeForm = () => {
    setShowForm(false);
    setFormData(EMPTY_FORM);
    setFormError('');
  };

  const handleSubmit = async () => {
    if (!formData.topic.trim()) {
      setFormError('Add a topic.');
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      const response = await fetch('/api/ideas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('token')}` },
        body: JSON.stringify({
          topic: formData.topic.trim(),
          notes: formData.notes,
          tags: formData.tags.split(',').map((t) => t.trim().replace(/^#/, '')).filter(Boolean),
          priority: formData.priority,
          scheduledFor: formData.scheduledFor || null,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Could not save the idea');
      toast('Idea saved');
      closeForm();
      fetchIdeas();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save the idea');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (idea: ContentIdea) => {
    const ok = await confirm({ title: `Delete “${idea.topic}”?`, confirmLabel: 'Delete idea' });
    if (!ok) return;
    const previous = ideas;
    setIdeas((list) => list.filter((i) => i.id !== idea.id));
    try {
      const response = await fetch(`/api/ideas?id=${encodeURIComponent(idea.id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
      });
      if (!response.ok) throw new Error();
      toast('Idea deleted');
    } catch {
      setIdeas(previous);
      toast('Could not delete the idea', 'error');
    }
  };

  const writePost = (idea: ContentIdea) => {
    const topic = idea.notes ? `${idea.topic}\n\n${idea.notes}` : idea.topic;
    router.push(`/generate?topic=${encodeURIComponent(topic.slice(0, 2000))}`);
  };

  const counts = useMemo(
    () => ({
      all: ideas.length,
      high: ideas.filter((i) => i.priority === 'high').length,
      medium: ideas.filter((i) => i.priority === 'medium').length,
      low: ideas.filter((i) => i.priority === 'low').length,
    }),
    [ideas]
  );

  const q = query.trim().toLowerCase();
  const visible = ideas.filter((i) => {
    if (filter !== 'all' && i.priority !== filter) return false;
    if (!q) return true;
    return (
      i.topic.toLowerCase().includes(q) ||
      (i.notes ?? '').toLowerCase().includes(q) ||
      i.tags.some((t) => t.toLowerCase().includes(q))
    );
  });

  return (
    <DashboardLayout>
      <div className="min-h-screen bg-slate-50 dark:bg-[#0b0f17] px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
        <div className="max-w-6xl mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-6">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">Ideas</h1>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Collect topics now, turn them into posts later.</p>
            </div>
            <button onClick={() => setShowForm(true)} className={buttonClass('primary')}>
              <Plus className="w-4 h-4" aria-hidden />
              New idea
            </button>
          </div>

          {loading ? (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4" aria-hidden>
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-44 rounded-xl bg-white dark:bg-[#161f30] border border-slate-200 dark:border-slate-800 animate-pulse" />
              ))}
            </div>
          ) : loadError ? (
            <Notice tone="error">
              Could not load your ideas.{' '}
              <button onClick={fetchIdeas} className="font-medium underline underline-offset-2">
                Try again
              </button>
            </Notice>
          ) : ideas.length === 0 ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161f30] px-6 py-12 text-center flex flex-col items-center">
              <div className="mb-4 rounded-2xl bg-white p-2 border border-slate-100 dark:border-slate-700/60">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/assets/illustrations/img_empty_ideas.jpg" alt="" className="w-44 h-32 object-contain mx-auto rounded-xl" />
              </div>
              <p className="text-sm font-medium text-slate-900 dark:text-white">No ideas yet</p>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Save a topic whenever it comes to mind. One click turns it into a draft.
              </p>
              <button onClick={() => setShowForm(true)} className={cx(buttonClass('primary'), 'mt-4')}>
                Add your first idea
              </button>
            </div>
          ) : (
            <>
              <div className="flex flex-col md:flex-row md:items-center gap-3 mb-4">
                <Tabs
                  label="Filter by priority"
                  value={filter}
                  onChange={setFilter}
                  options={[
                    { value: 'all', label: 'All', count: counts.all },
                    { value: 'high', label: 'High', count: counts.high },
                    { value: 'medium', label: 'Medium', count: counts.medium },
                    { value: 'low', label: 'Low', count: counts.low },
                  ]}
                />
                <div className="relative md:ml-auto md:w-72">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" aria-hidden />
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search ideas or tags"
                    aria-label="Search ideas"
                    className={cx(inputClass, 'pl-9')}
                  />
                </div>
              </div>

              {visible.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">No ideas match.</p>
              ) : (
                <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {visible.map((idea) => (
                    <li
                      key={idea.id}
                      className="flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161f30] p-5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={cx('px-2 py-0.5 rounded-full text-xs font-medium capitalize', PRIORITY_STYLE[idea.priority] ?? PRIORITY_STYLE.low)}>
                          {idea.priority} priority
                        </span>
                        {idea.scheduled_for && (
                          <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                            <CalendarDays className="w-3.5 h-3.5" aria-hidden />
                            {new Date(idea.scheduled_for).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                          </span>
                        )}
                      </div>
                      <h3 className="mt-3 text-base font-semibold text-slate-900 dark:text-white">{idea.topic}</h3>
                      {idea.notes && <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 line-clamp-3">{idea.notes}</p>}
                      {idea.tags.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {idea.tags.map((tag) => (
                            <button
                              key={tag}
                              type="button"
                              onClick={() => setQuery(tag)}
                              className="px-2.5 py-0.5 rounded-full border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 hover:border-[#0a66c2] hover:text-[#0a66c2] transition-colors"
                            >
                              #{tag}
                            </button>
                          ))}
                        </div>
                      )}
                      <div className="mt-auto pt-4 flex items-center justify-between gap-2">
                        <button onClick={() => writePost(idea)} className={buttonClass('primary', 'sm')}>
                          <PenSquare className="w-3.5 h-3.5" aria-hidden />
                          Write post
                        </button>
                        <button
                          onClick={() => handleDelete(idea)}
                          className={cx(buttonClass('ghost', 'sm'), 'hover:!text-red-600')}
                          aria-label={`Delete ${idea.topic}`}
                          title="Delete idea"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      </div>

      {showForm && (
        <Modal
          title="New idea"
          onClose={closeForm}
          busy={saving}
          footer={
            <>
              <button type="button" onClick={closeForm} disabled={saving} className={buttonClass('secondary')}>
                Cancel
              </button>
              <button type="button" onClick={handleSubmit} disabled={saving || !formData.topic.trim()} className={buttonClass('primary')}>
                {saving ? 'Saving…' : 'Save idea'}
              </button>
            </>
          }
        >
          {formError && <Notice tone="error">{formError}</Notice>}
          <Field label="Topic" htmlFor="idea-topic" required>
            <input
              id="idea-topic"
              type="text"
              value={formData.topic}
              onChange={(e) => setFormData({ ...formData, topic: e.target.value })}
              placeholder="e.g. What a bad hire taught me about onboarding"
              className={inputClass}
            />
          </Field>
          <Field label="Notes" htmlFor="idea-notes" hint="Points, stories or data you want the post to include.">
            <textarea
              id="idea-notes"
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              rows={4}
              className={textareaClass}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Priority" htmlFor="idea-priority">
              <select
                id="idea-priority"
                value={formData.priority}
                onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                className={inputClass}
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </Field>
            <Field label="Target date" htmlFor="idea-date" hint="Optional reminder">
              <input
                id="idea-date"
                type="date"
                value={formData.scheduledFor}
                onChange={(e) => setFormData({ ...formData, scheduledFor: e.target.value })}
                className={inputClass}
              />
            </Field>
          </div>
          <Field label="Tags" htmlFor="idea-tags" hint="Separate with commas.">
            <input
              id="idea-tags"
              type="text"
              value={formData.tags}
              onChange={(e) => setFormData({ ...formData, tags: e.target.value })}
              placeholder="hiring, leadership"
              className={inputClass}
            />
          </Field>
        </Modal>
      )}
    </DashboardLayout>
  );
}
