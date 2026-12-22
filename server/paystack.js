function createPaystack({ config }) {
  const fetchImpl = config.paystackFetch || globalThis.fetch;
  const secret = String(config.paystackSecretKey || '').trim();

  async function request(endpoint, { method = 'GET', body } = {}) {
    if (!secret) throw new Error('Paystack is not configured on the server (PAYSTACK_SECRET_KEY missing).');
    const res = await fetchImpl(`https://api.paystack.co/${endpoint}`, {
      method,
      headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(15000),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.status) throw new Error(data.message || `Paystack request failed (HTTP ${res.status}).`);
    return data.data;
  }

  return {
    get configured() { return Boolean(secret); },
    secret,
    async initializeTransaction({ email, amountKobo, reference, callbackUrl, metadata }) {
      const data = await request('transaction/initialize', {
        method: 'POST',
        body: {
          email,
          amount: Math.round(Number(amountKobo)),
          currency: 'NGN',
          reference,
          callback_url: callbackUrl,
          metadata,
        },
      });
      if (!data?.authorization_url) throw new Error('Paystack did not return a checkout URL.');
      return data;
    },
    async verifyTransaction(reference) {
      return request(`transaction/verify/${encodeURIComponent(reference)}`);
    },
    async createRefund(reference) {
      return request('refund', { method: 'POST', body: { transaction: reference } });
    },
  };
}

module.exports = { createPaystack };
