import { useEffect, useRef, useState, type ReactNode } from 'react';
import { SlideIn } from '../motion';
import { focusTitle, Screen } from './Screen';

export interface StepperStep {
  id: string;
  title: ReactNode;
  /** A full sentence as the title (a quiz question): set smaller, so its answers fit below. */
  long?: boolean;
  /** Whether this step is answered, so the player may move on. */
  ready: boolean;
  content: ReactNode;
  /** Label of the forward button while the step is still empty and optional, e.g. "Lewati". */
  skipLabel?: string;
}

/**
 * One question at a time: progress, the question, its answers, and back and forward at the bottom.
 * The parent owns the answers, so nothing is lost when moving between steps or when the server
 * broadcasts; `onDone` sends the same single message as a long form would.
 */
export function Stepper({ steps, noun = 'Soal', doneLabel, onDone, onExit, start = 0 }: {
  steps: StepperStep[];
  /** What a step is called in "Soal 2 dari 5". */
  noun?: string;
  doneLabel: string;
  onDone: () => void;
  /** Leaves the stepper from its first step; without it the first step has no way back. */
  onExit?: () => void;
  start?: number;
}) {
  const [index, setIndex] = useState(start);
  const at = Math.min(index, steps.length - 1);
  const step = steps[at]!;
  const last = at === steps.length - 1;
  const root = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  useEffect(() => { if (moved.current && root.current) focusTitle(root.current); }, [step.id]);
  const go = (to: number) => { moved.current = true; setIndex(to); };
  const back = at > 0 ? () => go(at - 1) : onExit;
  const allReady = steps.every(s => s.ready);
  return (
    <div ref={root} className="contents">
      <Screen action={(
        <div className={back ? 'dock-pair' : 'contents'}>
          {back && <button type="button" className="btn" onClick={back}>Kembali</button>}
          <button type="button" className="btn primary" disabled={last ? !allReady : !step.ready} onClick={() => (last ? onDone() : go(at + 1))}>
            {last ? doneLabel : step.skipLabel ?? 'Lanjut'}
          </button>
        </div>
      )}>
        <div className="stepper-head">
          <p>{noun} {at + 1} dari {steps.length}</p>
          <ol className="stepper-dots" aria-hidden="true">{steps.map((s, i) => <li key={s.id} className={i <= at ? 'on' : ''} />)}</ol>
        </div>
        <SlideIn key={step.id} from="kanan" className="screen-fill">
          <h1 className={`screen-title${step.long ? ' long' : ''}`} tabIndex={-1}>{step.title}</h1>
          {step.content}
        </SlideIn>
      </Screen>
    </div>
  );
}
