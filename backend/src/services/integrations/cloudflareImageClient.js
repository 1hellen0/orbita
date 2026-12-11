const MODEL_ID = '@cf/black-forest-labs/flux-1-schnell';
const DEFAULT_TIMEOUT_MS = 20000;

async function generateImage(prompt, options = {}) {
  const accountId = String(process.env.CLOUDFLARE_ACCOUNT_ID || '').trim();
  const apiToken = String(process.env.CLOUDFLARE_API_TOKEN || '').trim();

  if (!accountId || !apiToken) {
    return {
      ok: false,
      imageDataUrl: null,
      model: MODEL_ID,
      reason: 'missing_credentials',
    };
  }

  const cleanPrompt = String(prompt || '').trim();
  if (!cleanPrompt) {
    return {
      ok: false,
      imageDataUrl: null,
      model: MODEL_ID,
      reason: 'missing_prompt',
    };
  }

  const timeoutMs = Number(options.timeoutMs) > 0 ? Number(options.timeoutMs) : DEFAULT_TIMEOUT_MS;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const endpoint = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/${MODEL_ID}`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        prompt: cleanPrompt,
        steps: 4,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      let detail = '';
      try {
        if (typeof response.json === 'function') {
          const errBody = await response.json();
          const msg = errBody?.errors?.[0]?.message || errBody?.error || '';
          if (msg) detail = String(msg).replace(/\s+/g, ' ').trim().slice(0, 120);
        }
      } catch (_e) {
        detail = '';
      }
      return {
        ok: false,
        imageDataUrl: null,
        model: MODEL_ID,
        reason: detail ? `http_${response.status}: ${detail}` : `http_${response.status}`,
      };
    }

    const contentType = String(response.headers?.get?.('content-type') || '').toLowerCase();

    if (contentType.startsWith('image/')) {
      const arrayBuf = await response.arrayBuffer();
      const base64 = Buffer.from(arrayBuf).toString('base64');
      if (!base64) {
        return {
          ok: false,
          imageDataUrl: null,
          model: MODEL_ID,
          reason: 'empty_binary_image',
        };
      }
      const mime = contentType.split(';')[0].trim() || 'image/png';
      return {
        ok: true,
        imageDataUrl: `data:${mime};base64,${base64}`,
        model: MODEL_ID,
        reason: 'ok',
      };
    }

    const data = await response.json();
    const rawImage = data?.result?.image || data?.image || null;
    if (!rawImage || typeof rawImage !== 'string') {
      return {
        ok: false,
        imageDataUrl: null,
        model: MODEL_ID,
        reason: 'missing_image_in_response',
      };
    }

    const imageDataUrl = rawImage.startsWith('data:image/')
      ? rawImage
      : `data:image/png;base64,${rawImage}`;

    return {
      ok: true,
      imageDataUrl,
      model: MODEL_ID,
      reason: 'ok',
    };
  } catch (err) {
    return {
      ok: false,
      imageDataUrl: null,
      model: MODEL_ID,
      reason: err?.name === 'AbortError' ? 'timeout' : 'request_failed',
    };
  } finally {
    clearTimeout(timer);
  }
}

module.exports = {
  MODEL_ID,
  generateImage,
};
