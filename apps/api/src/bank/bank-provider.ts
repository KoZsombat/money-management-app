import type {
  BankInstitution,
  BankRequisition,
  BankStatus,
  BankSyncResponse,
} from '@mm/shared';

export const BANK_PROVIDER = Symbol('BANK_PROVIDER');

export type BankRequisitionCreateInput = {
  institutionId: string;
  redirectUrl: string;
  reference?: string;
};

/** Provider-neutral port the bank controller talks to. */
export interface BankProviderPort {
  isConfigured(): boolean;
  getStatus(): BankStatus;
  getInstitutions(country: string): Promise<BankInstitution[]>;
  createRequisition(
    input: BankRequisitionCreateInput,
  ): Promise<BankRequisition>;
  sync(requisitionId: string): Promise<BankSyncResponse>;
}
