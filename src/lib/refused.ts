import { type Key, translator, type Values } from "./language";

// Thrown when something isn't allowed or doesn't make sense. The message is shown on the form, in the language of the reader.
export class Refused extends Error {
  constructor(public key: Key, public values?: Values) {
    super(translator("en")(key, values));
  }
}
