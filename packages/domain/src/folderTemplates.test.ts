import { expect, it } from 'vitest';
import { folderTrail, uniqueFolderName } from './folderTemplates.js';

it('walks from the top folder down and stops on a loop or a missing parent', () => {
  const folders = [
    { id: 'a', parentId: null, name: 'Government' },
    { id: 'b', parentId: 'a', name: 'Tax' },
    { id: 'x', parentId: 'y', name: 'X' },
    { id: 'y', parentId: 'x', name: 'Y' },
    { id: 'z', parentId: 'gone', name: 'Z' },
  ];
  expect(folderTrail(folders, 'b').map((f) => f.name)).toEqual(['Government', 'Tax']);
  expect(folderTrail(folders, 'x')).toHaveLength(2);
  expect(folderTrail(folders, 'z').map((f) => f.name)).toEqual(['Z']);
  expect(folderTrail(folders, null)).toEqual([]);
});

it('never offers two folders with the same name in one place', () => {
  expect(uniqueFolderName(' Tax ', ['Bank'])).toBe('Tax');
  expect(uniqueFolderName('Tax', ['tax', 'Tax 2'])).toBe('Tax 3');
});
