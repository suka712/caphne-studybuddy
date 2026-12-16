const LOAD_TIMEOUT_MS = 8000;

export const validatePhotoUrl = async (url: string): Promise<boolean> => {
  if (!url.trim()) return true;
  try {
    new URL(url);
  } catch {
    return false;
  }
  const img = new Image();
  return new Promise((resolve) => {
    // A host that never answers would otherwise leave the user waiting forever.
    const timer = setTimeout(() => resolve(false), LOAD_TIMEOUT_MS);
    const finish = (loaded: boolean) => {
      clearTimeout(timer);
      resolve(loaded);
    };
    img.onload = () => finish(true);
    img.onerror = () => finish(false);
    img.src = url;
  });
};
