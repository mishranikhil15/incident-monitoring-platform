import { Severity } from './common.interface';

export interface Rule {
  id: string;
  service: string;
  eventType: string;
  thresholdCount: number;
  windowSeconds: number;
  severity: Severity;
  enabled: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateRuleInput {
  service: string;
  eventType: string;
  thresholdCount: number;
  windowSeconds: number;
  severity: Severity;
  enabled: boolean;
}

export type UpdateRuleInput = Partial<CreateRuleInput>;
