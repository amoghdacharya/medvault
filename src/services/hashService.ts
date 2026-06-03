export const generateSHA256 = async (
  fileOrBlob: Blob | File,
): Promise<string> => {
  try {
    const arrayBuffer = await fileOrBlob.arrayBuffer();
    const hashBuffer = await crypto.subtle.digest("SHA-256", arrayBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const hashHex = hashArray
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    return hashHex;
  } catch (err) {
    console.error("SHA256 Generation Error:", err);
    throw new Error("Failed to generate SHA256 hash");
  }
};

export const verifyIntegrity = async (
  fileOrBlob: Blob | File,
  expectedHash: string,
): Promise<boolean> => {
  try {
    const generatedHash = await generateSHA256(fileOrBlob);
    return generatedHash === expectedHash;
  } catch (err) {
    console.error("Integrity Verification Error:", err);
    return false;
  }
};
