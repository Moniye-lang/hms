import crypto from 'crypto';

export interface DigitalKeyRecord {
  id: string;
  bookingId: string;
  roomId: string;
  token: string;
  validFrom: string;
  validTo: string;
  revokedAt: string | null;
}

/**
 * KeyProvider Interface
 * Allows swapping MockQrKeyProvider for a real smart-lock vendor later.
 */
export interface KeyProvider {
  issueKey(params: {
    bookingId: string;
    roomId: string;
    validFrom: string;
    validTo: string;
  }): Promise<DigitalKeyRecord>;
  revokeKey(keyId: string): Promise<void>;
}

export const mockQrKeyProvider: KeyProvider = {
  async issueKey({ bookingId, roomId, validFrom, validTo }) {
    return {
      id: `dkey-${crypto.randomBytes(6).toString('hex')}`,
      bookingId,
      roomId,
      token: `PARAMOUNT-KEY-${crypto.randomBytes(16).toString('hex')}`,
      validFrom,
      validTo,
      revokedAt: null,
    };
  },
  async revokeKey() {
    // Handled in DB record update
  },
};
