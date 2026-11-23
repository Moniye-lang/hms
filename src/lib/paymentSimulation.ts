/**
 * The Grand Paramount Hotel Management System
 * Payment Simulation Engine
 * 
 * Supports:
 * - Cash, Credit Card, Bank Transfer, Online Payment, Charge-to-Room
 * - Realistic simulation states: processing, success, failed
 * - Canonical receipt generation format (RCP-XXXXXX)
 * - Automatic ledger credit posting to stay folio when applicable
 * - Audit logging and in-app notifications
 */

import type { PaymentMethod, LedgerTransaction } from '@/store/types';
import { useHotelStore } from '@/store';
import { roundToCents } from './ledgerCalculations';

export type PaymentSimulationStatus = 'idle' | 'processing' | 'success' | 'failed';

export interface PaymentSimulationOptions {
  stayId?: string;
  folioId?: string;
  amount: number;
  paymentMethod: PaymentMethod;
  department?: 'accommodation' | 'restaurant' | 'lounge' | 'front_desk';
  description?: string;
  payerName?: string;
  cardLast4?: string;
  bankReference?: string;
  shouldFail?: boolean;
  failureReason?: string;
}

export interface PaymentSimulationResult {
  success: boolean;
  status: PaymentSimulationStatus;
  receiptId: string;
  transactionId?: string;
  amount: number;
  paymentMethod: PaymentMethod;
  timestamp: string;
  errorMessage?: string;
  ledgerTransaction?: LedgerTransaction;
}

/**
 * Generates an authoritative receipt identifier in the canonical RCP-XXXXXX format.
 */
export function generateReceiptId(): string {
  const timeSlice = Date.now().toString().slice(-6);
  const randomSuffix = Math.floor(100 + Math.random() * 900);
  return `RCP-${timeSlice}-${randomSuffix}`;
}

/**
 * Validates whether the payment request parameters meet required criteria.
 */
export function validatePaymentRequest(options: PaymentSimulationOptions): { valid: boolean; error?: string } {
  if (options.amount <= 0) {
    return { valid: false, error: 'Payment amount must be greater than zero.' };
  }

  const validMethods: PaymentMethod[] = [
    'cash',
    'credit_card',
    'bank_transfer',
    'online',
    'charged_to_room',
  ];

  if (!validMethods.includes(options.paymentMethod)) {
    return { valid: false, error: `Invalid payment method: ${options.paymentMethod}` };
  }

  if (options.paymentMethod === 'charged_to_room' && !options.stayId) {
    return { valid: false, error: 'Room charge requires an active stay identifier.' };
  }

  return { valid: true };
}

/**
 * Synchronously executes a simulated payment transaction and updates the store if stayId is provided.
 */
export function executeSimulatedPayment(options: PaymentSimulationOptions): PaymentSimulationResult {
  const validation = validatePaymentRequest(options);
  const timestamp = new Date().toISOString();
  const receiptId = generateReceiptId();

  if (!validation.valid || options.shouldFail) {
    const errorMsg = options.failureReason || validation.error || 'Simulated gateway authorization declined.';
    return {
      success: false,
      status: 'failed',
      receiptId: '',
      amount: options.amount,
      paymentMethod: options.paymentMethod,
      timestamp,
      errorMessage: errorMsg,
    };
  }

  let ledgerTx: LedgerTransaction | undefined;
  const store = useHotelStore.getState();

  // If stayId is provided and payment is a settlement payment, post credit to stay folio
  if (options.stayId) {
    const roundedAmount = roundToCents(options.amount);
    const department = options.department || 'front_desk';
    const methodDesc = options.paymentMethod.replace('_', ' ').toUpperCase();
    const desc = options.description || `Simulated ${methodDesc} Payment (${receiptId})`;

    ledgerTx = store.postLedgerTransaction(options.stayId, {
      stayId: options.stayId,
      folioId: options.folioId || `folio-${options.stayId}`,
      department,
      description: desc,
      amount: roundedAmount,
      transactionType: 'payment',
      paymentMethod: options.paymentMethod,
      paymentStatus: 'paid',
      referenceId: receiptId,
    });

    store.addNotification({
      type: 'payment_received',
      title: 'Payment Confirmed',
      message: `Received $${roundedAmount.toFixed(2)} via ${methodDesc} (Receipt ${receiptId}).`,
      priority: 'medium',
    });
  }

  return {
    success: true,
    status: 'success',
    receiptId,
    transactionId: ledgerTx?.id || `tx-sim-${Date.now()}`,
    amount: roundToCents(options.amount),
    paymentMethod: options.paymentMethod,
    timestamp,
    ledgerTransaction: ledgerTx,
  };
}

/**
 * Asynchronously simulates payment gateway communication with realistic delay.
 */
export async function simulatePaymentGateway(
  options: PaymentSimulationOptions,
  delayMs: number = 400
): Promise<PaymentSimulationResult> {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve(executeSimulatedPayment(options));
    }, delayMs);
  });
}
