import { Inject, Injectable } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DB, type Database } from '../db/db.module';
import { bankRequisitions } from '../db/schema';

export const BANK_REQUISITION_STORE = Symbol('BANK_REQUISITION_STORE');

export interface BankRequisitionStore {
  record(
    userId: string,
    requisitionId: string,
    institutionId: string,
  ): Promise<void>;
  owns(userId: string, requisitionId: string): Promise<boolean>;
}

/** Persists and checks which signed-in user created each provider requisition. */
@Injectable()
export class BankRequisitionService implements BankRequisitionStore {
  constructor(@Inject(DB) private readonly db: Database) {}

  async record(
    userId: string,
    requisitionId: string,
    institutionId: string,
  ): Promise<void> {
    await this.db.insert(bankRequisitions).values({
      id: requisitionId,
      userId,
      institutionId,
    });
  }

  async owns(userId: string, requisitionId: string): Promise<boolean> {
    const [row] = await this.db
      .select({ id: bankRequisitions.id })
      .from(bankRequisitions)
      .where(
        and(
          eq(bankRequisitions.id, requisitionId),
          eq(bankRequisitions.userId, userId),
        ),
      )
      .limit(1);

    return row !== undefined;
  }
}
