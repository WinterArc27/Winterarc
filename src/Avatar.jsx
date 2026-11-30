// Zdjęcie profilowe albo pierwsza litera imienia, gdy zdjęcia brak.
export default function Avatar({ profile, size = 32, className = '' }) {
  const name = profile?.name || '?';
  const style = { width: size, height: size, fontSize: Math.round(size * 0.48) };
  return profile?.avatar_url ? (
    <img className={`av ${className}`} src={profile.avatar_url} alt="" style={style} loading="lazy" />
  ) : (
    <span className={`av av-ini ${className}`} style={style} aria-hidden="true">
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

// zmniejsza zdjęcie do kwadratu (środek kadru) i zwraca plik JPEG
export async function squareJpeg(file, size = 320) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = url;
    });
    const s = Math.min(img.naturalWidth, img.naturalHeight);
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    canvas.getContext('2d').drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, size, size);
    return await new Promise((res) => canvas.toBlob(res, 'image/jpeg', 0.86));
  } finally {
    URL.revokeObjectURL(url);
  }
}

// zmniejsza zdjęcie (dłuższy bok max `max` px), zachowuje proporcje, zwraca JPEG
export async function fitJpeg(file, max = 1280) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = url;
    });
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * k);
    canvas.height = Math.round(img.naturalHeight * k);
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    return await new Promise((res) => canvas.toBlob(res, 'image/jpeg', 0.84));
  } finally {
    URL.revokeObjectURL(url);
  }
}
