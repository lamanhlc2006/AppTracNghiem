// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { STRINGS } from '../../lib/strings';
import { ExamSetupDialog } from './ExamSetupDialog';

afterEach(() => {
  cleanup();
});

describe('ExamSetupDialog', () => {
  it('prefills clamped default count and time, validates bounds, and submits config', () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();

    render(
      <ExamSetupDialog
        open
        maxQuestions={12}
        defaultCount={40}
        defaultTimeMin={45}
        defaultShuffleQuestions={true}
        defaultShuffleOptions={false}
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );

    const countInput = screen.getByLabelText(STRINGS.examSetup.countLabel) as HTMLInputElement;
    const timeInput = screen.getByLabelText(STRINGS.examSetup.timeLabel) as HTMLInputElement;
    const shuffleQ = screen.getByLabelText(
      STRINGS.examSetup.shuffleQuestionsLabel,
    ) as HTMLInputElement;
    const shuffleO = screen.getByLabelText(
      STRINGS.examSetup.shuffleOptionsLabel,
    ) as HTMLInputElement;

    expect(countInput.value).toBe('12');
    expect(timeInput.value).toBe('45');
    expect(shuffleQ.checked).toBe(true);
    expect(shuffleO.checked).toBe(false);

    // Reject count > maxQuestions
    fireEvent.change(countInput, { target: { value: '15' } });
    fireEvent.click(screen.getByRole('button', { name: STRINGS.examSetup.startButton }));
    expect(screen.getByRole('alert')).toHaveTextContent(STRINGS.examSetup.invalidCountPrefix);
    expect(onConfirm).not.toHaveBeenCalled();

    // Valid values including 0 min (unlimited time) and toggled checkboxes
    fireEvent.change(countInput, { target: { value: '8' } });
    fireEvent.change(timeInput, { target: { value: '0' } });
    fireEvent.click(shuffleQ);
    fireEvent.click(shuffleO);
    fireEvent.click(screen.getByRole('button', { name: STRINGS.examSetup.startButton }));

    expect(onConfirm).toHaveBeenCalledWith({
      count: 8,
      timeLimitMin: 0,
      shuffleQuestions: false,
      shuffleOptions: true,
    });
  });

  it('closes on Escape key and cancel button', () => {
    const onCancel = vi.fn();
    render(
      <ExamSetupDialog
        open
        maxQuestions={5}
        defaultCount={5}
        defaultTimeMin={15}
        defaultShuffleQuestions={true}
        defaultShuffleOptions={true}
        onConfirm={vi.fn()}
        onCancel={onCancel}
      />,
    );

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onCancel).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: STRINGS.examSetup.cancelButton }));
    expect(onCancel).toHaveBeenCalledTimes(2);
  });
});
