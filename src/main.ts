import './styles.css';

interface QuoteResponse {
  id: string;
  from: string;
  quote: string;
  responseTime: string;
}

type ApiStatusState = 'pending' | 'online' | 'error';

function requireElement<T extends HTMLElement>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) {
    throw new Error(`Missing required DOM element: ${selector}`);
  }
  return element;
}

const API_ENDPOINT = new URL('/api', window.location.origin).toString();
const endpoint = requireElement<HTMLElement>('#endpoint');
const secondaryEndpoint = requireElement<HTMLElement>('#endpoint-secondary');
const quoteText = requireElement<HTMLElement>('#quote-text');
const quoteAuthor = requireElement<HTMLElement>('#quote-author');
const quoteId = requireElement<HTMLElement>('#quote-id');
const apiStatus = requireElement<HTMLElement>('#api-status');
const refreshButton = requireElement<HTMLButtonElement>('#refresh-quote');
const responseSample = requireElement<HTMLElement>('#response-sample');
const toast = requireElement<HTMLElement>('#toast');

let toastTimeout: number | undefined;

endpoint.textContent = API_ENDPOINT;
secondaryEndpoint.textContent = API_ENDPOINT;

function setApiStatus(message: string, state: ApiStatusState = 'pending'): void {
  const dotClass = state === 'online'
    ? ''
    : state === 'error'
      ? ' status-dot-error'
      : ' status-dot-muted';

  apiStatus.classList.toggle('is-error', state === 'error');
  apiStatus.replaceChildren();

  const dot = document.createElement('span');
  dot.className = `status-dot${dotClass}`;
  dot.setAttribute('aria-hidden', 'true');
  apiStatus.append(dot, document.createTextNode(` ${message}`));
}

function isQuoteResponse(value: unknown): value is QuoteResponse {
  if (value === null || typeof value !== 'object') {
    return false;
  }

  const record = value as Record<string, unknown>;
  return typeof record.id === 'string'
    && typeof record.from === 'string'
    && typeof record.quote === 'string'
    && typeof record.responseTime === 'string';
}

async function loadQuote(): Promise<void> {
  refreshButton.disabled = true;
  refreshButton.setAttribute('aria-busy', 'true');
  setApiStatus('Requesting a quote');

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 8000);

  try {
    const response = await fetch(API_ENDPOINT, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`API returned ${response.status}`);
    }

    const result: unknown = await response.json();
    if (!isQuoteResponse(result)) {
      throw new Error('Unexpected API response');
    }

    quoteText.textContent = result.quote;
    quoteAuthor.textContent = result.from;
    quoteId.textContent = `#${result.id}`;
    responseSample.textContent = JSON.stringify(result, null, 2);
    setApiStatus(`API online · ${result.responseTime}`, 'online');
  } catch {
    setApiStatus('API unavailable · try again', 'error');
  } finally {
    window.clearTimeout(timeout);
    refreshButton.disabled = false;
    refreshButton.removeAttribute('aria-busy');
  }
}

function showToast(message: string): void {
  window.clearTimeout(toastTimeout);
  toast.textContent = message;
  toast.classList.add('is-visible');
  toastTimeout = window.setTimeout(() => {
    toast.classList.remove('is-visible');
  }, 2200);
}

async function copyText(text: string): Promise<void> {
  if (navigator.clipboard?.writeText && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }

  const temporaryInput = document.createElement('textarea');
  temporaryInput.value = text;
  temporaryInput.setAttribute('readonly', '');
  temporaryInput.className = 'clipboard-fallback';
  document.body.append(temporaryInput);
  temporaryInput.select();

  const copied = document.execCommand('copy');
  temporaryInput.remove();
  if (!copied) {
    throw new Error('Clipboard copy is unavailable');
  }
}

document.querySelectorAll<HTMLButtonElement>('[data-copy-target]').forEach((button) => {
  button.addEventListener('click', async () => {
    const targetId = button.dataset.copyTarget;
    if (!targetId) {
      return;
    }

    const target = document.getElementById(targetId);
    if (!target) {
      return;
    }

    try {
      await copyText(target.textContent?.trim() ?? '');
      showToast('Copied to clipboard');
    } catch {
      showToast('Could not copy. Select the text and copy it manually.');
    }
  });
});

refreshButton.addEventListener('click', () => {
  void loadQuote();
});

void loadQuote();
