import { z } from 'zod';

const id = z.uuid();
const timestamp = z.iso.datetime();
const label = z.string().trim().min(1).max(200);
const instructionText = z.string().trim().min(1).max(8_000);
const messageText = z.string().trim().min(1).max(16_000);

export const errorCodeSchema = z.enum([
  'invalid_input',
  'missing_context',
  'ambiguous_target',
  'invalid_path',
  'unsupported_pdf',
  'connector_unavailable',
  'oauth_expired',
  'quota_exceeded',
  'execution_failed',
  'execution_uncertain',
  'cancelled',
  'api_unavailable',
  'invalid_token',
  'rate_limited',
  'provider_error',
  'timeout',
  'malformed_response',
]);

export const sessionStatusSchema = z.enum([
  'ready',
  'interpreting',
  'clarifying',
  'validating',
  'executing',
  'completed',
  'failed',
  'uncertain',
  'cancelled',
]);

export const sessionSchema = z.strictObject({
  session_id: id,
  status: sessionStatusSchema,
  started_at: timestamp,
});

export const instructionSchema = z.strictObject({
  session_id: id,
  instruction_id: id,
  text: instructionText,
  file_ids: z.array(id).max(8).default([]),
  account_ids: z.array(id).max(8).default([]),
});

export const clarificationSchema = z.strictObject({
  kind: z.literal('clarification'),
  session_id: id,
  clarification_id: id,
  question: z.string().trim().min(1).max(1_000),
  options: z.array(z.strictObject({ id, label })).min(2).max(10).optional(),
});

const proposal = {
  kind: z.literal('tool_proposal'),
  session_id: id,
  proposal_id: id,
};

const recipient = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('email'), value: z.email().max(254) }),
  z.strictObject({ type: z.literal('name'), value: label }),
]);
const timeRange = {
  start_at: timestamp,
  end_at: timestamp,
};

export const toolProposalSchema = z.discriminatedUnion('tool', [
  z.strictObject({
    ...proposal,
    tool: z.literal('pdf_to_excel'),
    input: z.strictObject({ file_id: id, columns: z.array(label).min(1).max(50), sheet_name: label.optional() }),
  }),
  z.strictObject({
    ...proposal,
    tool: z.literal('open_file'),
    input: z.discriminatedUnion('type', [
      z.strictObject({ type: z.literal('artifact'), artifact_id: id }),
      z.strictObject({ type: z.literal('selected_file'), file_id: id }),
    ]),
  }),
  z.strictObject({
    ...proposal,
    tool: z.literal('send_email'),
    input: z.strictObject({ account_id: id, recipient, subject: z.string().trim().max(250), body: messageText }),
  }),
  z.strictObject({
    ...proposal,
    tool: z.literal('summarize_telegram'),
    input: z.strictObject({ account_id: id, chat_target_id: id, ...timeRange })
      .refine(({ start_at, end_at }) => Date.parse(start_at) < Date.parse(end_at)),
  }),
  z.strictObject({
    ...proposal,
    tool: z.literal('send_telegram'),
    input: z.strictObject({ account_id: id, chat_target_id: id, text: messageText }),
  }),
]);

export const inferenceRequestSchema = z.strictObject({ instruction: instructionSchema });
export const inferenceResponseSchema = z.union([clarificationSchema, toolProposalSchema]);

export const executionSchema = z.strictObject({
  session_id: id,
  execution_id: id,
  proposal_id: id,
  status: z.enum(['started', 'completed', 'failed', 'uncertain', 'cancelled']),
  artifact_ids: z.array(id).max(10).default([]),
  error_code: errorCodeSchema.optional(),
});

export const artifactSchema = z.strictObject({
  session_id: id,
  execution_id: id,
  artifact_id: id,
  kind: z.enum(['spreadsheet', 'summary']),
  label,
});

export const connectorAccountSchema = z.strictObject({
  account_id: id,
  connector: z.enum(['gmail', 'telegram']),
  label,
  status: z.enum(['connected', 'disconnected', 'expired']),
});

export const publicErrorSchema = z.strictObject({
  code: errorCodeSchema,
  message: label,
});

const eventContext = { session_id: id, at: timestamp };
const executionEventContext = { ...eventContext, execution_id: id };

export const eventSchema = z.discriminatedUnion('event', [
  z.strictObject({
    ...eventContext,
    event: z.literal(['session_started', 'clarification_requested', 'tool_validated']),
  }),
  z.strictObject({
    ...executionEventContext,
    event: z.literal(['execution_started', 'execution_completed', 'execution_cancelled']),
  }),
  z.strictObject({
    ...executionEventContext,
    event: z.literal(['execution_failed', 'execution_uncertain']),
    error_code: errorCodeSchema,
  }),
]);

export type PublicError = z.infer<typeof publicErrorSchema>;
export type ErrorCode = z.infer<typeof errorCodeSchema>;
export type LocalEvent = z.infer<typeof eventSchema>;
export type InferenceRequest = z.input<typeof inferenceRequestSchema>;
export type InferenceResponse = z.infer<typeof inferenceResponseSchema>;
