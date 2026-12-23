import { Refused } from "./refused";
import { getT } from "./server-language";

export { Refused };
export type Result = { error: string } | { error?: undefined; id?: string };

export async function attempt(work: () => Promise<string | void>): Promise<Result> {
  try {
    return { id: (await work()) || undefined };
  } catch (e) {
    if (e instanceof Refused) return { error: (await getT())(e.key, e.values) };
    throw e;
  }
}
