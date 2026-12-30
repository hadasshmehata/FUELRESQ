import { useState } from 'react';
import { Star } from 'lucide-react';
import { ActionModal } from './ActionModal';

export function ReviewModal({
  open,
  onClose,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  onSubmit: (rating: number, comment: string) => void;
}) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  return (
    <ActionModal open={open} title="Rate & Review Service" onClose={onClose}>
      <div className="space-y-4">
        <div className="flex items-center justify-center gap-2 py-2">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setRating(n)}
              className="p-1.5 transition-transform hover:scale-110"
              aria-label={`Rate ${n} stars`}
            >
              <Star
                className={`w-7 h-7 ${
                  n <= rating ? 'fill-amber-400 text-amber-400' : 'text-slate-600'
                }`}
              />
            </button>
          ))}
        </div>
        <div>
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value.slice(0, 1000))}
            rows={3}
            placeholder="Share optional feedback (max 1000 chars)..."
            className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
          />
          <p className="text-[10px] text-slate-400 text-right mt-1">{comment.length}/1000</p>
        </div>
        <button
          onClick={() => {
            onSubmit(rating, comment);
            onClose();
          }}
          className="w-full py-2.5 rounded-xl fr-cta-gradient text-xs font-semibold text-white"
        >
          Submit Review (Simulated)
        </button>
      </div>
    </ActionModal>
  );
}
