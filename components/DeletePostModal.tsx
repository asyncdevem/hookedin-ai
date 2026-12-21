'use client';

import { useState } from 'react';
import { Modal, Notice, buttonClass, cx } from '@/components/ui/primitives';

type DeleteTarget = 'hookedin' | 'linkedin' | 'both';

interface DeletePostModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** The parent closes the dialog on success and keeps it open on failure. */
  onDelete: (deleteFrom: DeleteTarget) => Promise<void>;
  postContent: string;
  linkedinPostId?: string | null;
}

const OPTIONS: Array<{ value: DeleteTarget; label: string; desc: string; needsLinkedIn: boolean }> = [
  { value: 'hookedin', label: 'Remove from HookedIn only', desc: 'The post stays live on LinkedIn.', needsLinkedIn: false },
  { value: 'linkedin', label: 'Delete from LinkedIn only', desc: 'Keeps a copy in HookedIn for reference.', needsLinkedIn: true },
  { value: 'both', label: 'Delete everywhere', desc: 'Deletes it from LinkedIn and removes it from HookedIn.', needsLinkedIn: true },
];

export default function DeletePostModal({ isOpen, onClose, onDelete, postContent, linkedinPostId }: DeletePostModalProps) {
  const [selected, setSelected] = useState<DeleteTarget>('hookedin');
  const [isDeleting, setIsDeleting] = useState(false);

  if (!isOpen) return null;

  const options = OPTIONS.filter((o) => !o.needsLinkedIn || linkedinPostId);
  const touchesLinkedIn = selected !== 'hookedin';

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      await onDelete(selected);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <Modal
      title="Delete published post"
      description="Choose where to delete it from."
      onClose={onClose}
      busy={isDeleting}
      footer={
        <>
          <button type="button" onClick={onClose} disabled={isDeleting} className={buttonClass('secondary')}>
            Cancel
          </button>
          <button
            type="button"
            onClick={handleDelete}
            disabled={isDeleting}
            className={buttonClass(touchesLinkedIn ? 'danger' : 'primary')}
          >
            {isDeleting ? 'Deleting…' : touchesLinkedIn ? 'Delete from LinkedIn' : 'Remove from HookedIn'}
          </button>
        </>
      }
    >
      <p className="text-sm text-slate-600 dark:text-slate-300 line-clamp-3 rounded-lg bg-slate-50 dark:bg-slate-900 p-3">{postContent}</p>

      <fieldset className="space-y-2">
        <legend className="sr-only">Delete from</legend>
        {options.map((o) => (
          <label
            key={o.value}
            className={cx(
              'flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors',
              selected === o.value
                ? 'border-[#0a66c2] bg-blue-50 dark:bg-blue-950/40'
                : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
            )}
          >
            <input
              type="radio"
              name="delete-target"
              value={o.value}
              checked={selected === o.value}
              onChange={() => setSelected(o.value)}
              disabled={isDeleting}
              className="mt-0.5 w-4 h-4 text-[#0a66c2] focus:ring-[#0a66c2]"
            />
            <span>
              <span className="block text-sm font-medium text-slate-900 dark:text-white">{o.label}</span>
              <span className="block text-xs text-slate-500 dark:text-slate-400">{o.desc}</span>
            </span>
          </label>
        ))}
      </fieldset>

      {touchesLinkedIn && <Notice tone="warning">Deleting from LinkedIn is permanent. Likes and comments are lost.</Notice>}
    </Modal>
  );
}
