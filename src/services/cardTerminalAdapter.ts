import type { CardTerminalRequest, TableBill } from '../types';
import { generateId, generateMockAuthCode, generateMockRrn } from '../utils/format';
import { syncService } from './syncService';

/**
 * Clean abstraction for integrating real Cloud POS EDC terminals later.
 * Swap `SimulatedEdcAdapter` with a backend-proxied adapter for:
 *  - Pine Labs Cloud POS (Plutus Cloud API)
 *  - Razorpay POS (Smart POS Device Push)
 *  - Paytm All-in-One POS / EDC Cloud API
 *
 * SECURITY NOTE: Never place merchant API secret keys in frontend code.
 * Route `pushPayment()` and webhook status confirmations through a Firebase
 * Cloud Function or Node/Vercel serverless API endpoint.
 */
export interface CardTerminalAdapter {
  readonly name: string;
  readonly isSimulated: boolean;
  pushPayment(bill: TableBill, merchantName: string): Promise<CardTerminalRequest>;
  cancelPayment(requestId: string): Promise<void>;
  simulateTapApprove(requestId: string): Promise<CardTerminalRequest | null>;
  simulateDecline(requestId: string, reason?: string): Promise<CardTerminalRequest | null>;
}

class SimulatedEdcAdapter implements CardTerminalAdapter {
  public readonly name = 'Simulated EDC Terminal (Demo Adapter)';
  public readonly isSimulated = true;

  public async pushPayment(bill: TableBill, merchantName: string): Promise<CardTerminalRequest> {
    const now = Date.now();
    const request: CardTerminalRequest = {
      id: generateId('edc'),
      billId: bill.id,
      invoiceNumber: bill.invoiceNumber,
      tableNumber: bill.tableNumber,
      amount: bill.grandTotal,
      merchantName,
      status: 'SENDING',
      createdAt: now,
      updatedAt: now,
    };

    syncService.setTerminalRequest(request);

    // Brief realistic handshake transition to WAITING_FOR_CARD
    window.setTimeout(() => {
      const current = syncService.getState().terminalRequest;
      if (current && current.id === request.id && current.status === 'SENDING') {
        syncService.setTerminalRequest({
          ...current,
          status: 'WAITING_FOR_CARD',
          updatedAt: Date.now(),
        });
      }
    }, 650);

    return request;
  }

  public async cancelPayment(requestId: string): Promise<void> {
    const current = syncService.getState().terminalRequest;
    if (current && current.id === requestId) {
      syncService.setTerminalRequest({
        ...current,
        status: 'CANCELLED',
        updatedAt: Date.now(),
      });
    }
  }

  public async simulateTapApprove(requestId: string): Promise<CardTerminalRequest | null> {
    const current = syncService.getState().terminalRequest;
    if (!current || current.id !== requestId) return null;

    const authorizing: CardTerminalRequest = {
      ...current,
      status: 'AUTHORIZING',
      updatedAt: Date.now(),
    };
    syncService.setTerminalRequest(authorizing);

    await new Promise((resolve) => window.setTimeout(resolve, 1100));

    const latest = syncService.getState().terminalRequest;
    if (!latest || latest.id !== requestId || latest.status === 'CANCELLED') return null;

    const rrn = generateMockRrn();
    const authCode = generateMockAuthCode();
    const approved: CardTerminalRequest = {
      ...latest,
      status: 'APPROVED',
      rrn,
      authCode,
      cardLast4: String(1000 + Math.floor(Math.random() * 8999)),
      cardNetwork: Math.random() > 0.45 ? 'VISA' : 'MASTERCARD',
      updatedAt: Date.now(),
    };
    syncService.setTerminalRequest(approved);

    // Auto-mark bill paid so cashier tablet & customer phone update instantly
    syncService.markBillPaid({
      billId: approved.billId,
      paymentMethod: 'CARD',
      rrn,
      authCode,
    });

    return approved;
  }

  public async simulateDecline(
    requestId: string,
    reason = 'Insufficient Funds (Simulated Decline)'
  ): Promise<CardTerminalRequest | null> {
    const current = syncService.getState().terminalRequest;
    if (!current || current.id !== requestId) return null;

    syncService.setTerminalRequest({
      ...current,
      status: 'AUTHORIZING',
      updatedAt: Date.now(),
    });

    await new Promise((resolve) => window.setTimeout(resolve, 900));

    const latest = syncService.getState().terminalRequest;
    if (!latest || latest.id !== requestId || latest.status === 'CANCELLED') return null;

    const declined: CardTerminalRequest = {
      ...latest,
      status: 'DECLINED',
      declineReason: reason,
      updatedAt: Date.now(),
    };
    syncService.setTerminalRequest(declined);
    return declined;
  }
}

export const cardTerminalAdapter: CardTerminalAdapter = new SimulatedEdcAdapter();
