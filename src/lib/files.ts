/** Native stand-in: the backup is so far only available in the web app. */
export const filesSupported = false;
export const canShareFile = (_file: File) => false;
export async function shareFile(_file: File): Promise<'shared' | 'cancelled'> {
  throw new Error('Nur in der Web-App verfügbar.');
}
export function downloadFile(_file: File) {
  throw new Error('Nur in der Web-App verfügbar.');
}
export async function pickTextFile(_accept: string): Promise<string | null> {
  throw new Error('Nur in der Web-App verfügbar.');
}
export function reloadApp() {}
