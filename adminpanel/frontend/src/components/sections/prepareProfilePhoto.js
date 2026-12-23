// Android content providers can return unnamed blobs with a generic MIME type.
// Decode the actual pixels before sending a compact, metadata-free profile photo.
export async function prepareProfilePhoto(file, t) {
  if (!file.size || file.size > 25 * 1024 * 1024) {
    throw new Error(t('Choose a non-empty image up to 25 MB.', '25 MB तक की फोटो चुनें।'));
  }
  if (file.type === 'image/svg+xml' || /\.svgz?$/i.test(file.name)) {
    throw new Error(t('Choose a JPG, PNG or WebP photo.', 'JPG, PNG या WebP फोटो चुनें।'));
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = () => reject(new Error(t('Cannot open this photo. Try a JPG or take a new photo.', 'फोटो नहीं खुली। JPG चुनें या नई फोटो लें।')));
      img.src = url;
    });
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 640 / Math.max(img.naturalWidth, img.naturalHeight));
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const jpeg = canvas.toDataURL('image/jpeg', 0.84);
    if (!jpeg.startsWith('data:image/jpeg;base64,')) throw new Error(t('Could not resize photo.', 'फोटो का आकार नहीं बदल सका।'));
    return jpeg;
  } finally {
    URL.revokeObjectURL(url);
  }
}
