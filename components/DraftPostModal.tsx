'use client';

import { useState, useEffect } from 'react';
import { X, Calendar, Save, Clock, Sparkles, Wand2, AlertCircle, Building2, Image } from 'lucide-react';
import { useRouter } from 'next/navigation';
import MediaUpload from './MediaUpload';

interface MediaData {
  type: 'image' | 'video' | 'document' | 'article';
  url: string;
  title?: string;
  description?: string;
  thumbnail?: string;
}

interface LinkedInOrganization {
  id: string;
  organizationId: string;
  name: string;
  vanityName?: string;
  logoUrl?: string;
  role?: string;
}

interface DraftPostModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedDate: Date | null;
  onRefresh?: () => void;
}

export default function DraftPostModal({
  isOpen,
  onClose,
  selectedDate,
  onRefresh,
}: DraftPostModalProps) {
  const router = useRouter();
  const [postContent, setPostContent] = useState('');
  const [saving, setSaving] = useState(false);
  const [scheduling, setScheduling] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [scheduledTime, setScheduledTime] = useState('09:00');
  
  // Organization posting
  const [organizations, setOrganizations] = useState<LinkedInOrganization[]>([]);
  const [selectedOrg, setSelectedOrg] = useState<string | null>(null);
  
  // Media
  const [media, setMedia] = useState<MediaData | null>(null);
  
  // AI Generation fields
  const [topic, setTopic] = useState('');
  const [postType, setPostType] = useState<'educational' | 'story' | 'opinion' | 'hook-based'>('educational');
  const [tone, setTone] = useState<'professional' | 'conversational' | 'bold' | 'storytelling'>('professional');
  const [length, setLength] = useState<'short' | 'medium' | 'long'>('medium');
  const [showAIGeneration, setShowAIGeneration] = useState(false);

  // Fetch user's default preferences and organizations
  useEffect(() => {
    if (isOpen) {
      fetchUserPreferences();
      fetchOrganizations();
      setMedia(null);
    }
  }, [isOpen]);

  const fetchUserPreferences = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/user/profile', {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      
      if (res.ok) {
        const data = await res.json();
        if (data.defaultTone) {
          setTone(data.defaultTone as any);
        }
      }
    } catch (err) {
      console.error('Failed to fetch user preferences:', err);
    }
  };

  const fetchOrganizations = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/linkedin/organizations', {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      
      if (res.ok) {
        const data = await res.json();
        setOrganizations(data.organizations || []);
      }
    } catch (err) {
      console.error('Failed to fetch organizations:', err);
    }
  };

  const handleGeneratePost = async () => {
    if (!topic.trim()) {
      setError('Please enter a topic');
      return;
    }

    setGenerating(true);
    setError('');

    try {
      const token = localStorage.getItem('token');
      
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          topic,
          postType,
          tone,
          length,
        }),
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || 'Failed to generate post');
      }

      const data = await res.json();
      setPostContent(data.formattedContent);
      setShowAIGeneration(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate post');
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveDraft = async () => {
    if (!postContent.trim()) {
      setError('Please enter some content');
      return;
    }

    setSaving(true);
    setError('');

    try {
      const token = localStorage.getItem('token');
      
      const res = await fetch('/api/posts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          rawContent: postContent,
          formattedContent: postContent,
          postType: 'draft',
          ...(media && { media }),
        }),
      });

      if (!res.ok) {
        throw new Error('Failed to save draft');
      }

      const data = await res.json();
      
      router.push(`/dashboard/post/${data.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save draft');
    } finally {
      setSaving(false);
    }
  };

  const handleSchedule = async () => {
    if (!postContent.trim()) {
      setError('Please enter some content');
      return;
    }

    if (!selectedDate) {
      setError('No date selected');
      return;
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const selectedDateOnly = new Date(selectedDate);
    selectedDateOnly.setHours(0, 0, 0, 0);
    
    if (selectedDateOnly < today) {
      setError('Cannot schedule posts in the past. Please select today or a future date.');
      return;
    }

    setScheduling(true);
    setError('');

    try {
      const token = localStorage.getItem('token');
      
      const postRes = await fetch('/api/posts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          rawContent: postContent,
          formattedContent: postContent,
          postType: 'draft',
          ...(media && { media }),
        }),
      });

      if (!postRes.ok) {
        throw new Error('Failed to create post');
      }

      const postData = await postRes.json();

      const [hours, minutes] = scheduledTime.split(':');
      const scheduledDateTime = new Date(selectedDate);
      scheduledDateTime.setHours(parseInt(hours), parseInt(minutes), 0, 0);

      const now = new Date();
      if (scheduledDateTime < now) {
        throw new Error('Cannot schedule posts in the past. Please select a future time.');
      }

      const scheduleRes = await fetch('/api/schedule/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          postContent: postContent,
          scheduledFor: scheduledDateTime.toISOString(),
          postAsPage: selectedOrg !== null,
          organizationId: selectedOrg,
          organizationName: organizations.find(o => o.organizationId === selectedOrg)?.name,
          media: media || undefined,
        }),
      });

      if (!scheduleRes.ok) {
        throw new Error('Failed to schedule post');
      }

      onClose();
      if (onRefresh) {
        onRefresh();
      } else {
        router.refresh();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to schedule post');
    } finally {
      setScheduling(false);
    }
  };

  if (!isOpen) return null;

  const formattedDate = selectedDate 
    ? selectedDate.toLocaleDateString('en-US', { 
        weekday: 'long', 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric' 
      })
    : '';

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-[#252540] rounded-xl shadow-2xl max-w-2xl w-full border border-[#74739E]/20 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-[#74739E]/20 sticky top-0 bg-white dark:bg-[#252540] z-10">
          <div>
            <h3 className="text-xl font-bold text-[#2B2B6F] dark:text-white">
              Create New Post
            </h3>
            {selectedDate && (
              <div className="flex items-center gap-2 mt-1 text-sm text-[#74739E] dark:text-[#9493b8]">
                <Calendar size={14} />
                <span>{formattedDate}</span>
              </div>
            )}
          </div>
          <button
            onClick={onClose}
            className="text-[#74739E] hover:text-[#2B2B6F] dark:hover:text-white transition-colors"
          >
            <X size={24} />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4">
          {/* AI Generation Section */}
          <div className="border border-[#22AEAF]/30 rounded-lg overflow-hidden">
            <button
              onClick={() => setShowAIGeneration(!showAIGeneration)}
              className="w-full flex items-center justify-between p-4 bg-gradient-to-r from-[#22AEAF]/10 to-[#2B2B6F]/10 hover:from-[#22AEAF]/20 hover:to-[#2B2B6F]/20 transition-all"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-gradient-to-r from-[#22AEAF] to-[#2B2B6F] rounded-lg flex items-center justify-center">
                  <Sparkles className="text-white" size={20} />
                </div>
                <div className="text-left">
                  <h4 className="font-semibold text-[#2B2B6F] dark:text-white">
                    AI Post Generator
                  </h4>
                  <p className="text-xs text-[#74739E] dark:text-[#9493b8]">
                    Generate engaging content with AI
                  </p>
                </div>
              </div>
              <div className={`transform transition-transform ${showAIGeneration ? 'rotate-180' : ''}`}>
                <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor" className="text-[#74739E]">
                  <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
                </svg>
              </div>
            </button>

            {showAIGeneration && (
              <div className="p-4 space-y-4 bg-[#F8F9FA] dark:bg-[#1a1a2e]">
                <div>
                  <label className="block text-sm font-medium text-[#2B2B6F] dark:text-white mb-2">
                    What do you want to write about? *
                  </label>
                  <input
                    type="text"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    placeholder="e.g., The future of AI in healthcare, My journey as a founder..."
                    className="w-full px-4 py-3 border border-[#74739E]/30 rounded-lg bg-white dark:bg-[#252540] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF]"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-[#2B2B6F] dark:text-white mb-2">
                    Post Type
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { value: 'educational', label: 'Educational', desc: 'Share knowledge' },
                      { value: 'story', label: 'Story', desc: 'Tell a narrative' },
                      { value: 'opinion', label: 'Opinion', desc: 'Share your view' },
                      { value: 'hook-based', label: 'Hook-Based', desc: 'Grab attention' },
                    ].map((type) => (
                      <button
                        key={type.value}
                        onClick={() => setPostType(type.value as any)}
                        className={`p-3 rounded-lg border-2 text-left transition-all ${
                          postType === type.value
                            ? 'border-[#22AEAF] bg-[#22AEAF]/10'
                            : 'border-[#74739E]/20 hover:border-[#22AEAF]/50'
                        }`}
                      >
                        <div className="font-medium text-sm text-[#2B2B6F] dark:text-white">
                          {type.label}
                        </div>
                        <div className="text-xs text-[#74739E] dark:text-[#9493b8]">
                          {type.desc}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-[#2B2B6F] dark:text-white mb-2">
                      Tone
                    </label>
                    <select
                      value={tone}
                      onChange={(e) => setTone(e.target.value as any)}
                      className="w-full px-4 py-2 border border-[#74739E]/30 rounded-lg bg-white dark:bg-[#252540] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF]"
                    >
                      <option value="professional">Professional</option>
                      <option value="conversational">Conversational</option>
                      <option value="bold">Bold</option>
                      <option value="storytelling">Storytelling</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-[#2B2B6F] dark:text-white mb-2">
                      Length
                    </label>
                    <select
                      value={length}
                      onChange={(e) => setLength(e.target.value as any)}
                      className="w-full px-4 py-2 border border-[#74739E]/30 rounded-lg bg-white dark:bg-[#252540] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF]"
                    >
                      <option value="short">Short (100-150 words)</option>
                      <option value="medium">Medium (150-250 words)</option>
                      <option value="long">Long (250-400 words)</option>
                    </select>
                  </div>
                </div>

                <button
                  onClick={handleGeneratePost}
                  disabled={generating || !topic.trim()}
                  className="w-full px-4 py-3 bg-gradient-to-r from-[#22AEAF] to-[#2B2B6F] text-white rounded-lg hover:shadow-lg transition-all font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {generating ? (
                    <>
                      <div className="loader" style={{ width: '20px', height: '20px', borderWidth: '2px' }}></div>
                      <span>Generating with AI...</span>
                    </>
                  ) : (
                    <>
                      <Wand2 size={20} />
                      <span>Generate Post</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </div>

          {/* Info Box */}
          <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
            <div className="flex items-start gap-2">
              <AlertCircle className="text-blue-600 dark:text-blue-400 flex-shrink-0 mt-0.5" size={16} />
              <p className="text-sm text-blue-800 dark:text-blue-300">
                <strong>Tip:</strong> Use AI to generate content or write manually. You can edit AI-generated content before saving or scheduling.
              </p>
            </div>
          </div>

          {/* Post Content */}
          <div>
            <label className="block text-sm font-medium text-[#2B2B6F] dark:text-white mb-2">
              Post Content
            </label>
            <textarea
              value={postContent}
              onChange={(e) => setPostContent(e.target.value)}
              placeholder="Write your LinkedIn post here...

Example:
🚀 Excited to share my latest project!

After months of hard work, we've finally launched...

#LinkedIn #Tech #Innovation"
              rows={12}
              className="w-full px-4 py-3 border border-[#74739E]/30 rounded-lg bg-white dark:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF] resize-none"
            />
            <div className="flex justify-between items-center mt-2">
              <span className="text-xs text-[#74739E] dark:text-[#9493b8]">
                {postContent.length} characters
              </span>
              <span className="text-xs text-[#74739E] dark:text-[#9493b8]">
                Recommended: 150-300 characters for best engagement
              </span>
            </div>
          </div>

          {/* Media Attachment */}
          <div>
            <label className="block text-sm font-medium text-[#2B2B6F] dark:text-white mb-2">
              <Image className="inline mr-2" size={16} />
              Media Attachment (optional)
            </label>
            <MediaUpload value={media} onChange={setMedia} compact={false} />
          </div>

          {/* Schedule Time (only show if scheduling) */}
          {selectedDate && (
            <>
              <div>
                <label className="block text-sm font-medium text-[#2B2B6F] dark:text-white mb-2">
                  Schedule Time
                </label>
                <div className="flex items-center gap-2">
                  <Clock size={20} className="text-[#74739E] dark:text-[#9493b8]" />
                  <input
                    type="time"
                    value={scheduledTime}
                    onChange={(e) => setScheduledTime(e.target.value)}
                    className="px-4 py-2 border border-[#74739E]/30 rounded-lg bg-white dark:bg-[#1a1a2e] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF]"
                  />
                  <span className="text-sm text-[#74739E] dark:text-[#9493b8]">
                    {selectedDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                  </span>
                </div>
              </div>

              {/* Organization Selector */}
              {organizations.length > 0 && (
                <div>
                  <label className="block text-sm font-medium text-[#2B2B6F] dark:text-white mb-2">
                    <Building2 className="inline mr-2" size={16} />
                    Post As
                  </label>
                  <select
                    value={selectedOrg || 'personal'}
                    onChange={(e) => setSelectedOrg(e.target.value === 'personal' ? null : e.target.value)}
                    className="w-full px-4 py-3 border border-[#74739E]/30 rounded-lg bg-white dark:bg-[#252540] text-[#2B2B6F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#22AEAF]"
                  >
                    <option value="personal">👤 Personal Profile</option>
                    {organizations.map((org) => (
                      <option key={org.id} value={org.organizationId}>
                        🏢 {org.name}
                      </option>
                    ))}
                  </select>
                  <p className="text-xs text-[#74739E] dark:text-[#9493b8] mt-1">
                    {selectedOrg 
                      ? `Post will be published to ${organizations.find(o => o.organizationId === selectedOrg)?.name}`
                      : 'Post will be published to your personal LinkedIn profile'
                    }
                  </p>
                </div>
              )}
            </>
          )}

          {/* Error Message */}
          {error && (
            <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4">
              <p className="text-sm text-red-800 dark:text-red-300">{error}</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex gap-3 p-6 border-t border-[#74739E]/20 sticky bottom-0 bg-white dark:bg-[#252540]">
          <button
            onClick={onClose}
            disabled={saving || scheduling}
            className="px-4 py-3 border border-[#74739E]/30 rounded-lg text-[#2B2B6F] dark:text-white hover:bg-[#F8F9FA] dark:hover:bg-[#1a1a2e] transition-all font-medium disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={handleSaveDraft}
            disabled={saving || scheduling || !postContent.trim()}
            className="flex-1 px-4 py-3 border border-[#22AEAF] text-[#22AEAF] rounded-lg hover:bg-[#22AEAF]/10 transition-all font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {saving ? (
              <>
                <div className="loader" style={{ width: '16px', height: '16px', borderWidth: '2px' }}></div>
                <span>Saving...</span>
              </>
            ) : (
              <>
                <Save size={20} />
                <span>Save as Draft</span>
              </>
            )}
          </button>
          <button
            onClick={handleSchedule}
            disabled={saving || scheduling || !postContent.trim()}
            className="flex-1 px-4 py-3 bg-[#22AEAF] text-white rounded-lg hover:bg-[#1d9899] transition-all shadow-md hover:shadow-lg font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {scheduling ? (
              <>
                <div className="loader" style={{ width: '16px', height: '16px', borderWidth: '2px' }}></div>
                <span>Scheduling...</span>
              </>
            ) : (
              <>
                <Clock size={20} />
                <span>Schedule Post</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
