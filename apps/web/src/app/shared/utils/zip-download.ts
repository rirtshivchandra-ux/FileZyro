import JSZip from 'jszip';

export async function downloadEntriesAsZip(
  entries: Array<{ fileName: string; data: Blob | Uint8Array }>,
  zipFileName = 'filezyro-batch.zip',
): Promise<void> {
  const zip = new JSZip();
  for (const entry of entries) {
    zip.file(entry.fileName, entry.data);
  }
  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = zipFileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1200);
}
