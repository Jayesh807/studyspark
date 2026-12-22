// Rasterize logos locally. Only the resized PNG, never raw markup or file metadata,
// is embedded in the downloadable SVG.
export async function loadLogo(file: File) {
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
    throw new Error("Choose a JPG, PNG or WEBP logo up to 5 MB.");
  }
  const image = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    const scale = 256 / Math.max(image.width, image.height);
    const w = scale * image.width, h = scale * image.height;
    canvas.getContext("2d")!.drawImage(image, (256 - w) / 2, (256 - h) / 2, w, h);
    return canvas.toDataURL("image/png");
  } finally {
    image.close();
  }
}

export function asSvg(element: SVGSVGElement) {
  const svg = element.cloneNode(true) as SVGSVGElement;
  svg.removeAttribute("class");
  return new Blob([new XMLSerializer().serializeToString(svg)], { type: "image/svg+xml" });
}

export async function asPng(svg: Blob) {
  const url = URL.createObjectURL(svg);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1024;
    canvas.getContext("2d")!.drawImage(img, 0, 0, 1024, 1024);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("PNG unavailable")), "image/png")
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function download(blob: Blob, filename: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
