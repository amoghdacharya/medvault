export const generateAESKey = async (): Promise<CryptoKey> => {
  return await window.crypto.subtle.generateKey(
    {
      name: "AES-GCM",
      length: 256,
    },
    true,
    ["encrypt", "decrypt"]
  );
};

export const generateIV = (): Uint8Array => {
  return window.crypto.getRandomValues(new Uint8Array(12));
};

export const bufferToBase64 = (buffer: Uint8Array): string => {
  return btoa(String.fromCharCode(...buffer));
};

export const base64ToBuffer = (base64: string): Uint8Array => {
  const binaryString = atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
};

export const exportKey = async (key: CryptoKey): Promise<string> => {
  const exported = await window.crypto.subtle.exportKey("raw", key);
  return bufferToBase64(new Uint8Array(exported));
};

export const importKey = async (base64Key: string): Promise<CryptoKey> => {
  const binaryString = atob(base64Key);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return await window.crypto.subtle.importKey(
    "raw",
    bytes.buffer,
    "AES-GCM",
    true,
    ["encrypt", "decrypt"]
  );
};

export const encryptFile = async (
  file: File | Blob,
  key: CryptoKey,
  iv: Uint8Array
): Promise<Blob> => {
  const arrayBuffer = await file.arrayBuffer();
  const encryptedBuffer = await window.crypto.subtle.encrypt(
    {
      name: "AES-GCM",
      iv: iv,
    },
    key,
    arrayBuffer
  );
  return new Blob([encryptedBuffer], { type: "application/octet-stream" });
};

export const decryptFile = async (
  encryptedBlob: Blob,
  key: CryptoKey,
  iv: Uint8Array,
  originalType: string = "application/pdf"
): Promise<Blob> => {
  const arrayBuffer = await encryptedBlob.arrayBuffer();
  const decryptedBuffer = await window.crypto.subtle.decrypt(
    {
      name: "AES-GCM",
      iv: iv,
    },
    key,
    arrayBuffer
  );
  return new Blob([decryptedBuffer], { type: originalType });
};
