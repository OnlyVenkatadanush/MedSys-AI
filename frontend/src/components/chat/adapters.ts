/** Domain adapters a user can select by typing @name in the chat composer.
 *  Only these three exist besides the default MedGemma base model.
 *  Keys and aliases mirror backend/app/services/domain_adapter.py. */
export interface AdapterOption {
  key: string;
  tag: string; // what gets inserted, without the "@"
  label: string;
  description: string;
  aliases: string[];
}

export const ADAPTERS: AdapterOption[] = [
  { key: "radiology", tag: "radiology", label: "Radiology", description: "X-ray, CT, MRI, ultrasound findings", aliases: ["rad"] },
  { key: "dermatology", tag: "dermatology", label: "Dermatology", description: "Skin, rash, lesions, moles, hair and nails", aliases: ["derm", "derma"] },
  { key: "ophthalmology", tag: "ophthalmology", label: "Ophthalmology", description: "Eye, vision, retina and fundus", aliases: ["opthalmology", "opthamology", "opht"] },
];

/** Find the adapter for a typed name (key, tag or alias), case-insensitive. */
export function findAdapter(name: string): AdapterOption | undefined {
  const n = name.toLowerCase();
  return ADAPTERS.find((a) => a.key === n || a.tag === n || a.aliases.includes(n));
}

/** Adapters whose key, label or aliases start with / contain the typed query. */
export function matchAdapters(query: string): AdapterOption[] {
  const q = query.toLowerCase();
  if (!q) return ADAPTERS;
  const starts = ADAPTERS.filter(
    (a) => a.key.startsWith(q) || a.aliases.some((x) => x.startsWith(q)) || a.label.toLowerCase().startsWith(q),
  );
  const contains = ADAPTERS.filter((a) => !starts.includes(a) && (a.key.includes(q) || a.label.toLowerCase().includes(q)));
  return [...starts, ...contains];
}

const TAG_RE = /(^|\s)@([a-zA-Z0-9_]+)(?=[\s,:;.!?]|$)/g;

/** The first valid @adapter tag inside a message, if any. */
export function detectAdapter(text: string): AdapterOption | undefined {
  for (const m of text.matchAll(TAG_RE)) {
    const found = findAdapter(m[2]);
    if (found) return found;
  }
  return undefined;
}

/** Remove every valid @adapter tag from a message. */
export function stripAdapterTags(text: string): string {
  return text
    .replace(TAG_RE, (full, lead: string, name: string) => (findAdapter(name) ? lead : full))
    .replace(/\s{2,}/g, " ")
    .trimStart();
}
