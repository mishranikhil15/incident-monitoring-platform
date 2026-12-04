import { EventModel, IncidentModel, RuleModel } from '../db/models';
import { Incident, Rule, StoredEvent } from '../interfaces';

export function toRule(model: RuleModel): Rule {
  return {
    id: model.id,
    service: model.service,
    eventType: model.eventType,
    thresholdCount: model.thresholdCount,
    windowSeconds: model.windowSeconds,
    severity: model.severity,
    enabled: model.enabled,
    createdAt: model.createdAt,
    updatedAt: model.updatedAt,
  };
}

export function toEvent(model: EventModel): StoredEvent {
  return {
    id: String(model.id),
    eventId: model.eventId,
    service: model.service,
    eventType: model.eventType,
    severity: model.severity,
    message: model.message,
    metadata: model.metadata,
    occurredAt: model.occurredAt,
    receivedAt: model.receivedAt,
  };
}

export function toIncident(model: IncidentModel): Incident {
  return {
    id: model.id,
    ruleId: model.ruleId,
    service: model.service,
    severity: model.severity,
    status: model.status,
    createdAt: model.createdAt,
    acknowledgedAt: model.acknowledgedAt ?? null,
    resolvedAt: model.resolvedAt ?? null,
  };
}
