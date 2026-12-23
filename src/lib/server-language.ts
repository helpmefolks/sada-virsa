// The language chosen on this device, kept in a cookie
import { cookies } from "next/headers";
import { asLang, translator } from "./language";

export const getT = async () => translator(asLang((await cookies()).get("lang")?.value));
