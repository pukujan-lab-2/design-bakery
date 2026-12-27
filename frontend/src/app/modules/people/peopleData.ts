import { useOctoArray } from '../../lib/portfolioDocs';

export type PersonGroup = 'studio' | 'mentor' | 'collaborator';

export type PersonLink = {
  label: string;
  url: string;
};

export type PersonRecord = {
  slug: string;
  name: string;
  role: string;
  group: PersonGroup;
  groupLabel: string;
  bio: string;
  location: string;
  email?: string;
  portraitUrl?: string;
  isPrimaryFounder?: boolean;
  isSample?: boolean;
  monogram?: string;
  accent?: string;
  links: PersonLink[];
};

/** Live people roster stored in Design Bakery's Octo workspace (`ete__people`). */
export function usePeople(): { people: PersonRecord[]; isLoading: boolean } {
  const { items, isLoading } = useOctoArray<PersonRecord>('ete__people');
  return { people: items, isLoading };
}

export function getPrimaryPerson(people: PersonRecord[]): PersonRecord | undefined {
  return people.find((person) => person.isPrimaryFounder) ?? people[0];
}

export function findPersonBySlug(people: PersonRecord[], slug: string | undefined): PersonRecord | undefined {
  if (!slug) return undefined;
  const key = slug.trim().toLowerCase();
  return people.find((person) => person.slug.toLowerCase() === key);
}
