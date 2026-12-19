import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { UserAvatar } from '../user-avatar';

describe('UserAvatar', () => {
  it('usa UserRound de Lucide como icono decorativo, sin iniciales', () => {
    const { container } = render(<UserAvatar />);

    const frame = container.querySelector('span');
    expect(frame).toHaveAttribute('aria-hidden', 'true');
    expect(frame?.className).toContain('rounded-full');
    expect(frame?.className).toContain('bg-surface-2');
    expect(frame?.className).toContain('text-primary');
    expect(frame).toHaveStyle({ width: '40px', height: '40px' });
    expect(container.querySelector('svg.lucide-user-round')).not.toBeNull();
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(container.textContent).toBe('');
  });

  it('admite tamaño y clases de composición sin perder el icono', () => {
    const { container } = render(<UserAvatar size={36} className="hidden sm:inline-flex" />);

    const frame = container.querySelector('span');
    expect(frame).toHaveStyle({ width: '36px', height: '36px' });
    expect(frame?.className).toContain('hidden sm:inline-flex');
    expect(container.querySelector('svg.lucide-user-round')).toHaveAttribute('width', '18');
  });
});
