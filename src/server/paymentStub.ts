/**
 * Payment Provider Interface & Stub
 * OUT OF SCOPE: Real payment processing. Plug Paystack / Stripe here later.
 */
export interface PaymentResult {
  success: boolean;
  providerRef: string;
  status: 'authorized' | 'failed';
}

export interface PaymentProvider {
  authorize(amount: number, currency: string, reference: string): Promise<PaymentResult>;
}

export const paymentStub: PaymentProvider = {
  async authorize(_amount: number, _currency: string, reference: string): Promise<PaymentResult> {
    // STUB: Always succeeds in demo/dev mode. Replace with real gateway webhook verification.
    return {
      success: true,
      providerRef: `STUB-PAY-${reference}`,
      status: 'authorized',
    };
  },
};
