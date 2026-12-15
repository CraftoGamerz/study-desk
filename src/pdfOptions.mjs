// Local assets keep scanned pages and non-Latin/font-dependent PDFs renderable offline.
export const pdfOptions=id=>({url:'/api/file/'+encodeURIComponent(id),cMapUrl:'/pdf-assets/cmaps/',cMapPacked:true,standardFontDataUrl:'/pdf-assets/standard_fonts/',wasmUrl:'/pdf-assets/wasm/'});
