import type { DaynoriApiClient } from '@daynori/api-client';
import { uploadType } from '@daynori/domain';

/** Reserve space, send the bytes, then have the server check them. */
export async function uploadFile(
  client: DaynoriApiClient,
  workspaceId: string,
  file: File,
  folderId: string | null,
  onProgress: (percent: number) => void
): Promise<{ id: string; name: string }> {
  const bytes = await file.arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const checksum = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
  const { data: reservation } = await client.reserveFileUpload(workspaceId, {
    fileName: file.name,
    declaredMimeType: uploadType(file) ?? 'application/octet-stream',
    declaredBytes: file.size,
    folderId: folderId ?? undefined,
  });
  try {
    await sendBytes(reservation.uploadUrl, reservation.headers, bytes, onProgress);
    const { data } = await client.finalizeFileUpload(workspaceId, reservation.reservationId, {
      clientChecksum: checksum,
    });
    if (data.status !== 'verified') throw new Error('The file did not pass the safety check.');
    return { id: data.fileId, name: data.fileName };
  } catch (error) {
    // Give the reserved space back now; if this also fails it expires by itself.
    await client
      .cancelFileUploadReservation(workspaceId, reservation.reservationId)
      .catch(() => undefined);
    throw error;
  }
}

function sendBytes(
  url: string,
  headers: Record<string, string> | undefined,
  bytes: ArrayBuffer,
  onProgress: (percent: number) => void
): Promise<void> {
  // fetch cannot report upload progress.
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open('PUT', url);
    for (const [name, value] of Object.entries(headers ?? {}))
      request.setRequestHeader(name, value);
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    request.onload = () =>
      request.status >= 200 && request.status < 300
        ? resolve()
        : reject(
            new Error(
              request.status === 507
                ? 'File storage is full. Delete some files, then try again.'
                : 'The upload did not finish. Try again.'
            )
          );
    request.onerror = () => reject(new Error('The connection dropped. Try again.'));
    request.send(bytes);
  });
}
