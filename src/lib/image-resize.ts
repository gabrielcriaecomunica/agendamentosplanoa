/**
 * Redimensiona e recorta (quadrado central) uma foto selecionada no celular/PC
 * para um Data URL JPEG leve (~15-25 KB), ideal para salvar direto no banco.
 */
export function resizeImageToDataUrl(
  file: File,
  targetSize = 280
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onerror = () => reject(new Error("Não foi possível ler a imagem."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () =>
        reject(new Error("Formato de imagem inválido ou não suportado."));
      img.onload = () => {
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;

        const canvas = document.createElement("canvas");
        canvas.width = targetSize;
        canvas.height = targetSize;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Erro ao processar imagem."));
          return;
        }

        ctx.drawImage(
          img,
          sx,
          sy,
          minSide,
          minSide,
          0,
          0,
          targetSize,
          targetSize
        );
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.src = String(reader.result);
    };

    reader.readAsDataURL(file);
  });
}
