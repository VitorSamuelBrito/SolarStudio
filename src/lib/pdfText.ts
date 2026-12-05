/** Lê o texto de um PDF no navegador (pdf.js é carregado só quando necessário). Não faz OCR. */
export async function extractPdfText(file: File): Promise<string> {
  const pdfjs = await import('pdfjs-dist')
  const { default: workerUrl } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise
  let out = ''
  for (let i = 1; i <= Math.min(pdf.numPages, 5); i++) {
    const { items } = await (await pdf.getPage(i)).getTextContent()
    for (const it of items) if ('str' in it) out += it.str + (it.hasEOL ? '\n' : ' ')
  }
  await pdf.destroy()
  return out
}
