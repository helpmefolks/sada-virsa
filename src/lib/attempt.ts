export type Result = { error: string } | { error?: undefined; id?: string };

// Thrown when something isn't allowed or doesn't make sense. The message is shown on the form.
export class Refused extends Error {}

export async function attempt(work: () => Promise<string | void>): Promise<Result> {
  try {
    return { id: (await work()) || undefined };
  } catch (e) {
    if (e instanceof Refused) return { error: e.message };
    throw e;
  }
}
