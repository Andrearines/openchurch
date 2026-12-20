import type { ReactNode } from 'react';

import { Card } from './card';
import { SectionHeader } from './section-header';

interface FormSectionProps {
  title: string;
  description?: string;
  count?: number;
  className?: string;
  children: ReactNode;
}

export function FormSection({
  title,
  description,
  count,
  className = '',
  children,
}: FormSectionProps) {
  return (
    <Card className={`min-w-0 overflow-hidden p-gutter-lg ${className}`}>
      <SectionHeader title={title} description={description} count={count} />
      <div className="mt-gutter-lg min-w-0">{children}</div>
    </Card>
  );
}
