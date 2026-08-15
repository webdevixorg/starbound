import React from 'react';
import Button from '@/components/UI/Button';
import { InboxIcon } from '@heroicons/react/24/outline';

interface EmptyStateProps {
  title?: string;
  description?: string;
  icon?: React.ReactNode;
  actionText?: string;
  actionHref?: string;
  onAction?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title = 'No items found',
  description = 'There are currently no items to display.',
  icon,
  actionText,
  actionHref,
  onAction,
}) => {
  return (
    <div className="flex flex-col items-center justify-center p-12 text-center bg-white rounded-xl shadow-sm border border-gray-100 my-8">
      <div className="flex items-center justify-center w-24 h-24 bg-gray-50 rounded-full mb-6">
        {icon ? (
          icon
        ) : (
          <InboxIcon className="w-12 h-12 text-gray-400" />
        )}
      </div>
      <h3 className="text-xl font-bold text-gray-900 mb-2">{title}</h3>
      <p className="text-gray-500 max-w-sm mb-8">
        {description}
      </p>
      {(actionText && actionHref) ? (
        <Button href={actionHref} variant="primary">
          {actionText}
        </Button>
      ) : (actionText && onAction) ? (
        <Button onClick={onAction} variant="primary">
          {actionText}
        </Button>
      ) : null}
    </div>
  );
};

export default EmptyState;
