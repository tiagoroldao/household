/**
 * Downscale phone photos in the browser before upload: faster on mobile
 * data, and HEIC becomes JPEG. On failure the original file is sent and
 * the server normalises it.
 */
export async function compressImage(file: File, maxSide = 2400): Promise<File> {
  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('encode failed'))),
        'image/jpeg',
        0.88
      )
    )
    return new File([blob], 'receipt.jpg', { type: 'image/jpeg' })
  } catch {
    return file
  }
}
