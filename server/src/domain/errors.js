// A business rule was broken (as opposed to malformed input). The HTTP layer maps it to 409.
export class DomainError extends Error {
  constructor(message, code = 'DOMAIN_RULE') {
    super(message);
    this.name = 'DomainError';
    this.code = code;
  }
}