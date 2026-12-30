// Everything about storing notes in Workers KV lives in this one file,
// so the tools in index.ts never deal with keys, JSON or paging details.
import { z } from "zod";

// The fixed menu of note kinds. An enum stops the model inventing values like "phonecall".
export const NOTE_KINDS = ["call", "meeting", "email", "follow_up"] as const;

// One schema gives us the TypeScript type, the runtime check and the JSON Schema the model sees.
export const noteSchema = z.object({
  id: z.string(),
  customer: z.string(),
  kind: z.enum(NOTE_KINDS),
  text: z.string(),
  createdAt: z.string().describe("When the note was saved, as an ISO date and time in UTC."),
});
export type Note = z.infer<typeof noteSchema>;

// What list_notes shows for each note: a short preview instead of the full text.
export const noteSummarySchema = noteSchema.omit({ text: true }).extend({ preview: z.string() });
export type NoteSummary = z.infer<typeof noteSummarySchema>;

const PAGE_SIZE = 20;
const PREVIEW_LENGTH = 80;
// Whose notes we are touching. It always comes from the verified token (src/identity.ts),
// never from a tool argument, so the model can't ask for someone else's notes.
export type Owner = { orgId: string; userId: string };

// Every key starts with the company and the user, e.g. "org:abc:user:xyz:note:3f2a...".
// Listing by that prefix can only ever return this user's own notes in this company.
function prefixFor(owner: Owner): string {
  return `org:${owner.orgId}:user:${owner.userId}:note:`;
}

function keyFor(owner: Owner, id: string): string {
  return `${prefixFor(owner)}${id}`;
}

function previewOf(text: string): string {
  return text.length <= PREVIEW_LENGTH ? text : `${text.slice(0, PREVIEW_LENGTH)}…`;
}

export async function saveNewNote(
  kv: KVNamespace,
  owner: Owner,
  input: { customer: string; kind: Note["kind"]; text: string },
): Promise<Note> {
  const note: Note = { id: crypto.randomUUID(), createdAt: new Date().toISOString(), ...input };
  // The summary is stored as KV metadata too, so list_notes can show previews
  // without opening every note (one KV call per page instead of 21).
  const summary: NoteSummary = {
    id: note.id,
    customer: note.customer,
    kind: note.kind,
    createdAt: note.createdAt,
    preview: previewOf(note.text),
  };
  await kv.put(keyFor(owner, note.id), JSON.stringify(note), { metadata: summary });
  return note;
}

export async function getNote(kv: KVNamespace, owner: Owner, id: string): Promise<Note | null> {
  const stored = await kv.get(keyFor(owner, id), "json");
  if (stored === null) return null;
  // Check what came back from storage instead of trusting it blindly.
  const parsed = noteSchema.safeParse(stored);
  return parsed.success ? parsed.data : null;
}

// limit: how many notes per page. list_notes uses the default 20; the resource list asks for more.
export async function listNotes(
  kv: KVNamespace,
  owner: Owner,
  cursor?: string,
  limit: number = PAGE_SIZE,
): Promise<{ notes: NoteSummary[]; nextCursor: string | null }> {
  const page = await kv.list<NoteSummary>({ prefix: prefixFor(owner), limit, cursor });
  // Keep only summaries that pass the schema check; skip anything malformed.
  const notes = page.keys.flatMap((key) => {
    const parsed = noteSummarySchema.safeParse(key.metadata);
    return parsed.success ? [parsed.data] : [];
  });
  return { notes, nextCursor: page.list_complete ? null : page.cursor };
}

// Returns true if the note existed and was deleted, false if there was no such note.
export async function deleteNote(kv: KVNamespace, owner: Owner, id: string): Promise<boolean> {
  const existing = await kv.get(keyFor(owner, id));
  if (existing === null) return false;
  await kv.delete(keyFor(owner, id));
  return true;
}
