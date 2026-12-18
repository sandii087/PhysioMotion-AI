export class AiProviderError extends Error {
  readonly status: number;
  readonly publicMessage: string;

  constructor(publicMessage: string, status = 502, cause?: unknown) {
    super(publicMessage, cause ? { cause } : undefined);
    this.name = "AiProviderError";
    this.status = status;
    this.publicMessage = publicMessage;
  }
}
