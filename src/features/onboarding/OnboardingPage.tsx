import { ArrowLeft, ArrowRight, CircleAlert } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { Logo } from '@/components/brand/Logo';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Progress } from '@/components/ui/Progress';
import { useAppData } from '@/app/providers/appDataContext';
import {
  buildOnboardingInput,
  createInitialDraft,
  ONBOARDING_STEP_COUNT,
  ONBOARDING_STEP_TITLES,
  OPTIONAL_STEPS,
  type OnboardingDraft,
} from '@/features/onboarding/draft';
import {
  AllocationStep,
  FirstIncomeStep,
  GoalStep,
  ModeStep,
  OpeningCashStep,
  PeriodStep,
  ReminderStep,
  ReviewStep,
  WelcomeStep,
  type SourcesStatus,
} from '@/features/onboarding/OnboardingSteps';
import { onboardingInputSchema } from '@/features/onboarding/onboardingSchema';
import { validateStep, type StepErrors } from '@/features/onboarding/stepValidation';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { toLocalDateKey } from '@/lib/dates';
import { listIncomeSourcesForMode } from '@/features/settings/catalogService';
import type { IncomeSource } from '@/types/domain';

export function OnboardingPage() {
  useDocumentTitle('Persiapan');
  const navigate = useNavigate();
  const { completeOnboarding } = useAppData();

  const [draft, setDraft] = useState<OnboardingDraft>(() => createInitialDraft());
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<StepErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sourcesState, setSourcesState] = useState<{
    mode: IncomeSource['mode'];
    status: 'ready' | 'error';
    items: IncomeSource[];
  } | null>(null);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [step]);

  useEffect(() => {
    const mode = draft.mode;
    if (!mode) return;
    let cancelled = false;
    listIncomeSourcesForMode(mode)
      .then((items) => {
        if (cancelled) return;
        setSourcesState({ mode, status: 'ready', items });
      })
      .catch(() => {
        if (cancelled) return;
        setSourcesState({ mode, status: 'error', items: [] });
      });
    return () => {
      cancelled = true;
    };
  }, [draft.mode]);

  // Sources are only valid for the currently selected mode; anything else is "loading".
  const currentSources = draft.mode && sourcesState?.mode === draft.mode ? sourcesState : null;
  const sources = currentSources?.items ?? [];
  const sourcesStatus: SourcesStatus = !draft.mode
    ? 'idle'
    : currentSources
      ? currentSources.status
      : 'loading';

  const update = useCallback(
    <K extends keyof OnboardingDraft>(key: K, value: OnboardingDraft[K]) => {
      setDraft((previous) => ({
        ...previous,
        [key]: value,
        ...(key === 'mode' && previous.mode !== value ? { firstIncomeSourceId: null } : {}),
      }));
      setErrors({});
      setSubmitError(null);
    },
    [],
  );

  const isOptionalStep = OPTIONAL_STEPS.has(step);

  function handleSkip() {
    if (step === 4) {
      setDraft((previous) => ({ ...previous, openingCash: null }));
    } else if (step === 5) {
      setDraft((previous) => ({
        ...previous,
        firstIncomeAmount: null,
        firstIncomeSourceId: null,
        firstIncomeDescription: '',
        firstIncomeDate: toLocalDateKey(new Date()),
      }));
    } else if (step === 6) {
      setDraft((previous) => ({ ...previous, goalTitle: '', goalTarget: null, goalDeadline: '' }));
    }
    setErrors({});
    setSubmitError(null);
    setStep((current) => Math.min(ONBOARDING_STEP_COUNT - 1, current + 1));
  }

  async function handleSubmit() {
    setSubmitting(true);
    setSubmitError(null);
    try {
      const input = buildOnboardingInput(draft);
      const parsed = onboardingInputSchema.safeParse(input);
      if (!parsed.success) {
        setSubmitError(parsed.error.issues[0]?.message ?? 'Periksa kembali isianmu.');
        setSubmitting(false);
        return;
      }
      await completeOnboarding(parsed.data);
      navigate('/', { replace: true });
    } catch (cause) {
      setSubmitError(
        cause instanceof Error && cause.message
          ? cause.message
          : 'Persiapan gagal disimpan. Coba lagi.',
      );
      setSubmitting(false);
    }
  }

  function handleNext() {
    if (step === ONBOARDING_STEP_COUNT - 1) {
      void handleSubmit();
      return;
    }
    const stepErrors = validateStep(step, draft);
    if (Object.keys(stepErrors).length > 0) {
      setErrors(stepErrors);
      return;
    }
    setErrors({});
    setStep((current) => Math.min(ONBOARDING_STEP_COUNT - 1, current + 1));
  }

  const stepProps = { draft, errors, update, sources, sourcesStatus };

  function renderStep() {
    switch (step) {
      case 0:
        return <WelcomeStep />;
      case 1:
        return <ModeStep {...stepProps} />;
      case 2:
        return <AllocationStep />;
      case 3:
        return <PeriodStep {...stepProps} />;
      case 4:
        return <OpeningCashStep {...stepProps} />;
      case 5:
        return <FirstIncomeStep {...stepProps} />;
      case 6:
        return <GoalStep {...stepProps} />;
      case 7:
        return <ReminderStep {...stepProps} />;
      default:
        return <ReviewStep {...stepProps} />;
    }
  }

  const primaryLabel =
    step === 0 ? 'Mulai' : step === ONBOARDING_STEP_COUNT - 1 ? 'Selesai & buka Beranda' : 'Lanjut';

  return (
    <div className="min-h-dvh bg-background">
      <header className="border-b border-divider bg-surface pt-safe">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between gap-4 px-5 sm:px-8">
          <Logo />
          <span className="text-sm text-ink-secondary-strong">Persiapan lokal</span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl px-5 pb-16 pt-6 sm:px-8 sm:pt-10">
        <div className="mb-5">
          <div className="mb-2 flex items-center justify-between gap-4 text-sm">
            <p className="font-medium text-ink">
              Langkah {step + 1} dari {ONBOARDING_STEP_COUNT}
            </p>
            <p className="text-ink-secondary-strong">{ONBOARDING_STEP_TITLES[step]}</p>
          </div>
          <Progress
            label="Kemajuan persiapan"
            value={((step + 1) / ONBOARDING_STEP_COUNT) * 100}
            valueText={`Langkah ${step + 1} dari ${ONBOARDING_STEP_COUNT}`}
            size="sm"
          />
        </div>

        <Card padding="lg" className="porsi-page-enter" key={step}>
          {renderStep()}

          {submitError ? (
            <p
              role="alert"
              className="mt-5 flex items-start gap-2 rounded-[var(--radius-button)] border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger-strong"
            >
              <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              <span>{submitError}</span>
            </p>
          ) : null}

          <div className="mt-7 flex flex-col gap-3 border-t border-divider pt-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              {step > 0 ? (
                <Button
                  variant="ghost"
                  onClick={() => {
                    setErrors({});
                    setSubmitError(null);
                    setStep((current) => Math.max(0, current - 1));
                  }}
                  disabled={submitting}
                  iconLeft={<ArrowLeft aria-hidden="true" className="size-4" />}
                >
                  Kembali
                </Button>
              ) : null}
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
              {isOptionalStep ? (
                <Button variant="ghost" onClick={handleSkip} disabled={submitting}>
                  Lewati langkah ini
                </Button>
              ) : null}
              <Button
                size="lg"
                onClick={handleNext}
                loading={submitting}
                iconRight={
                  step === ONBOARDING_STEP_COUNT - 1 ? undefined : (
                    <ArrowRight aria-hidden="true" className="size-4" />
                  )
                }
              >
                {primaryLabel}
              </Button>
            </div>
          </div>
        </Card>

        <p className="mt-4 text-center text-xs leading-relaxed text-ink-secondary-strong">
          Tidak ada akun yang dibuat dan tidak ada data yang dikirim ke internet.
        </p>
      </main>
    </div>
  );
}
