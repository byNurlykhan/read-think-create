import { AppError } from './errors';
import { ulanConfig } from './env';
import type { UlanArticlePayload } from './types';

export interface UlanSendResult {
  simulated: boolean;
  submissionId?: string;
}

export async function sendArticleToUlan(payload: UlanArticlePayload): Promise<UlanSendResult> {
  if (!ulanConfig.url) {
    return { simulated: true };
  }

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 25_000);
  try {
    const response = await fetch(ulanConfig.url, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        token: ulanConfig.token,
        action: 'submitArticle',
        ...payload,
      }),
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new AppError('NETWORK', 'Ұлан сервері жауап бермеді. Кейінірек қайталап көріңіз.');
    }
    const type = response.headers.get('content-type') ?? '';
    if (!type.includes('json')) {
      throw new AppError(
        'UNKNOWN',
        'Ұлан серверінің жауабы түсініксіз. Web App мекенжайын тексеріңіз.',
      );
    }
    const data = (await response.json()) as {
      ok?: boolean;
      message?: string;
      submissionId?: string;
    };
    if (!data.ok) {
      throw new AppError('UNKNOWN', data.message || 'Мақаланы жіберу мүмкін болмады.');
    }
    return { simulated: false, submissionId: data.submissionId };
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(
      'NETWORK',
      'Ұлан газетіне байланысу мүмкін болмады. Интернетті тексеріп, қайталап көріңіз.',
    );
  } finally {
    window.clearTimeout(timeout);
  }
}
