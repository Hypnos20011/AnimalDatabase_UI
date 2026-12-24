import { HttpErrorResponse } from '@angular/common/http';
import { apiErrorMessage } from './api-error';

describe('apiErrorMessage', () => {
  it('shows a plain text answer from the API', () => {
    const error = new HttpErrorResponse({ status: 503, error: 'Editing is turned off.' });
    expect(apiErrorMessage(error, 'Failed')).toBe('Editing is turned off.');
  });

  it('joins the messages of a validation problem', () => {
    const error = new HttpErrorResponse({
      status: 400,
      error: { title: 'Invalid', errors: { WeightGramsMin: ['Weight: too big.'], Url: ['Bad link.'] } },
    });
    expect(apiErrorMessage(error, 'Failed')).toBe('Weight: too big. Bad link.');
  });

  it('shows a scalar validation message from the API', () => {
    const error = new HttpErrorResponse({
      status: 400,
      error: { errors: { WeightGramsMin: "Weight: the minimum can't be larger than the maximum." } },
    });
    expect(apiErrorMessage(error, 'Failed')).toBe(
      "Weight: the minimum can't be larger than the maximum.",
    );
  });

  it('skips non-string validation values and falls back to problem details', () => {
    expect(
      apiErrorMessage(
        new HttpErrorResponse({
          status: 400,
          error: { errors: { WeightGramsMin: [3, null], Url: { text: 'Bad link.' } } },
        }),
        'Failed',
      ),
    ).toBe('Failed');
    expect(
      apiErrorMessage(
        new HttpErrorResponse({
          status: 400,
          error: {
            errors: { WeightGramsMin: [3] },
            detail: 'Tap the photo to set its focus point.',
          },
        }),
        'Failed',
      ),
    ).toBe('Tap the photo to set its focus point.');
  });

  it('shows problem details when there are no field errors', () => {
    const error = new HttpErrorResponse({
      status: 400,
      error: { title: 'Invalid photo', detail: 'Tap the photo to set its focus point.' },
    });
    expect(apiErrorMessage(error, 'Failed')).toBe('Tap the photo to set its focus point.');
  });

  it('falls back when the API gives no reason', () => {
    expect(apiErrorMessage(new HttpErrorResponse({ status: 0 }), 'Failed')).toBe('Failed');
    expect(apiErrorMessage(new Error('down'), 'Failed')).toBe('Failed');
  });

  it('falls back when the API body or problem details are only whitespace', () => {
    expect(
      apiErrorMessage(new HttpErrorResponse({ status: 400, error: '   \n' }), 'Failed'),
    ).toBe('Failed');
    expect(
      apiErrorMessage(new HttpErrorResponse({ status: 400, error: { detail: '   ' } }), 'Failed'),
    ).toBe('Failed');
  });
});
