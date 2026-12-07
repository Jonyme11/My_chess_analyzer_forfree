import React from 'react';
import { CLASSIFICATION_META } from '../analysis/classificationConfig';
import { MoveClassification } from '../analysis/types';

/** Glyphs use the standard chess annotation symbols where one exists (!!, !, ?!, ?, ??). */
const TEXT_GLYPHS: Partial<Record<MoveClassification, string>> = {
  brilliant: '!!',
  great: '!',
  inaccuracy: '?!',
  mistake: '?',
  blunder: '??',
};

const Glyph: React.FC<{ classification: MoveClassification }> = ({ classification }) => {
  const text = TEXT_GLYPHS[classification];
  if (text) {
    return (
      <text
        x="12"
        y="12.5"
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={text.length > 1 ? 11.5 : 14}
        fontWeight={900}
        fontFamily="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
        letterSpacing={text.length > 1 ? -0.6 : 0}
        fill="#fff"
      >
        {text}
      </text>
    );
  }
  switch (classification) {
    case 'best':
      return (
        <path
          fill="#fff"
          d="M12 5.4l1.95 4.1 4.5.55-3.3 3.1.85 4.45L12 15.4l-4 2.2.85-4.45-3.3-3.1 4.5-.55z"
        />
      );
    case 'excellent':
      return (
        <path
          fill="#fff"
          d="M6.5 11h2.2v6.5H6.5zM9.7 17.5V11.2l2.6-4.4c.9-.2 1.7.5 1.6 1.4l-.4 2.3h3.4c.9 0 1.5.8 1.3 1.6l-1.2 4.4c-.2.6-.7 1-1.3 1z"
        />
      );
    case 'good':
      return <path fill="none" stroke="#fff" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" d="M7.5 12.4l3 3 6-6.2" />;
    case 'book':
      return (
        <path
          fill="#fff"
          d="M5.8 7.6c2.1-.9 4.1-.8 5.6.4v9.3c-1.5-1-3.5-1.2-5.6-.4zM18.2 7.6c-2.1-.9-4.1-.8-5.6.4v9.3c1.5-1 3.5-1.2 5.6-.4z"
        />
      );
    case 'miss':
      return <path fill="none" stroke="#fff" strokeWidth={2.6} strokeLinecap="round" d="M8.6 8.6l6.8 6.8M15.4 8.6l-6.8 6.8" />;
    default:
      return null;
  }
};

/** Round, solid-colour move-quality badge (used on the board, move list and report). */
export const ClassificationIcon: React.FC<{ classification: MoveClassification; className?: string }> = ({
  classification,
  className = 'w-4 h-4',
}) => {
  const meta = CLASSIFICATION_META[classification] || CLASSIFICATION_META.best;
  return (
    <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} role="img" aria-label={meta.label}>
      <circle cx="12" cy="12" r="12" fill={meta.color} />
      <Glyph classification={classification} />
    </svg>
  );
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
  const iconSize = { sm: 'w-4 h-4', md: 'w-5 h-5', lg: 'w-6 h-6' }[size];
  return (
    <span
      className={`inline-flex items-center gap-1.5 font-semibold ${size === 'sm' ? 'text-xs' : 'text-sm'}`}
      title={`${meta.label}: ${meta.description}`}
    >
      <ClassificationIcon classification={classification} className={iconSize} />
      {showLabel && <span style={{ color: meta.color }}>{meta.label}</span>}
    </span>
  );
};
