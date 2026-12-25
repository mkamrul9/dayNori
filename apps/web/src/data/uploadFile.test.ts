import { describe, expect, it } from 'vitest';
import { uploadProblem, uploadType } from '@daynori/domain';
import { sameSiteTransferUrl } from './webApiClient';

describe('choosing files to upload', () => {
  it('works out the type when the browser leaves it empty', () => {
    expect(uploadType({ name: 'Notes.MD', type: '' })).toBe('text/markdown');
    expect(uploadType({ name: 'passport.jpg', type: 'image/jpeg' })).toBe('image/jpeg');
    expect(uploadType({ name: 'constructor', type: '' })).toBeNull();
  });

  it('explains what cannot be sent', () => {
    expect(uploadProblem({ name: 'a.pdf', type: '', size: 0 })).toMatch(/empty/);
    expect(uploadProblem({ name: 'a.pdf', type: '', size: 26 * 1024 * 1024 })).toMatch(/25 MB/);
    expect(uploadProblem({ name: 'a.exe', type: '', size: 10 })).toMatch(/can’t be added/);
    expect(uploadProblem({ name: 'a.pdf', type: 'application/pdf', size: 10 })).toBeNull();
  });

  it('keeps storage transfers on this site and leaves other addresses alone', () => {
    expect(sameSiteTransferUrl('https://api.example/v1/storage/upload/b/x?token=t')).toBe(
      '/api/v1/storage/upload/b/x?token=t'
    );
    expect(sameSiteTransferUrl('https://other.example/file')).toBe('https://other.example/file');
  });
});
