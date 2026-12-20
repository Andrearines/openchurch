type StepState = 'Completado' | 'Actual' | 'Pendiente';

interface WizardProgressProps {
  steps: readonly string[];
  current: number;
}

function stateFor(index: number, current: number): StepState {
  if (index < current) return 'Completado';
  if (index === current) return 'Actual';
  return 'Pendiente';
}

export function WizardProgress({ steps, current }: WizardProgressProps) {
  return (
    <nav aria-label="Progreso de la instalación" className="flex flex-col gap-gutter-sm">
      <p className="text-label-sm uppercase tracking-wide text-ink-2">
        Paso {current + 1} de {steps.length}
      </p>
      <ol className="flex gap-2">
        {steps.map((label, index) => {
          const state = stateFor(index, current);
          return (
            <li
              key={label}
              aria-current={index === current ? 'step' : undefined}
              data-state={state}
              className="flex min-w-0 flex-1 flex-col gap-1.5"
            >
              <span
                aria-hidden="true"
                className={`h-1 rounded-full transition-colors duration-state-change ease-state-change ${
                  index <= current ? 'bg-primary' : 'bg-surface-2'
                }`}
              />
              <span className={`text-label-sm leading-tight ${index === current ? 'text-primary' : 'text-ink-2'}`}>
                {label}
              </span>
              <span className="text-label-sm leading-tight text-ink-2">{state}</span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
