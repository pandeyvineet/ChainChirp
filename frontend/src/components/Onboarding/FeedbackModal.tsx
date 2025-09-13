import React, { useState } from 'react';
import { Modal } from '../UI/Modal';
import { Button } from '../UI/Button';

interface FeedbackModalProps {
  stepTitle: string;
  onSubmit: (rating: number, comment?: string, difficulty?: string) => void;
  onClose: () => void;
}

export const FeedbackModal: React.FC<FeedbackModalProps> = ({
  stepTitle,
  onSubmit,
  onClose
}) => {
  const [rating, setRating] = useState<number>(0);
  const [comment, setComment] = useState('');
  const [difficulty, setDifficulty] = useState<string>('');
  const [hoveredRating, setHoveredRating] = useState<number>(0);

  const handleSubmit = () => {
    if (rating === 0) return;
    onSubmit(rating, comment || undefined, difficulty || undefined);
  };

  const difficultyOptions = [
    { value: 'too_easy', label: 'Too Easy', emoji: '😴' },
    { value: 'just_right', label: 'Just Right', emoji: '😊' },
    { value: 'too_hard', label: 'Too Hard', emoji: '😰' }
  ];

  return (
    <Modal isOpen onClose={onClose} title="How was this step?">
      <div className="space-y-6">
        <div className="text-center">
          <h3 className="text-lg font-semibold text-gray-900 mb-2">
            Rate your experience with:
          </h3>
          <p className="text-gray-600">{stepTitle}</p>
        </div>

        {/* Star Rating */}
        <div className="text-center">
          <p className="text-sm text-gray-600 mb-3">How would you rate this step?</p>
          <div className="flex justify-center space-x-1">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                onClick={() => setRating(star)}
                onMouseEnter={() => setHoveredRating(star)}
                onMouseLeave={() => setHoveredRating(0)}
                className="text-3xl transition-colors focus:outline-none"
              >
                <span
                  className={
                    star <= (hoveredRating || rating)
                      ? 'text-yellow-400'
                      : 'text-gray-300'
                  }
                >
                  ⭐
                </span>
              </button>
            ))}
          </div>
          {rating > 0 && (
            <p className="text-sm text-gray-500 mt-2">
              {rating === 1 && 'Poor'}
              {rating === 2 && 'Fair'}
              {rating === 3 && 'Good'}
              {rating === 4 && 'Very Good'}
              {rating === 5 && 'Excellent'}
            </p>
          )}
        </div>

        {/* Difficulty Rating */}
        <div>
          <p className="text-sm text-gray-600 mb-3">How was the difficulty level?</p>
          <div className="grid grid-cols-3 gap-2">
            {difficultyOptions.map((option) => (
              <button
                key={option.value}
                onClick={() => setDifficulty(option.value)}
                className={`p-3 rounded-lg border text-center transition-colors ${
                  difficulty === option.value
                    ? 'border-blue-500 bg-blue-50 text-blue-700'
                    : 'border-gray-200 hover:border-gray-300 text-gray-700'
                }`}
              >
                <div className="text-2xl mb-1">{option.emoji}</div>
                <div className="text-sm font-medium">{option.label}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Comment */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Additional feedback (optional)
          </label>
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            rows={3}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
            placeholder="Tell us what you liked or what could be improved..."
          />
        </div>

        {/* Action Buttons */}
        <div className="flex justify-end space-x-3">
          <Button variant="outline" onClick={onClose}>
            Skip Feedback
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={rating === 0}
          >
            Submit Feedback
          </Button>
        </div>
      </div>
    </Modal>
  );
};