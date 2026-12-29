import {
  Body,
  Controller,
  Get,
  HttpException,
  Inject,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  bankInstitutionSchema,
  bankRequisitionInputSchema,
  bankRequisitionSchema,
  bankStatusSchema,
  bankSyncResponseSchema,
  type BankInstitution,
  type BankRequisition,
  type BankStatus,
  type BankSyncResponse,
} from '@mm/shared';
import { Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CurrentUser } from '../auth/current-user.decorator';
import { type AuthenticatedUser } from '../auth/session.guard';
import {
  BANK_REQUISITION_STORE,
  type BankRequisitionStore,
} from './bank-requisition.service';
import { BANK_PROVIDER, type BankProviderPort } from './bank-provider';
import { BankSessionGuard, createBankHttpError } from './bank-session.guard';
import { BankNotConfiguredError, BankNotReadyError } from './gocardless';

@Controller('bank')
@UseGuards(BankSessionGuard)
export class BankController {
  constructor(
    @Inject(BANK_PROVIDER) private readonly bank: BankProviderPort,
    @Inject(BANK_REQUISITION_STORE)
    private readonly requisitions: BankRequisitionStore,
    @Optional() private readonly config?: ConfigService,
  ) {}

  @Get('status')
  status(): BankStatus {
    return bankStatusSchema.parse(this.bank.getStatus());
  }

  @Get('institutions')
  async institutions(
    @Query('country') country?: string,
  ): Promise<BankInstitution[]> {
    this.requireConfigured();
    const raw = country === undefined ? 'HU' : country;
    const normalized = (typeof raw === 'string' ? raw : '')
      .trim()
      .toUpperCase();
    if (!/^[A-Z]{2}$/.test(normalized)) {
      throw createBankHttpError(400, 'bank.invalid_country');
    }
    try {
      const list = await this.bank.getInstitutions(normalized);
      return bankInstitutionSchema.array().parse(list);
    } catch (error) {
      throw this.mapProviderError(error);
    }
  }

  @Post('requisitions')
  async createRequisition(
    @CurrentUser() currentUser: AuthenticatedUser,
    @Body() body: unknown,
  ): Promise<BankRequisition> {
    this.requireConfigured();
    const parsed = bankRequisitionInputSchema.safeParse(body);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key =
          issue.path.length > 0 ? issue.path.map(String).join('.') : 'body';
        fieldErrors[key] = issue.message;
      }
      throw createBankHttpError(400, 'bank.invalid_request', fieldErrors);
    }
    this.assertAllowedRedirect(parsed.data.redirectUrl);
    let requisition: BankRequisition;
    try {
      requisition = bankRequisitionSchema.parse(
        await this.bank.createRequisition(parsed.data),
      );
    } catch (error) {
      throw this.mapProviderError(error);
    }
    await this.requisitions.record(
      currentUser.id,
      requisition.id,
      parsed.data.institutionId,
    );
    return requisition;
  }

  /**
   * The consent flow may only return to this app's own callback page; never
   * forward an arbitrary redirect to the provider.
   */
  private assertAllowedRedirect(redirectUrl: string): void {
    const rawOrigins =
      this.config?.getOrThrow<string[]>('WEB_ORIGINS').join(',') ??
      process.env.WEB_ORIGINS ??
      process.env.WEB_ORIGIN ??
      'http://localhost:5173';
    let target: URL;
    let allowedOrigins: string[];
    try {
      target = new URL(redirectUrl);
      allowedOrigins = rawOrigins
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean)
        .map((origin) => new URL(origin).origin);
    } catch {
      throw createBankHttpError(400, 'bank.invalid_redirect');
    }
    if (
      !allowedOrigins.includes(target.origin) ||
      target.pathname !== '/bank/callback' ||
      target.search !== '' ||
      target.hash !== ''
    ) {
      throw createBankHttpError(400, 'bank.invalid_redirect');
    }
  }

  @Post('requisitions/:id/sync')
  async sync(
    @CurrentUser() currentUser: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<BankSyncResponse> {
    this.requireConfigured();
    const requisitionId = id.trim();
    if (!requisitionId) {
      throw createBankHttpError(400, 'bank.invalid_request');
    }
    if (!(await this.requisitions.owns(currentUser.id, requisitionId))) {
      throw createBankHttpError(404, 'bank.requisition_not_found');
    }
    try {
      const result = await this.bank.sync(requisitionId);
      return bankSyncResponseSchema.parse(result);
    } catch (error) {
      throw this.mapProviderError(error);
    }
  }

  private requireConfigured(): void {
    if (!this.bank.isConfigured()) {
      throw createBankHttpError(503, 'bank.not_configured');
    }
  }

  private mapProviderError(error: unknown): HttpException {
    if (error instanceof HttpException) return error;
    if (error instanceof BankNotReadyError) {
      return createBankHttpError(409, 'bank.not_ready');
    }
    if (error instanceof BankNotConfiguredError) {
      return createBankHttpError(503, 'bank.not_configured');
    }
    return createBankHttpError(502, 'bank.provider_error');
  }
}
