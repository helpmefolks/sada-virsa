export type Result = { error: string } | null;

// Thrown when something isn't allowed or doesn't make sense. The message is shown on the form.
export class Refused extends Error {}

export async function attempt(work: () => Promise<void>): Promise<Result> {
  try {
    await work();
    return null;
  } catch (e) {
    if (e instanceof Refused) return { error: e.message };
    throw e;
  }
}
