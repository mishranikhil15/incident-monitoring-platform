export interface ErrorDefinition {
  status: number;
  code: string;
  message: string;
}

export interface ErrorDetail {
  field: string;
  message: string;
}
