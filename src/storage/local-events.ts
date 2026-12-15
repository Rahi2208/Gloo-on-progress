import { appendFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { eventSchema, type LocalEvent } from '../shared/contracts';
import { GlooError } from '../shared/errors';

export async function appendLocalEvent(destination: string, event: LocalEvent): Promise<void> {
  const parsed = eventSchema.safeParse(event);
  if (!parsed.success) throw new GlooError('invalid_input');

  await mkdir(dirname(destination), { recursive: true, mode: 0o700 });
  await appendFile(destination, `${JSON.stringify(parsed.data)}\n`, { encoding: 'utf8', mode: 0o600 });
}
