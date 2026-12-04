import { ErrorDefinition, ErrorDetail } from '../interfaces';

// Usage: throw new AppError(INCIDENT_ERRORS.INCIDENT_NOT_FOUND);
export class AppError extends Error implements ErrorDefinition {
  public readonly status: number;
  public readonly code: string;

  constructor(
    definition: ErrorDefinition,
    message: string = definition.message,
    public readonly details?: ErrorDetail[],
  ) {
    super(message);
    this.name = 'AppError';
    this.status = definition.status;
    this.code = definition.code;
  }
}
