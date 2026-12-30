import { WALLPAPER_MAX_BYTES } from "@t3tools/client-runtime/chat-backdrop";
import * as Schema from "effect/Schema";
import { useEffect, useState } from "react";
import { randomUUID } from "./utils";
import { useLocalStorage } from "~/hooks/useLocalStorage";

const WALLPAPER_KEY = "axcode:wallpaper";
const WallpaperRef = Schema.String.check(
  Schema.isPattern(/^(?:local:[a-f0-9-]+|data:image\/(?:jpeg|png|webp);base64,[a-zA-Z0-9+/=]+)?$/),
);
const STORE = "wallpapers";
const KEY = "current";
type Wallpaper = { image: Blob; poster: Blob };

// Keep large animations out of the synchronous preferences store. Only the revision is shared between tabs.
async function wallpaperStore<T>(
  mode: IDBTransactionMode,
  request: (store: IDBObjectStore) => IDBRequest<T>,
) {
  const database = await new Promise<IDBDatabase>((resolve, reject) => {
    const open = indexedDB.open("axcode-wallpapers", 1);
    open.onupgradeneeded = () => open.result.createObjectStore(STORE);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => resolve(open.result);
  });
  try {
    const transaction = database.transaction(STORE, mode);
    const operation = request(transaction.objectStore(STORE));
    return await new Promise<T>((resolve, reject) => {
      transaction.oncomplete = () => resolve(operation.result);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

export const WALLPAPER_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif", "image/apng"];
async function prepareWallpaper(image: File): Promise<Wallpaper> {
  if (!WALLPAPER_TYPES.includes(image.type) || image.size > WALLPAPER_MAX_BYTES) {
    throw new Error("Unsupported wallpaper");
  }
  const bitmap = await createImageBitmap(image);
  try {
    const scale = Math.min(1, 2560 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Wallpaper preview unavailable");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const poster = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error("Invalid wallpaper"))),
        "image/webp",
        0.94,
      ),
    );
    return { image, poster };
  } finally {
    bitmap.close();
  }
}

export function useChatWallpaper(active: boolean, animate: boolean) {
  const [revision, setRevision] = useLocalStorage(WALLPAPER_KEY, "", WallpaperRef);
  const [loaded, setLoaded] = useState<{ key: string; src: string } | null>(null);
  const file = active && revision.startsWith("local:") ? revision : "";
  const key = file + (animate ? "/live" : "/still");
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- Bind the object URL to the active IndexedDB revision and release it when replaced.
  useEffect(() => {
    if (!file) return;
    let disposed = false;
    let url: string | undefined;
    void wallpaperStore<Wallpaper | undefined>("readonly", (store) => store.get(KEY))
      .then((stored) => {
        if (disposed || !stored) return;
        const source = animate ? stored.image : stored.poster;
        url = URL.createObjectURL(source);
        setLoaded({ key, src: url });
      })
      .catch(() => {
        if (!disposed) setLoaded({ key, src: "" });
      });
    return () => {
      disposed = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [file, key, animate]);
  const replace = async (file: File | null) => {
    if (file) {
      const value = await prepareWallpaper(file);
      await wallpaperStore("readwrite", (store) => store.put(value, KEY));
      setRevision("local:" + randomUUID());
    } else {
      if (revision.startsWith("local:"))
        await wallpaperStore("readwrite", (store) => store.delete(KEY));
      setRevision("");
    }
  };
  return {
    src: revision.startsWith("data:") ? revision : file && loaded?.key === key ? loaded.src : "",
    hasFile: !!revision,
    replace,
  };
}
