/** Starting points for a person's own filing. Every name, colour and icon can be changed later. */
export interface FolderTemplate {
  id: string;
  name: string;
  description: string;
  color: string;
  icon: string;
  children: readonly string[];
}

export const FOLDER_TEMPLATES: readonly FolderTemplate[] = [
  {
    id: 'government',
    name: 'Government',
    description: 'ID, passport, tax, licences',
    color: 'blue',
    icon: 'landmark',
    children: ['ID and passport', 'Tax', 'Licences', 'Certificates'],
  },
  {
    id: 'private',
    name: 'Private',
    description: 'Personal papers only you need',
    color: 'violet',
    icon: 'lock',
    children: ['Contracts', 'Family', 'Letters'],
  },
  {
    id: 'health',
    name: 'Health',
    description: 'Reports, prescriptions, insurance',
    color: 'coral',
    icon: 'leaf',
    children: ['Reports', 'Prescriptions', 'Insurance'],
  },
  {
    id: 'money',
    name: 'Money',
    description: 'Bank, bills, receipts',
    color: 'green',
    icon: 'wallet',
    children: ['Bank', 'Bills', 'Receipts'],
  },
  {
    id: 'school',
    name: 'Education',
    description: 'Certificates, results, courses',
    color: 'sun',
    icon: 'graduation',
    children: ['Certificates', 'Results'],
  },
  {
    id: 'work',
    name: 'Work',
    description: 'CV, contracts, payslips',
    color: 'teal',
    icon: 'clipboard',
    children: ['CV', 'Payslips'],
  },
];

/** Icons offered when a person customises a folder. */
export const FOLDER_ICON_CHOICES = [
  'folder',
  'landmark',
  'lock',
  'shield',
  'user',
  'wallet',
  'credit-card',
  'graduation',
  'clipboard',
  'leaf',
  'book',
  'image',
  'globe',
  'bookmark',
  'tools',
  'rocket',
] as const;

export interface FolderNode {
  id: string;
  parentId: string | null;
  name: string;
}

/** From the top folder down to `id`. A broken or looping parent chain ends the trail. */
export function folderTrail<T extends FolderNode>(folders: readonly T[], id: string | null): T[] {
  const byId = new Map(folders.map((folder) => [folder.id, folder]));
  const trail: T[] = [];
  const seen = new Set<string>();
  let current = id ? byId.get(id) : undefined;
  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    trail.unshift(current);
    current = current.parentId ? byId.get(current.parentId) : undefined;
  }
  return trail;
}

/** "Tax", "Tax 2", "Tax 3" … so two folders in one place never look identical. */
export function uniqueFolderName(name: string, siblings: readonly string[]): string {
  const taken = new Set(siblings.map((sibling) => sibling.trim().toLowerCase()));
  const base = name.trim();
  if (!taken.has(base.toLowerCase())) return base;
  let suffix = 2;
  while (taken.has(`${base} ${suffix}`.toLowerCase())) suffix += 1;
  return `${base} ${suffix}`;
}
