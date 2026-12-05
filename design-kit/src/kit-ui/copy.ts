// Copy text to the clipboard; falls back to a textarea on plain http. Returns whether it worked.
export const copyText = async (text: string): Promise<boolean> => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const box = document.createElement('textarea');
    try {
      box.value = text;
      document.body.append(box);
      box.select();
      return document.execCommand('copy');
    } catch {
      return false;
    } finally {
      box.remove();
    }
  }
};
