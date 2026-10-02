export type SourceRecordErrorCode = "INVALID_SOURCE_RECORD";

export class SourceRecordError extends Error {
  readonly code: SourceRecordErrorCode;

  constructor(code: SourceRecordErrorCode, message: string) {
    super(message);
    this.name = "SourceRecordError";
    this.code = code;
  }
}
