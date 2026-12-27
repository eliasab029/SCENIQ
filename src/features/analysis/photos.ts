import { store } from '@/data/store';

/**
 * The sharper copy of each analysed photo (max. 1920 px), kept only on this device for the
 * finished story image. Separate from the analyses so lists stay light. Added 27.12. –
 * older analyses have none and ask for the photo again.
 */
export interface StoredPhoto {
  id: string;
  /** JPEG data URI */
  uri: string;
}

export const photoRepository = {
  get: (id: string) => store.get<StoredPhoto>('photos', id),
  put: (id: string, uri: string) => store.put<StoredPhoto>('photos', id, { id, uri }),
  remove: (id: string) => store.remove('photos', id),
  clear: () => store.clear('photos'),
};
