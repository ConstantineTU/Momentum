/** A file that takes longer to open is taken for one that does not open. */
const openWithin = 10_000;

/** Whether this browser can play the file: it reads its length to find out. */
export function playsHere(file: Blob): Promise<boolean> {
  const address = URL.createObjectURL(file);
  const audio = new Audio();

  return new Promise<boolean>((resolve) => {
    const finish = (plays: boolean) => {
      clearTimeout(timer);
      audio.removeAttribute("src");
      URL.revokeObjectURL(address);
      resolve(plays);
    };
    const timer = setTimeout(() => finish(false), openWithin);
    audio.onloadedmetadata = () => finish(true);
    audio.onerror = () => finish(false);
    audio.preload = "metadata";
    audio.src = address;
  });
}
