import { fabricImagePathFromUrl } from './fabrics';

describe('fabricImagePathFromUrl', () => {
  it('extracts the storage path from a public fabric-images URL', () => {
    expect(
      fabricImagePathFromUrl(
        'https://abc.supabase.co/storage/v1/object/public/fabric-images/user-1/swatch.jpg'
      )
    ).toBe('user-1/swatch.jpg');
  });

  it('strips query strings and decodes the path', () => {
    expect(
      fabricImagePathFromUrl(
        'https://abc.supabase.co/storage/v1/object/public/fabric-images/user%2F1/my%20swatch.jpg?t=1'
      )
    ).toBe('user/1/my swatch.jpg');
  });

  it('returns null for unrecognized URLs', () => {
    expect(fabricImagePathFromUrl('https://example.com/photo.jpg')).toBeNull();
    expect(fabricImagePathFromUrl('')).toBeNull();
    expect(fabricImagePathFromUrl(null)).toBeNull();
  });
});
