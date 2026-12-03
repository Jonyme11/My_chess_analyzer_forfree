import React from 'react';
import {
  AlertTriangle,
  BookOpen,
  Check,
  CheckCheck,
  Crosshair,
  Diamond,
  HelpCircle,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { CLASSIFICATION_META } from '../analysis/classificationConfig';
import { MoveClassification } from '../analysis/types';

/** The glyph for a classification (shared by badges and the on-board marker). */
export const ClassificationIcon: React.FC<{ classification: MoveClassification; className?: string }> = ({
  classification,
  className = 'w-3.5 h-3.5',
}) => {
  const meta = CLASSIFICATION_META[classification] || CLASSIFICATION_META.best;
  const iconClass = className;
  switch (meta.iconShape) {
    case 'gem':
      return <Diamond className={`${iconClass} fill-current`} />;
    case 'sparkle':
      return <Sparkles className={`${iconClass} fill-current`} />;
    case 'star':
      return <Star className={`${iconClass} fill-current`} />;
    case 'double-check':
      return <CheckCheck className={iconClass} />;
    case 'check':
      return <Check className={iconClass} />;
    case 'book':
      return <BookOpen className={iconClass} />;
    case 'question':
      return <HelpCircle className={iconClass} />;
    case 'warning':
      return <AlertTriangle className={iconClass} />;
    case 'cross':
      return <X className={`${iconClass} stroke-[3]`} />;
    case 'target-miss':
      return <Crosshair className={iconClass} />;
    default:
      return <Check className={iconClass} />;
  }
};

export interface ClassificationBadgeProps {
  classification: MoveClassification;
  showLabel?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export const ClassificationBadge: React.FC<ClassificationBadgeProps> = ({
  classification,
  showLabel = true,
  size = 'md',
}) => {
  const meta = CLASSIFICATION_META[classification] || CLASSIFICATION_META.best;

  const iconSizes = {
    sm: 'w-2.5 h-2.5',
    md: 'w-3.5 h-3.5',
    lg: 'w-4 h-4',
  };

  const iconClass = iconSizes[size];

  return (
    <span
      className={`inline-flex items-center gap-1 font-semibold rounded-md border ${meta.badgeBg} ${
        size === 'sm' ? 'px-1 py-0.2 text-[10px]' : 'px-1.5 py-0.5 text-xs'
      }`}
      title={`${meta.label}: ${meta.description}`}
    >
      <ClassificationIcon classification={classification} className={iconClass} />
      {showLabel && <span>{meta.label}</span>}
    </span>
  );
};
